import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Tenants')
@Controller('tenants')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  @ApiOperation({ summary: 'System-wide endpoint to create a new Tenant' })
  @ApiResponse({ status: 201, description: 'Tenant successfully created.' })
  @ApiResponse({ status: 400, description: 'Invalid payload.' })
  @ApiResponse({ status: 409, description: 'Unique constraint conflict (slug/domain/subdomain).' })
  create(@Body() dto: CreateTenantDto) {
    return this.tenantService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get a list of all active Tenants in the platform' })
  @ApiResponse({ status: 200, description: 'Array of active tenants returned.' })
  findAll() {
    return this.tenantService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get profile details of a specific Tenant' })
  @ApiResponse({ status: 200, description: 'Tenant profile retrieved.' })
  @ApiResponse({ status: 404, description: 'Tenant not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update configuration settings of a specific Tenant' })
  @ApiResponse({ status: 200, description: 'Tenant settings successfully updated.' })
  @ApiResponse({ status: 404, description: 'Tenant not found.' })
  @ApiResponse({ status: 409, description: 'Unique constraint conflict (slug/domain/subdomain).' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTenantDto) {
    return this.tenantService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a Tenant from the platform' })
  @ApiResponse({ status: 200, description: 'Tenant soft deleted successfully.' })
  @ApiResponse({ status: 404, description: 'Tenant not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.remove(id);
  }
}
