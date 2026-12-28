import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({ example: 'TechCorp Vietnam' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Leading AI & Software company.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '123 Nguyen Hue, District 1, HCMC' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'hr@techcorp.vn' })
  @IsOptional()
  @IsEmail()
  contactEmail?: string;
}
