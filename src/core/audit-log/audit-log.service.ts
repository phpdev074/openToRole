import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenancyContext } from '../tenancy/tenancy.context';

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Persists a new audit log entry.
   * Explicitly accepts tenantId and userId to ensure context-safety when executed asynchronously.
   */
  async create(data: {
    tenantId: string;
    userId?: string | null;
    module: string;
    action: string;
    metadata?: any;
  }) {
    if (!data.tenantId) {
      throw new BadRequestException('Tenant ID is required for audit logging');
    }

    // Run within a tenancy context if not already active, so Prisma extension won't complain
    return this.prisma.auditLog.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId || null,
        module: data.module,
        action: data.action,
        metadata: data.metadata || null,
      },
    });
  }

  /**
   * Retrieves all audit logs for the active tenant.
   * Scoped automatically by Prisma tenancy context middleware.
   */
  async findAll() {
    const tenantId = TenancyContext.getTenantId();
    if (!tenantId) {
      throw new BadRequestException('Tenant context not active');
    }

    return this.prisma.auditLog.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });
  }
}
