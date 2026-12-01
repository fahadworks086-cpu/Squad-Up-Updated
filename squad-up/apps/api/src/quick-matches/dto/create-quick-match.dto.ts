import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsArray, ValidateNested, IsBoolean, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class QuickMatchPlayerDto {
  @ApiProperty({ example: 'TEAM_A' })
  @IsString()
  team!: 'TEAM_A' | 'TEAM_B';

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsNumber()
  jerseyNumber?: number;

  @ApiPropertyOptional({ example: 'PIVOT' })
  @IsOptional()
  @IsString()
  position?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isStarter?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isUser?: boolean;
}

export class CreateQuickMatchDto {
  @ApiProperty({ example: 'Thunder FC' })
  @IsString()
  teamAName!: string;

  @ApiProperty({ example: 'Shadow FC' })
  @IsString()
  teamBName!: string;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(90)
  halfDuration?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(15)
  playersAside?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(15)
  subsCount?: number;

  @ApiPropertyOptional({ example: 'Night Futsal Friendly' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ type: [QuickMatchPlayerDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuickMatchPlayerDto)
  players?: QuickMatchPlayerDto[];

  @ApiPropertyOptional({ example: 'IN_PROGRESS' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  currentHalf?: number;
}
