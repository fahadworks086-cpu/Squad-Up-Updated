import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TournamentStatus } from '@squadup/types';

export class UpdateTournamentStatusDto {
  @ApiProperty({ enum: TournamentStatus })
  @IsEnum(TournamentStatus)
  status!: TournamentStatus;
}
