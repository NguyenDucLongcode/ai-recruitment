import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApplicationStatus } from '../../../generated/prisma/enums';

export class UpdateApplicationStatusDto {
  @ApiProperty({
    enum: [
      ApplicationStatus.REVIEWING,
      ApplicationStatus.SHORTLISTED,
      ApplicationStatus.INTERVIEW,
      ApplicationStatus.OFFERED,
      ApplicationStatus.HIRED,
      ApplicationStatus.REJECTED,
    ],
    example: ApplicationStatus.REVIEWING,
  })
  @IsEnum(ApplicationStatus)
  status: ApplicationStatus;

  @ApiPropertyOptional({ example: 'Strong backend skills, moving to review.' })
  @IsOptional()
  @IsString()
  note?: string;
}
