import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { User } from '@prisma/client';
import { TournamentStatus } from '@squadup/types';;
import { TournamentsService } from './tournaments.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { UpdateTournamentStatusDto } from './dto/update-tournament-status.dto';
import { RegisterTeamDto } from './dto/register-team.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@squadup/types';

@ApiTags('tournaments')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new tournament' })
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateTournamentDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.create(dto, user),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all tournaments' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'communityId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: TournamentStatus })
  @ApiQuery({ name: 'format', required: false, type: String })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('communityId') communityId?: string,
    @Query('status') status?: TournamentStatus,
    @Query('format') format?: string,
  ) {
    const result = await this.tournamentsService.findAll(
      page || 1,
      limit || 20,
      communityId,
      status,
      format,
    );
    return { success: true, ...result };
  }

  @Get('registrations/pending')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List pending tournament registrations for admin review' })
  @ApiQuery({ name: 'tournamentId', required: false, type: String })
  async getPendingRegistrations(@Query('tournamentId') tournamentId?: string) {
    return {
      success: true,
      data: await this.tournamentsService.getPendingRegistrations(tournamentId),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a tournament by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.tournamentsService.findOne(id),
    };
  }

  @Put(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a tournament' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTournamentDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.update(id, dto, user),
    };
  }

  @Patch(':id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update tournament status' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTournamentStatusDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.updateStatus(id, dto.status, user),
    };
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a tournament' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    await this.tournamentsService.remove(id, user);
  }

  @Post(':id/register')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register a team for a tournament' })
  async registerTeam(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisterTeamDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.registerTeam(
        id,
        dto.teamId,
        user,
        dto.receipt,
      ),
    };
  }

  @Patch(':id/registrations/:teamId/confirm')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin confirm a team registration for a tournament' })
  async confirmRegistration(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.confirmRegistration(id, teamId, user),
    };
  }

  @Patch(':id/registrations/:teamId/reject')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin reject a team registration for a tournament' })
  async rejectRegistration(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.rejectRegistration(id, teamId, user),
    };
  }

  @Get(':id/standings')
  @ApiOperation({ summary: 'Get tournament standings' })
  @ApiQuery({ name: 'groupId', required: false, type: String })
  async getStandings(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('groupId') groupId?: string,
  ) {
    return {
      success: true,
      data: await this.tournamentsService.getStandings(id, groupId),
    };
  }
}
