import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

export class CreateEducationDto {
  @ApiProperty({ example: 'Hanoi University of Science and Technology' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên trường' })
  school: string;

  @ApiProperty({ example: 'Bachelor' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập bằng cấp' })
  degree: string;

  @ApiPropertyOptional({ example: 'Computer Science' })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiProperty({ example: '2018-09' })
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng bắt đầu phải đúng định dạng YYYY-MM',
  })
  startDate: string;

  @ApiPropertyOptional({ example: '2022-06' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng kết thúc phải đúng định dạng YYYY-MM',
  })
  @IsAfterStartDate('startDate')
  endDate?: string;
}
