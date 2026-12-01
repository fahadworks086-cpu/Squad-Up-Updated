import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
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
import { TeamsService } from './teams.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddPlayerDto } from './dto/add-player.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('teams')
@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Post()
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new team' })
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateTeamDto, @CurrentUser() user: User) {
    return {
      success: true,
      data: await this.teamsService.create(dto, user),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all teams' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'communityId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('communityId') communityId?: string,
    @Query('search') search?: string,
  ) {
    const result = await this.teamsService.findAll(
      page || 1,
      limit || 20,
      communityId,
      search,
    );
    return { success: true, ...result };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a team by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.teamsService.findOne(id),
    };
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a team' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeamDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.teamsService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a team' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    await this.teamsService.remove(id, user);
  }

  @Post(':id/players')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a player to the team' })
  async addPlayer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddPlayerDto,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.teamsService.addPlayer(id, dto, user),
    };
  }

  @Delete(':id/players/:playerId')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a player from the team' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePlayer(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('playerId', ParseUUIDPipe) playerId: string,
    @CurrentUser() user: User,
  ) {
    await this.teamsService.removePlayer(id, playerId, user);
  }

  @Patch(':id/captain')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Transfer captaincy to another player' })
  async transferCaptain(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('newCaptainId') newCaptainId: string,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.teamsService.transferCaptain(id, newCaptainId, user),
    };
  }

  @Patch('registrations/:registrationId/approve')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve a team tournament registration' })
  async approveRegistration(
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.teamsService.approveRegistration(
        registrationId,
        user,
      ),
    };
  }

  @Patch('registrations/:registrationId/reject')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a team tournament registration' })
  async rejectRegistration(
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @CurrentUser() user: User,
  ) {
    return {
      success: true,
      data: await this.teamsService.rejectRegistration(
        registrationId,
        user,
      ),
    };
  }
}
