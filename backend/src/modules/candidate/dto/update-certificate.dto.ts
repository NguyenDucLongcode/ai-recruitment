import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateCertificateDto {
  @ApiPropertyOptional({ example: 'AWS Certified Developer' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: 'Amazon Web Services' })
  @IsOptional()
  @IsString()
  issuer?: string;

  @ApiPropertyOptional({ example: '2024-03-15T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  issuedAt?: string;
}
