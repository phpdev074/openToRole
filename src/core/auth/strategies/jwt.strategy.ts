import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../database/prisma.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.accessSecret')!,
      passReqToCallback: true,
    });
  }

  async validate(req: any, payload: JwtPayload) {
    const token = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
    if (token && await this.redisService.isTokenBlacklisted(token)) {
      throw new UnauthorizedException('Session expired or logged out');
    }

    // Verify that the user exists and is not soft-deleted
    const user = await this.prisma.user.findFirst({
      where: {
        id: payload.userId,
        tenantId: payload.tenantId,
        deletedAt: null,
      },
      include: {
        role: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found or suspended');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      tenantId: user.tenantId,
      branchId: user.branchId,
      role: user.role.name,
    };
  }
}
