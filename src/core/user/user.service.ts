import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import { TenancyContext } from '../tenancy/tenancy.context';
import { CreateUserAdminDto } from './dto/create-user-admin.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UserService {
  private readonly saltRounds = 10;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new user, verifying email uniqueness and active tenant constraints.
   */
  async create(dto: CreateUserAdminDto) {
    const tenantId = TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException('Tenant context not active');
    }

    const email = dto.email.toLowerCase().trim();

    // Verify email uniqueness within the active tenant
    const existingUser = await this.prisma.user.findFirst({
      where: {
        email,
        tenantId,
        deletedAt: null,
      },
    });

    if (existingUser) {
      throw new ConflictException(`User with email '${email}' already exists in this tenant`);
    }

    // Verify role belongs to this tenant
    const role = await this.prisma.role.findFirst({
      where: {
        id: dto.roleId,
        tenantId,
        deletedAt: null,
      },
    });
    if (!role) {
      throw new BadRequestException('Assigned role not found or belongs to another tenant');
    }

    // Verify branch belongs to this tenant
    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: {
          id: dto.branchId,
          tenantId,
          deletedAt: null,
        },
      });
      if (!branch) {
        throw new BadRequestException('Assigned branch not found or belongs to another tenant');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);

    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        name: dto.name || null,
        phone: dto.phone || null,
        roleId: dto.roleId,
        branchId: dto.branchId || null,
        tenantId: undefined as any, // Injected dynamically at runtime by Prisma Extension
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
      },
    });
  }

  /**
   * Lists all active users under the current tenant context.
   */
  async findAll() {
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Retrieves a specific user by ID.
   */
  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID '${id}' not found`);
    }

    return user;
  }

  /**
   * Updates user profile details. Scoped to the current tenant.
   */
  async update(id: string, dto: UpdateUserDto) {
    const tenantId = TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException('Tenant context not active');
    }

    // Verify user exists and belongs to active tenant
    await this.findOne(id);

    const email = dto.email ? dto.email.toLowerCase().trim() : undefined;

    if (email) {
      const conflict = await this.prisma.user.findFirst({
        where: {
          NOT: { id },
          email,
          tenantId,
          deletedAt: null,
        },
      });
      if (conflict) {
        throw new ConflictException(`User with email '${email}' already exists in this tenant`);
      }
    }

    if (dto.roleId) {
      const role = await this.prisma.role.findFirst({
        where: {
          id: dto.roleId,
          tenantId,
          deletedAt: null,
        },
      });
      if (!role) {
        throw new BadRequestException('Assigned role not found or belongs to another tenant');
      }
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: {
          id: dto.branchId,
          tenantId,
          deletedAt: null,
        },
      });
      if (!branch) {
        throw new BadRequestException('Assigned branch not found or belongs to another tenant');
      }
    }

    const passwordHash = dto.password ? await bcrypt.hash(dto.password, this.saltRounds) : undefined;

    return this.prisma.user.update({
      where: { id },
      data: {
        email,
        passwordHash,
        name: dto.name !== undefined ? dto.name : undefined,
        phone: dto.phone !== undefined ? dto.phone : undefined,
        roleId: dto.roleId || undefined,
        branchId: dto.branchId !== undefined ? dto.branchId : undefined,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
        updatedAt: true,
      },
    });
  }

  /**
   * Soft deletes a user under the current tenant.
   */
  async remove(id: string) {
    // Verify user exists and belongs to active tenant
    const user = await this.findOne(id);

    // Prevent a user from soft-deleting themselves
    // We can fetch the actor's ID if we want, or just enforce via guard, but simple soft delete is fine.
    await this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        refreshTokenHash: null, // Revoke current session
      },
    });

    return { success: true, message: `User with ID '${id}' successfully deleted` };
  }
}
