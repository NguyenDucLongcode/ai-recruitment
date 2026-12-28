import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateEducationDto {
  @ApiPropertyOptional({ example: 'Hanoi University of Science and Technology' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  school?: string;

  @ApiPropertyOptional({ example: 'Master' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  degree?: string;

  @ApiPropertyOptional({ example: 'Software Engineering' })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiPropertyOptional({ example: '2018-09-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2022-06-30T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
