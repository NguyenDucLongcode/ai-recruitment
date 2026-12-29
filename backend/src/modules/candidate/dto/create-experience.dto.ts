import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

export class CreateExperienceDto {
  @ApiProperty({ example: 'Acme Tech' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên công ty' })
  companyName: string;

  @ApiProperty({ example: 'Backend Developer' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập vị trí công việc' })
  position: string;

  @ApiProperty({ example: '2022-01' })
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng bắt đầu phải đúng định dạng YYYY-MM',
  })
  startDate: string;

  @ApiPropertyOptional({ example: '2024-06' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng kết thúc phải đúng định dạng YYYY-MM',
  })
  @IsAfterStartDate('startDate')
  endDate?: string;

  @ApiPropertyOptional({ example: 'Built REST APIs with NestJS and Prisma.' })
  @IsOptional()
  @IsString()
  description?: string;
}
