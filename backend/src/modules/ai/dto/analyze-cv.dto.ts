import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class AnalyzeCvDto {
  @ApiPropertyOptional({
    description: 'Optional extra focus instructions for CV analysis',
  })
  @IsOptional()
  @IsString()
  focus?: string;
}
