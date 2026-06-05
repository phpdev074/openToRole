import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: 'Email address of the user', example: 'admin@acme.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Password for the user', example: 'SuperSecurePassword123' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({ description: 'Tenant UUID (Optional if x-tenant-id header is provided)', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', required: false })
  @IsUUID()
  @IsOptional()
  tenantId?: string;
}
