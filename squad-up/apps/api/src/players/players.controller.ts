import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
} from '@nestjs/swagger';
import { PlayersService } from './players.service';

@ApiTags('players')
@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  @ApiOperation({ summary: 'List all players' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'position', required: false, type: String })
  @ApiQuery({ name: 'role', required: false, type: String })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('position') position?: string,
    @Query('role') role?: string,
  ) {
    const result = await this.playersService.findAll(
      page ? Number(page) : 1,
      limit ? Number(limit) : 100,
      search,
      position,
      role,
    );
    return { success: true, ...result };
  }

  @Patch(':id/toggle-verify')
  @ApiOperation({ summary: 'Toggle player verification badge (Admin)' })
  async toggleVerify(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.playersService.toggleVerify(id);
    return {
      success: true,
      data,
    };
  }

  @Patch(':id/admin-update')
  @ApiOperation({ summary: 'Update player role or status (Admin)' })
  async adminUpdateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { role?: string; isVerified?: boolean; isSuspended?: boolean; city?: string },
  ) {
    const data = await this.playersService.adminUpdateUser(id, body);
    return {
      success: true,
      data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a player by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.playersService.findOne(id),
    };
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get player stats' })
  async getStats(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.playersService.getStats(id),
    };
  }

  @Get(':id/teams')
  @ApiOperation({ summary: "Get player's teams" })
  async getTeams(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.playersService.getTeams(id),
    };
  }

  @Get(':id/matches')
  @ApiOperation({ summary: "Get player's match history" })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getMatches(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.playersService.getMatches(
      id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
    return { success: true, ...result };
  }
}

