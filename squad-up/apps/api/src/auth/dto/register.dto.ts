import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'Test Player' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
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
  password!: string;

  // Optional profile fields: whitelisted only. Typed validation is a follow-up.
  @ApiPropertyOptional() @IsOptional() phone?: any;
  @ApiPropertyOptional() @IsOptional() photo?: any;
  @ApiPropertyOptional() @IsOptional() city?: any;
  @ApiPropertyOptional() @IsOptional() country?: any;
  @ApiPropertyOptional() @IsOptional() bio?: any;
  @ApiPropertyOptional() @IsOptional() preferredFoot?: any;
  @ApiPropertyOptional() @IsOptional() position?: any;
  @ApiPropertyOptional() @IsOptional() height?: any;
  @ApiPropertyOptional() @IsOptional() weight?: any;
  @ApiPropertyOptional() @IsOptional() dateOfBirth?: any;
  @ApiPropertyOptional() @IsOptional() jerseyNumber?: any;
  @ApiPropertyOptional() @IsOptional() instagram?: any;
  @ApiPropertyOptional() @IsOptional() facebook?: any;
}