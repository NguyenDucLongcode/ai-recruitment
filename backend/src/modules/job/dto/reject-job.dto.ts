import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectJobDto {
  @ApiProperty({ example: 'Salary range is missing or description is unclear.' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
