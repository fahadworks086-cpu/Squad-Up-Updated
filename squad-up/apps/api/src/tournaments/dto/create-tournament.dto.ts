import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  IsDateString,
  IsObject,
  Min,
} from 'class-validator';
import { TournamentFormat, TournamentVisibility } from '@squadup/types';;

export class CreateTournamentDto {
  @ApiPropertyOptional({ example: '00000000-0000-0000-0000-000000000000' })
  @IsOptional()
  @IsString()
  communityId?: string;

  @ApiProperty({ example: 'Lahore Summer Cup 2026' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  banner?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Sports Complex Arena' })
  @IsOptional()
  @IsString()
  venue?: string;

  @ApiPropertyOptional({ example: 'Indoor Court 1' })
  @IsOptional()
  @IsString()
  ground?: string;

  @ApiProperty({ example: '2026-08-01' })
  @IsDateString()
  startDate!: string;

  @ApiPropertyOptional({ example: '2026-08-15' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @IsString()
  startTime?: string;

  @ApiPropertyOptional({ example: 5000, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  entryFee?: number;

  @ApiPropertyOptional({ example: 50000, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  prizePool?: number;

  @ApiPropertyOptional({ example: 16, default: 16 })
  @IsOptional()
  @IsNumber()
  @Min(2)
  maxTeams?: number;

  @ApiPropertyOptional({ example: 4, default: 4 })
  @IsOptional()
  @IsNumber()
  @Min(2)
  minTeams?: number;

  @ApiPropertyOptional({ example: '2026-07-28' })
  @IsOptional()
  @IsDateString()
  registrationDeadline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rules?: string;

  @ApiProperty({ enum: TournamentFormat, example: TournamentFormat.LEAGUE })
  @IsEnum(TournamentFormat)
  format!: TournamentFormat;

  @ApiPropertyOptional({
    enum: TournamentVisibility,
    default: TournamentVisibility.PUBLIC,
  })
  @IsOptional()
  @IsEnum(TournamentVisibility)
  visibility?: TournamentVisibility;

  @ApiPropertyOptional({ description: 'Custom format configuration' })
  @IsOptional()
  @IsObject()
  customFormat?: Record<string, unknown>;
}
