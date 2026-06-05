import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterTenantDto {
  @ApiProperty({ description: 'Name of the company/tenant', example: 'Acme Corp' })
  @IsString()
  @IsNotEmpty()
  companyName: string;

  @ApiProperty({ description: 'Unique slug for tenant routing/subdomain', example: 'acme' })
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiProperty({ description: 'Email address of the tenant administrator', example: 'admin@acme.com' })
  @IsEmail()
  adminEmail: string;

  @ApiProperty({ description: 'Password for the admin user', minLength: 6, example: 'SuperSecurePassword123' })
  @IsString()
  @MinLength(6)
  adminPassword: string;

  @ApiProperty({ description: 'Full name of the admin user', example: 'John Doe', required: false })
  @IsString()
  @IsOptional()
  adminName?: string;
}
