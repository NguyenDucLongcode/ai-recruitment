import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUrl, Matches } from 'class-validator';
import {
  IsAfterStartDate,
  YYYY_MM_REGEX,
} from '../../../common/validators/date-range.validator';

/** DTO cập nhật dự án cá nhân của ứng viên. */
export class UpdateProjectDto {
  @ApiPropertyOptional({ example: 'AI Recruitment Platform v2' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Tên dự án không được để trống' })
  name?: string;

  @ApiPropertyOptional({ example: 'Tech Lead' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ example: 'Mô tả cập nhật.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'NestJS, Prisma, Ollama' })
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
