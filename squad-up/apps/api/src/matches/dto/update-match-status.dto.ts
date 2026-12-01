import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsString, IsOptional } from 'class-validator';
import { MatchStatus } from '@squadup/types';

export class UpdateMatchStatusDto {
  @ApiProperty({ enum: MatchStatus })
  @IsEnum(MatchStatus)
  status!: MatchStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  potmTeamPlayerId?: string;
}
