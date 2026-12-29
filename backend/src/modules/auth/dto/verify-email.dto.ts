import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';

/** DTO xác thực email bằng email và mã OTP 6 số. */
export class VerifyEmailDto {
  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập mã xác thực' })
  @Length(6, 6, { message: 'Mã xác thực phải gồm đúng 6 chữ số' })
  code: string;
}
