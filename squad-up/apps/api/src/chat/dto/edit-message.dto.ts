import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EditMessageDto {
  @ApiProperty({ description: 'Updated message text content' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;
}
