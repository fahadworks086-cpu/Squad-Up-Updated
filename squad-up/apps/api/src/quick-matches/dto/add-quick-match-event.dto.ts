import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, Min } from 'class-validator';

export class AddQuickMatchEventDto {
  @ApiProperty({ example: 'TEAM_A' })
  @IsString()
  team!: 'TEAM_A' | 'TEAM_B';

  @ApiProperty({ example: 'GOAL' })
  @IsString()
  type!: string;

  @ApiProperty({ example: 12 })
  @IsNumber()
  @Min(0)
  minute!: number;

  @ApiPropertyOptional({ example: 'Ahmed Khan' })
  @IsOptional()
  @IsString()
  playerName?: string;

  @ApiPropertyOptional({ example: 'player-uuid' })
  @IsOptional()
  @IsString()
  playerId?: string;

  @ApiPropertyOptional({ example: 'Hamza Ali' })
  @IsOptional()
  @IsString()
  assistPlayerName?: string;

  @ApiPropertyOptional({ example: 'Curling top-corner free kick' })
  @IsOptional()
  @IsString()
  notes?: string;
}
