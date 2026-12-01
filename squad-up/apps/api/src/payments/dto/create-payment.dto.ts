import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsNotEmpty, IsOptional } from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({ example: 'tournament-uuid' })
  @IsString()
  @IsNotEmpty()
  tournamentId!: string;

  @ApiProperty({ example: 'team-uuid' })
  @IsString()
  @IsNotEmpty()
  teamId!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  amount!: number;

  @ApiProperty({ example: 'JAZZCASH', description: 'STRIPE, JAZZCASH, EASYPAISA, BANK_TRANSFER, CASH' })
  @IsString()
  @IsNotEmpty()
  method!: string;

  @ApiPropertyOptional({ example: 'data:image/png;base64,...' })
  @IsOptional()
  @IsString()
  receipt?: string;
}
