import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export const PAYMENT_METHODS = ['STRIPE', 'JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER', 'CASH'] as const;

export class CreatePaymentDto {
  @ApiProperty({ example: 'tournament-uuid' })
  @IsUUID()
  tournamentId!: string;

  @ApiProperty({ example: 'team-uuid' })
  @IsUUID()
  teamId!: string;

  @ApiPropertyOptional({
    example: 5000,
    description: 'Optional. The server uses the tournament entry fee. If sent, it must match.',
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  amount?: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  @IsIn(PAYMENT_METHODS)
  method!: string;

  @ApiPropertyOptional({ example: 'data:image/png;base64,...' })
  @IsOptional()
  @IsString()
  @MaxLength(8_000_000)
  receipt?: string;
}