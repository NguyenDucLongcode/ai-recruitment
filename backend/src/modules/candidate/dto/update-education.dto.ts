import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

export class UpdateEducationDto {
  @ApiPropertyOptional({ example: 'Hanoi University of Science and Technology' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Tên trường không được để trống' })
  school?: string;

  @ApiPropertyOptional({ example: 'Master' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Bằng cấp không được để trống' })
  degree?: string;

  @ApiPropertyOptional({ example: 'Software Engineering' })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiPropertyOptional({ example: '2018-09' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng bắt đầu phải đúng định dạng YYYY-MM',
  })
  startDate?: string;

  @ApiPropertyOptional({ example: '2022-06' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng kết thúc phải đúng định dạng YYYY-MM',
  })
  @IsAfterStartDate('startDate')
  endDate?: string;
}
