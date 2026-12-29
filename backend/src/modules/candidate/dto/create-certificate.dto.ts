import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { CERT_DATE_REGEX } from '../../../common/validators/date-range.validator';

export class CreateCertificateDto {
  @ApiProperty({ example: 'AWS Certified Solutions Architect' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên chứng chỉ' })
  name: string;

  @ApiPropertyOptional({ example: 'Amazon Web Services' })
  @IsOptional()
  @IsString()
  issuer?: string;

  @ApiPropertyOptional({ example: '2024-03-15' })
  @IsOptional()
  @IsString()
  @Matches(CERT_DATE_REGEX, {
    message: 'Ngày cấp phải đúng định dạng YYYY-MM hoặc YYYY-MM-DD',
  })
  issuedAt?: string;
}
