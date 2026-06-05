import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class PermissionsMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const request = req as any;
    request.permissions = [];

    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        // Verify JWT token
        const payload = await this.jwtService.verifyAsync(token, {
          secret: this.configService.get<string>('jwt.accessSecret'),
        });

        if (payload && payload.userId) {
          // If SUPER_ADMIN, they bypass permission checks, so assign a wildcard
          if (payload.role === 'SUPER_ADMIN') {
            request.permissions = ['*'];
          } else {
            // Find user along with role and mapped permissions
            const user = await this.prisma.user.findFirst({
              where: {
                id: payload.userId,
                deletedAt: null,
              },
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            });

            if (user && user.role) {
              request.permissions = user.role.rolePermissions.map(rp => rp.permission.name);
            }
          }
        }
      } catch (err) {
        // Silent catch: invalid/expired tokens are left to be rejected by the JwtAuthGuard
      }
    }

    next();
  }
}
