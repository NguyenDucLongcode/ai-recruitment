import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateInterviewDto {
  @ApiProperty({ example: '2027-01-15T09:00:00.000Z' })
  @IsDateString()
  scheduledAt: string;

  @ApiPropertyOptional({ example: 'Google Meet / Office Room 302' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ example: 'Technical interview with Tech Lead.' })
  @IsOptional()
  @IsString()
  note?: string;
}
