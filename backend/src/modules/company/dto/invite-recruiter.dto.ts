import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class InviteRecruiterDto {
  @ApiProperty({ example: 'recruiter2@example.com' })
  @IsEmail()
  email: string;
}
