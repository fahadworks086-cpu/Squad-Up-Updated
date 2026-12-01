import { IsString, IsNotEmpty, IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterTeamDto {
  @ApiProperty({ example: '00000000-0000-0000-0000-000000000000' })
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  teamId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receipt?: string;
}
