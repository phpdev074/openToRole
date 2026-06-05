import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BranchService } from './branch.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantRequiredGuard } from '../tenancy/tenant-required.guard';
import { AuditLogTrack } from '../audit-log/decorators/audit-log.decorator';

@ApiTags('Branches')
@Controller('branches')
@UseGuards(JwtAuthGuard, TenantRequiredGuard)
@ApiBearerAuth()
@ApiHeader({ name: 'x-tenant-id', required: true, description: 'Active Tenant ID' })
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Post()
  @AuditLogTrack({ action: 'BRANCH_CREATED', module: 'BRANCH' })
  @ApiOperation({ summary: 'Create a new branch under the active tenant context' })
  @ApiResponse({ status: 201, description: 'Branch successfully created.' })
  @ApiResponse({ status: 400, description: 'Tenant header missing or payload invalid.' })
  create(@Body() dto: CreateBranchDto) {
    return this.branchService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get a list of all active branches for the current tenant' })
  @ApiResponse({ status: 200, description: 'Active branches returned.' })
  findAll() {
    return this.branchService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get profile details of a specific branch for the current tenant' })
  @ApiResponse({ status: 200, description: 'Branch details retrieved.' })
  @ApiResponse({ status: 404, description: 'Branch not found or belongs to another tenant.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.branchService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update configuration settings for a specific branch' })
  @ApiResponse({ status: 200, description: 'Branch settings updated.' })
  @ApiResponse({ status: 404, description: 'Branch not found.' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBranchDto) {
    return this.branchService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a branch under the current tenant' })
  @ApiResponse({ status: 200, description: 'Branch soft deleted successfully.' })
  @ApiResponse({ status: 404, description: 'Branch not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.branchService.remove(id);
  }
}
