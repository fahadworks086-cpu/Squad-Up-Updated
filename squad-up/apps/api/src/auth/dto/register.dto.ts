import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { NAME_PATTERN, ProfileFieldsDto } from './profile-fields';

/** At least 6 non-space characters, so blank or space-padded passwords are refused. */
export const PASSWORD_PATTERN = /^(?:\s*\S){6}/;

export class RegisterDto extends ProfileFieldsDto {
  @ApiProperty({ example: 'Test Player' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(NAME_PATTERN, { message: 'name may only contain letters, spaces, apostrophes, dots and hyphens' })
  name!: string;

  @ApiProperty({ example: 'player@example.com' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'at-least-8-characters', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(PASSWORD_PATTERN, { message: 'password must contain at least 6 characters that are not spaces' })
  password!: string;
}
