import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsUUID, IsArray, ValidateNested, IsNumber, IsEmail, MaxLength, ArrayMaxSize } from 'class-validator';
import { Type, Transform } from 'class-transformer';

const blankToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? undefined : value.trim()) : value;


export class CreateTeamPlayerDto {
  @ApiProperty({ example: 'Hamza Khan' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'player@example.com' })
  @Transform(blankToUndefined)
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ example: 'PIVOT' })
  @IsOptional()
  @IsString()
  position?: string;

  @ApiPropertyOptional({ example: 9 })
  @IsOptional()
  @IsNumber()
  jerseyNumber?: number;
}

export class CreateTeamDto {
  @ApiProperty({ example: 'Lahore Lions FC' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logo?: string;

  @ApiPropertyOptional({ example: 'Red and White' })
  @IsOptional()
  @IsString()
  jersey?: string;

  @ApiPropertyOptional({ example: '00000000-0000-0000-0000-000000000000' })
  @IsOptional()
  @IsString()
  communityId?: string;

  @ApiPropertyOptional({ example: 'Lahore' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'PIVOT' })
  @IsOptional()
  @IsString()
  captainPosition?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsNumber()
  captainJerseyNumber?: number;

  @ApiPropertyOptional({ type: () => [CreateTeamPlayerDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CreateTeamPlayerDto)
  players?: CreateTeamPlayerDto[];
}

