import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { NAME_PATTERN, ProfileFieldsDto } from './profile-fields';

export class UpdateProfileDto extends ProfileFieldsDto {
  @ApiPropertyOptional({ example: 'Ali Khan' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(NAME_PATTERN, { message: 'name may only contain letters, spaces, apostrophes, dots and hyphens' })
  name?: string;
}
