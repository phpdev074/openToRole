import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuditLogService } from './audit-log.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantRequiredGuard } from '../tenancy/tenant-required.guard';
import { RolesGuard } from '../auth/rbac/guards/roles.guard';
import { PermissionsGuard } from '../auth/rbac/guards/permissions.guard';
import { Roles } from '../auth/rbac/decorators/roles.decorator';
import { Permissions } from '../auth/rbac/decorators/permissions.decorator';
import { RoleEnum } from '../auth/rbac/roles.enum';

@ApiTags('Audit Logs')
@Controller('audit-logs')
@UseGuards(JwtAuthGuard, TenantRequiredGuard, RolesGuard, PermissionsGuard)
@ApiBearerAuth()
@ApiHeader({ name: 'x-tenant-id', required: true, description: 'Active Tenant ID' })
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @Roles(RoleEnum.SUPER_ADMIN, RoleEnum.TENANT_ADMIN)
  @Permissions('audit-logs:read')
  @ApiOperation({ summary: 'Get all audit logs for the current tenant context' })
  @ApiResponse({ status: 200, description: 'Array of audit logs returned.' })
  @ApiResponse({ status: 403, description: 'Forbidden resource - permissions required.' })
  findAll() {
    return this.auditLogService.findAll();
  }
}
