import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateUserAdminDto {
  @ApiProperty({ description: 'Email address of the user', example: 'jane.smith@acme.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Password for the user account', minLength: 6, example: 'SecureP@ss123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ description: 'Full name of the user', example: 'Jane Smith', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ description: 'Contact phone number', example: '+15550199', required: false })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ description: 'UUID of the role to assign', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  @IsUUID()
  @IsNotEmpty()
  roleId: string;

  @ApiProperty({ description: 'UUID of the branch/location to assign', example: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e', required: false })
  @IsUUID()
  @IsOptional()
  branchId?: string;
}
