import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { TournamentFormat } from '@squadup/types';

export class GenerateFixturesDto {
  @ApiProperty()
  @IsUUID()
  tournamentId!: string;

  @ApiPropertyOptional({ enum: TournamentFormat })
  @IsOptional()
  @IsEnum(TournamentFormat)
  format?: TournamentFormat;

  // Optional subset of the tournament's APPROVED teams.
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(64)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  teams?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledStart?: string;
}
