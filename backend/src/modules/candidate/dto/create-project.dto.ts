import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUrl, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

/** DTO tạo dự án cá nhân của ứng viên. */
export class CreateProjectDto {
  @ApiProperty({ example: 'AI Recruitment Platform' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên dự án' })
  name: string;

  @ApiPropertyOptional({ example: 'Full-stack Developer' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ example: 'Xây dựng nền tảng tuyển dụng tích hợp AI.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'NestJS, Next.js, PostgreSQL, Redis' })
  @IsOptional()
  @IsString()
  technologies?: string;

  @ApiPropertyOptional({ example: 'https://github.com/example/ai-recruitment' })
  @IsOptional()
  @IsUrl({}, { message: 'Đường dẫn dự án phải là URL hợp lệ' })
  link?: string;

  @ApiPropertyOptional({ example: '2024-01' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng bắt đầu phải đúng định dạng YYYY-MM',
  })
  startDate?: string;

  @ApiPropertyOptional({ example: '2024-12' })
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_REGEX, {
    message: 'Tháng kết thúc phải đúng định dạng YYYY-MM',
  })
  @IsAfterStartDate('startDate')
  endDate?: string;
}
