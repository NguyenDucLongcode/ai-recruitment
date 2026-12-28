import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectCompanyDto {
  @ApiProperty({ example: 'Incomplete business registration details.' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
