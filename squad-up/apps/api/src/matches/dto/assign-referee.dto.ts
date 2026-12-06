import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class AssignRefereeDto {
  // Omit or send null to unassign.
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  refereeId?: string | null;
}
