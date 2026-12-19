import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional, IsNumber, IsInt, IsBoolean, Matches, MaxLength, Min, Max } from 'class-validator';

// Either the user's id (a UUID) or their email address.
const ID_OR_EMAIL = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i;

export class CreateRefereeDto {
  @ApiProperty({ example: 'uuid-or-email' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  @Matches(ID_OR_EMAIL, { message: 'userId must be a user id (UUID) or an email address' })
  userId!: string;

  @ApiPropertyOptional({ example: 0 })
  @IsInt()
  @Min(0)
  @Max(100_000)
  @IsOptional()
  matchesOfficiated?: number;

  @ApiPropertyOptional({ example: 0, description: '0 to 10' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(10)
  @IsOptional()
  rating?: number;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  isSuspended?: boolean;
}
