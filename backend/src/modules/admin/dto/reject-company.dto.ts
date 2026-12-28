import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectReasonDto {
  @ApiProperty({ example: 'Incomplete information or policy violation.' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
