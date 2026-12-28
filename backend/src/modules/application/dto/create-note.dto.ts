import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateNoteDto {
  @ApiProperty({ example: 'Candidate has strong NestJS and PostgreSQL experience.' })
  @IsString()
  @IsNotEmpty()
  content: string;
}
