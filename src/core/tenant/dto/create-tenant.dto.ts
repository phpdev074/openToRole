import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches, IsHexColor, IsEnum } from 'class-validator';

export enum TenantStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export class CreateTenantDto {
  @ApiProperty({ description: 'The display name of the tenant', example: 'Acme Corporation' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Unique slug for URL routing, must be lowercase alphanumeric and hyphens only', example: 'acme' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9-]+$/, { message: 'Slug can only contain lowercase letters, numbers, and hyphens' })
  slug: string;

  @ApiProperty({ description: 'URL/path to the company logo image', example: 'https://cdn.acme.com/logo.png', required: false })
  @IsString()
  @IsOptional()
  logo?: string;

  @ApiProperty({ description: 'Custom root domain mapped to the tenant', example: 'acme.com', required: false })
  @IsString()
  @IsOptional()
  domain?: string;

  @ApiProperty({ description: 'Subdomain prefix for tenant routing', example: 'acme', required: false })
  @IsString()
  @IsOptional()
  @Matches(/^[a-z0-9-]+$/, { message: 'Subdomain can only contain lowercase letters, numbers, and hyphens' })
  subdomain?: string;

  @ApiProperty({ description: 'Hex color value for custom branding', example: '#4F46E5', required: false })
  @IsHexColor({ message: 'themeColor must be a valid hex color code (e.g., #4F46E5)' })
  @IsOptional()
  themeColor?: string;

  @ApiProperty({ description: 'Current status of the tenant account', enum: TenantStatus, default: TenantStatus.ACTIVE, required: false })
  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus = TenantStatus.ACTIVE;
}
