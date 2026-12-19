import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsInt,
  IsBoolean,
  IsArray,
  IsObject,
  IsUUID,
  IsUrl,
  Min,
  Max,
  MaxLength,
  ArrayMaxSize,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/** Keeps the free-form opening-times object small. */
@ValidatorConstraint({ name: 'smallJson', async: false })
class SmallJson implements ValidatorConstraintInterface {
  validate(value: unknown) {
    try {
      return JSON.stringify(value).length <= 5000;
    } catch {
      return false;
    }
  }
  defaultMessage() {
    return 'availableTimes is too large (max 5000 characters as JSON)';
  }
}

// A photo is a link or a small data URL. The whole request is also capped by the server body limit.
export const MAX_VENUE_PHOTO_LENGTH = 200_000;

export class CreateVenueDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address!: string;

  @ApiPropertyOptional({ description: 'Price per hour, 0 to 1,000,000' })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1_000_000)
  price?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  @Validate(SmallJson)
  availableTimes?: any;

  @ApiPropertyOptional({ description: 'Up to 5 photos' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(MAX_VENUE_PHOTO_LENGTH, { each: true })
  photos?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  mapUrl?: string;

  @ApiPropertyOptional({ description: 'People, 0 to 100,000' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hasParking?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  communityId?: string;
}
