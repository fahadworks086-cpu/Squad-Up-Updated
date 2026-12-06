import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { MatchEventType } from '@squadup/types';

export class AddMatchEventDto {
  @ApiProperty({ enum: MatchEventType })
  @IsEnum(MatchEventType)
  type!: MatchEventType;

  @ApiProperty()
  @IsUUID()
  teamId!: string;

  // The user behind the roster row is derived server-side, so the client cannot attribute
  // an event to someone who is not in the match.
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teamPlayerId?: string;

  @ApiProperty({ minimum: 0, maximum: 300 })
  @IsInt()
  @Min(0)
  @Max(300)
  minute!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
