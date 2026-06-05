import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserService } from './user.service';
import { CreateUserAdminDto } from './dto/create-user-admin.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantRequiredGuard } from '../tenancy/tenant-required.guard';
import { RolesGuard } from '../auth/rbac/guards/roles.guard';
import { PermissionsGuard } from '../auth/rbac/guards/permissions.guard';
import { Roles } from '../auth/rbac/decorators/roles.decorator';
import { Permissions } from '../auth/rbac/decorators/permissions.decorator';
import { RoleEnum } from '../auth/rbac/roles.enum';
import { AuditLogTrack } from '../audit-log/decorators/audit-log.decorator';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard, TenantRequiredGuard, RolesGuard, PermissionsGuard)
@ApiBearerAuth()
@ApiHeader({ name: 'x-tenant-id', required: true, description: 'Active Tenant ID' })
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Roles(RoleEnum.SUPER_ADMIN, RoleEnum.TENANT_ADMIN)
  @Permissions('users:create')
  @AuditLogTrack({ action: 'USER_CREATED', module: 'USER' })
  @ApiOperation({ summary: 'Create a new user under the active tenant (Tenant Admin only)' })
  @ApiResponse({ status: 201, description: 'User successfully created.' })
  @ApiResponse({ status: 400, description: 'Payload invalid or Role/Branch belongs to another tenant.' })
  @ApiResponse({ status: 403, description: 'Forbidden resource - permissions required.' })
  @ApiResponse({ status: 409, description: 'Email conflict.' })
  create(@Body() dto: CreateUserAdminDto) {
    return this.userService.create(dto);
  }

  @Get()
  @Permissions('users:read')
  @ApiOperation({ summary: 'List all active users under the current tenant' })
  @ApiResponse({ status: 200, description: 'Array of users returned.' })
  @ApiResponse({ status: 403, description: 'Forbidden resource - permissions required.' })
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  @Permissions('users:read')
  @ApiOperation({ summary: 'Get details of a specific user under the current tenant' })
  @ApiResponse({ status: 200, description: 'User details retrieved.' })
  @ApiResponse({ status: 404, description: 'User not found or belongs to another tenant.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleEnum.SUPER_ADMIN, RoleEnum.TENANT_ADMIN)
  @Permissions('users:update')
  @AuditLogTrack({ action: 'USER_UPDATED', module: 'USER' })
  @ApiOperation({ summary: 'Update profile details of a user' })
  @ApiResponse({ status: 200, description: 'User profile updated successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleEnum.SUPER_ADMIN, RoleEnum.TENANT_ADMIN)
  @Permissions('users:delete')
  @AuditLogTrack({ action: 'USER_DELETED', module: 'USER' })
  @ApiOperation({ summary: 'Soft delete a user from the active tenant' })
  @ApiResponse({ status: 200, description: 'User successfully soft deleted.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.userService.remove(id);
  }
}
