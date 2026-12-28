import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { Role } from '../../../generated/prisma/enums';

export class RegisterDto {
  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123', minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({
    enum: [Role.CANDIDATE, Role.RECRUITER],
    example: Role.CANDIDATE,
  })
  @IsIn([Role.CANDIDATE, Role.RECRUITER])
  role: typeof Role.CANDIDATE | typeof Role.RECRUITER;
}
