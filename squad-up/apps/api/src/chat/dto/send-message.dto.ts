import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({ description: 'Message text content' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;

  @ApiPropertyOptional({ description: 'Message type (TEXT, MATCH_INVITE, STAT_SHARE, IMAGE)', default: 'TEXT' })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiPropertyOptional({ description: 'JSON metadata for special message types' })
  @IsString()
  @IsOptional()
  metadata?: string;
}
