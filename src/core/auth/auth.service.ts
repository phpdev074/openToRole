import { BadRequestException, Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import { TenancyContext } from '../tenancy/tenancy.context';
import { LoginDto } from './dto/login.dto';
import { RegisterTenantDto } from './dto/register-tenant.dto';
import { RegisterUserDto } from './dto/register-user.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class AuthService {
  private readonly saltRounds = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Registers a new tenant (company) and onboarding admin user.
   */
  async registerTenant(dto: RegisterTenantDto) {
    // Check if slug or company already registered
    const existingTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { slug: dto.slug.toLowerCase().trim() },
          { name: dto.companyName.trim() },
        ],
      },
    });

    if (existingTenant) {
      throw new ConflictException('Tenant with this company name or slug already exists');
    }

    const passwordHash = await bcrypt.hash(dto.adminPassword, this.saltRounds);

    // Create the entire tenant cluster within a single database transaction
    return this.prisma.$transaction(async (tx) => {
      // 1. Create the Tenant
      const tenant = await tx.tenant.create({
        data: {
          name: dto.companyName.trim(),
          slug: dto.slug.toLowerCase().trim(),
        },
      });

      // 2. Create the default "Main Branch"
      const branch = await tx.branch.create({
        data: {
          name: 'Main Branch',
          tenantId: tenant.id,
        },
      });

      // 3. Create the default "Admin" role
      const adminRole = await tx.role.create({
        data: {
          name: 'Admin',
          description: 'Administrator role with full access',
          tenantId: tenant.id,
        },
      });

      // 4. Check if a user with this email already exists under this new tenant (sanity check)
      const existingUser = await tx.user.findFirst({
        where: {
          email: dto.adminEmail.toLowerCase().trim(),
          tenantId: tenant.id,
        },
      });

      if (existingUser) {
        throw new ConflictException('Email already registered for this tenant');
      }

      // 5. Create the onboarding Admin user
      const user = await tx.user.create({
        data: {
          email: dto.adminEmail.toLowerCase().trim(),
          name: dto.adminName || 'Admin',
          passwordHash,
          tenantId: tenant.id,
          roleId: adminRole.id,
          branchId: branch.id,
        },
      });

      return {
        tenantId: tenant.id,
        tenantName: tenant.name,
        tenantSlug: tenant.slug,
        adminId: user.id,
        adminEmail: user.email,
      };
    });
  }

  /**
   * Registers a regular user under the active tenant context.
   */
  async registerUser(dto: RegisterUserDto) {
    const tenantId = TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException('x-tenant-id header is required to register a user');
    }

    // Verify user doesn't already exist in this tenant
    const existingUser = await this.prisma.user.findFirst({
      where: {
        email: dto.email.toLowerCase().trim(),
        tenantId,
        deletedAt: null,
      },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists in this tenant');
    }

    // Verify that the assigned role exists and belongs to this tenant
    const role = await this.prisma.role.findFirst({
      where: {
        id: dto.roleId,
        tenantId,
        deletedAt: null,
      },
    });

    if (!role) {
      throw new BadRequestException('Assigned role not found or belongs to a different tenant');
    }

    // If branch is provided, verify it belongs to this tenant
    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: {
          id: dto.branchId,
          tenantId,
          deletedAt: null,
        },
      });

      if (!branch) {
        throw new BadRequestException('Assigned branch not found or belongs to a different tenant');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase().trim(),
        name: dto.name,
        passwordHash,
        tenantId,
        roleId: dto.roleId,
        branchId: dto.branchId || null,
      },
      include: {
        role: true,
      },
    });

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name,
    };
  }

  /**
   * Authenticates a user and issues JWT tokens.
   */
  async login(dto: LoginDto) {
    const tenantId = dto.tenantId || TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException(
        'Tenant context not specified. Please provide a tenantId in the body or x-tenant-id header.',
      );
    }

    // Explicitly run the database query inside the tenant context to ensure isolation
    const user = await this.prisma.user.findFirst({
      where: {
        email: dto.email.toLowerCase().trim(),
        tenantId,
        deletedAt: null,
      },
      include: {
        role: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens({
      userId: user.id,
      tenantId: user.tenantId,
      branchId: user.branchId,
      role: user.role.name,
    });

    // Hash and save refresh token
    const refreshTokenHash = await bcrypt.hash(tokens.refreshToken, this.saltRounds);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.name,
        tenantId: user.tenantId,
        branchId: user.branchId,
      },
      ...tokens,
    };
  }

  /**
   * Standard Token Rotation (Refresh).
   */
  async refreshToken(dto: RefreshTokenDto) {
    try {
      const payload: JwtPayload = this.jwtService.verify(dto.refreshToken, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
      });

      // Find user under this tenant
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

      if (!user || !user.refreshTokenHash) {
        throw new UnauthorizedException('Invalid or revoked refresh token');
      }

      // Verify refresh token hash matches stored record
      const isTokenValid = await bcrypt.compare(dto.refreshToken, user.refreshTokenHash);
      if (!isTokenValid) {
        throw new UnauthorizedException('Invalid or revoked refresh token');
      }

      // Generate new token pair
      const tokens = await this.generateTokens({
        userId: user.id,
        tenantId: user.tenantId,
        branchId: user.branchId,
        role: user.role.name,
      });

      // Save new refresh token hash
      const newRefreshTokenHash = await bcrypt.hash(tokens.refreshToken, this.saltRounds);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { refreshTokenHash: newRefreshTokenHash },
      });

      return tokens;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  /**
   * Log out user and revoke refresh token.
   */
  async logout(userId: string, accessToken?: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });

    if (accessToken) {
      await this.redisService.blacklistToken(accessToken, 900);
    }

    return { success: true, message: 'Logged out successfully' };
  }

  /**
   * Generates a pair of Access and Refresh tokens.
   */
  private async generateTokens(payload: JwtPayload) {
    const plainPayload = {
      userId: payload.userId,
      tenantId: payload.tenantId,
      branchId: payload.branchId,
      role: payload.role,
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(plainPayload, {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: this.configService.get<string>('jwt.accessExpiration', '15m') as any,
      }),
      this.jwtService.signAsync(plainPayload, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
        expiresIn: this.configService.get<string>('jwt.refreshExpiration', '7d') as any,
      }),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }
}
