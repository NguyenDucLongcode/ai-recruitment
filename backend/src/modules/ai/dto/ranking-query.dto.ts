import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class RankingQueryDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  jobId: string;

  @ApiPropertyOptional({ enum: ['score', 'date'], default: 'score' })
  @IsOptional()
  @IsIn(['score', 'date'])
  sortBy?: 'score' | 'date' = 'score';

  @ApiPropertyOptional({ description: 'Filter by matched skill name' })
  @IsOptional()
  @IsString()
  skill?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}
