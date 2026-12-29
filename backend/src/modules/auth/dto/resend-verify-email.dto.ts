import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

/** DTO yêu cầu gửi lại mã xác thực email 6 số. */
export class ResendVerifyEmailDto {
  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;
}
