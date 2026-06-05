import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateBranchDto {
  @ApiProperty({ description: 'The display name of the branch', example: 'Downtown Office' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'City where the branch is located', example: 'San Francisco', required: false })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiProperty({ description: 'Full street address of the branch', example: '123 Market St, Suite 400', required: false })
  @IsString()
  @IsOptional()
  address?: string;
}
