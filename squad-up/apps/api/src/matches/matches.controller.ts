import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { MatchesService } from './matches.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@squadup/types';
import { UpdateMatchStatusDto } from './dto/update-match-status.dto';

@Controller('matches')
@UseGuards(AuthGuard, RolesGuard)
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  async findAll(@Query('tournamentId') tournamentId?: string) {
    return {
      success: true,
      data: await this.matchesService.findAll(tournamentId),
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return {
      success: true,
      data: await this.matchesService.findOne(id),
    };
  }

  @Put(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.REFEREE)
  async updateStatus(@Param('id') id: string, @Body() dto: UpdateMatchStatusDto) {
    return {
      success: true,
      data: await this.matchesService.updateStatus(id, dto.status, dto.potmTeamPlayerId),
    };
  }

  @Post(':id/events')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.REFEREE)
  async addEvent(@Param('id') id: string, @Body() body: any) {
    return {
      success: true,
      data: await this.matchesService.addEvent(id, body),
    };
  }
}
