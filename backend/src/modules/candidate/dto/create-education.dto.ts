import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateEducationDto {
  @ApiProperty({ example: 'Hanoi University of Science and Technology' })
  @IsString()
  @IsNotEmpty()
  school: string;

  @ApiProperty({ example: 'Bachelor' })
  @IsString()
  @IsNotEmpty()
  degree: string;

  @ApiPropertyOptional({ example: 'Computer Science' })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiProperty({ example: '2018-09-01T00:00:00.000Z' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ example: '2022-06-30T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
