import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlayerPosition, PreferredFoot } from '@squadup/types';

/**
 * The position codes the web app actually sends (SignupPage, ProfilePage) plus the
 * shared enum values, so both old and new clients keep working.
 */
export const POSITION_CODES: string[] = [
  'GK',
  'FIXO',
  'ALA_L',
  'ALA_R',
  'PIVOT',
  'UNIVERSAL',
  ...Object.values(PlayerPosition),
];

/** Human names: letters from any language, spaces, apostrophes, dots and hyphens. No digits, emoji or HTML. */
export const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '.\-]*$/u;
/** Phone: optional +, then 7 to 15 digits (spaces, dashes and brackets are stripped first). */
export const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
/** Free text must not contain angle brackets, so it cannot carry HTML. */
export const NO_HTML_PATTERN = /^[^<>]*$/;
/** Social handles or links: no spaces and no angle brackets. */
export const HANDLE_PATTERN = /^[^\s<>]+$/;
/** Photos: a small raster image as a data URL, or an http(s) link. SVG is not allowed. */
export const PHOTO_PATTERN =
  /^(data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}|https?:\/\/[^\s<>"']+)$/;
export const MAX_PHOTO_LENGTH = 700_000; // about 500 KB of image data (the app resizes photos to far less)

export const MIN_BIRTH_DATE = '1900-01-01';

/** Blank strings mean "no value": they are stored as null instead of empty text. */
const blankToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

const phoneClean = ({ value }: { value: unknown }) => {
  const v = blankToNull({ value });
  return typeof v === 'string' ? v.replace(/[\s\-()]/g, '') : v;
};

/** True for a real calendar date between 1900-01-01 and today. */
export function isPlausibleBirthDate(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return false;
  // Reject dates that JavaScript silently rolls over, such as 2000-02-31.
  if (/^\d{4}-\d{2}-\d{2}/.test(value) && d.toISOString().slice(0, 10) !== value.slice(0, 10)) {
    return false;
  }
  return d.getTime() >= new Date(MIN_BIRTH_DATE).getTime() && d.getTime() <= Date.now();
}

function IsPlausibleBirthDate(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isPlausibleBirthDate',
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate: isPlausibleBirthDate,
        defaultMessage: () =>
          `${propertyName} must be a real date between ${MIN_BIRTH_DATE} and today`,
      },
    });
}

/** Optional profile fields, shared by sign-up and profile edit. */
export class ProfileFieldsDto {
  @ApiPropertyOptional({ example: '+923001234567' })
  @IsOptional()
  @Transform(phoneClean)
  @IsString()
  @Matches(PHONE_PATTERN, { message: 'phone must be 7 to 15 digits, with an optional leading +' })
  phone?: string;

  @ApiPropertyOptional({ description: 'Small image as a data URL, or an http(s) link' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(MAX_PHOTO_LENGTH, { message: 'photo is too large' })
  @Matches(PHOTO_PATTERN, { message: 'photo must be a png, jpeg, webp or gif image, or an http(s) link' })
  photo?: string;

  @ApiPropertyOptional({ example: 'Lahore' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(100)
  @Matches(NO_HTML_PATTERN, { message: 'city must not contain < or >' })
  city?: string;

  @ApiPropertyOptional({ example: 'Pakistan' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(100)
  @Matches(NO_HTML_PATTERN, { message: 'country must not contain < or >' })
  country?: string;

  @ApiPropertyOptional({ example: 'Futsal player from Lahore' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(500)
  @Matches(NO_HTML_PATTERN, { message: 'bio must not contain < or >' })
  bio?: string;

  @ApiPropertyOptional({ enum: PreferredFoot })
  @IsOptional()
  @IsEnum(PreferredFoot)
  preferredFoot?: PreferredFoot;

  @ApiPropertyOptional({ enum: POSITION_CODES })
  @IsOptional()
  @IsIn(POSITION_CODES)
  position?: string;

  @ApiPropertyOptional({ example: 175, description: 'cm, 100 to 250' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(250)
  height?: number;

  @ApiPropertyOptional({ example: 70, description: 'kg, 30 to 200' })
  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(200)
  weight?: number;

  @ApiPropertyOptional({ example: '2000-05-15' })
  @IsOptional()
  @IsDateString()
  @IsPlausibleBirthDate()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  jerseyNumber?: number;

  @ApiPropertyOptional({ example: '@alikhan_futsal' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(100)
  @Matches(HANDLE_PATTERN, { message: 'instagram must not contain spaces or < >' })
  instagram?: string;

  @ApiPropertyOptional({ example: 'ali.khan.futsal' })
  @IsOptional()
  @Transform(blankToNull)
  @IsString()
  @MaxLength(100)
  @Matches(HANDLE_PATTERN, { message: 'facebook must not contain spaces or < >' })
  facebook?: string;
}
