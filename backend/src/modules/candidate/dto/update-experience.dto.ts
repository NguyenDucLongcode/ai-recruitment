import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

export class UpdateExperienceDto {
  @ApiPropertyOptional({ example: 'Acme Tech' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Tên công ty không được để trống' })
  companyName?: string;

  @ApiPropertyOptional({ example: 'Senior Backend Developer' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Vị trí công việc không được để trống' })
  position?: string;

  @ApiPropertyOptional({ example: '2022-01' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng bắt đầu phải đúng định dạng YYYY-MM',
  })
  startDate?: string;

  @ApiPropertyOptional({ example: '2024-06' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng kết thúc phải đúng định dạng YYYY-MM',
  })
  @IsAfterStartDate('startDate')
  endDate?: string;

  @ApiPropertyOptional({ example: 'Led backend architecture.' })
  @IsOptional()
  @IsString()
  description?: string;
}
