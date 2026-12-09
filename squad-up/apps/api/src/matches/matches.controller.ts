import { Controller, Get, Post, Put, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { User } from '@prisma/client';
import { MatchesService } from './matches.service';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@squadup/types';
import { UpdateMatchStatusDto } from './dto/update-match-status.dto';
import { AddMatchEventDto } from './dto/add-match-event.dto';
import { AssignRefereeDto } from './dto/assign-referee.dto';

@ApiBearerAuth()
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
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.matchesService.findOne(id),
    };
  }

  @Put(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.REFEREE)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMatchStatusDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.matchesService.updateStatus(id, dto.status, dto.potmTeamPlayerId, user),
    };
  }

  @Post(':id/events')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.REFEREE)
  async addEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddMatchEventDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.matchesService.addEvent(id, dto, user),
    };
  }

  @Patch(':id/referee')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  async assignReferee(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignRefereeDto,
  ) {
    return {
      success: true,
      data: await this.matchesService.assignReferee(id, dto.refereeId),
    };
  }
}
