import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@squadup/types';
import { PlayersService } from './players.service';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

const ELEVATED_ROLES: string[] = [UserRole.ADMIN, UserRole.SUPER_ADMIN];

// Reads a page/limit query value: whole numbers only, clamped, 400 on junk instead of a 500.
// (Query values are typed as strings on purpose: a number type makes the global pipe turn a missing value into NaN.)
function intParam(name: string, raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n)) {
    throw new BadRequestException(`${name} must be a whole number`);
  }
  return Math.min(Math.max(n, min), max);
}

@ApiTags('players')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('players')
export class PlayersController {
  constructor(
    private readonly playersService: PlayersService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all players' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'position', required: false, type: String })
  @ApiQuery({ name: 'role', required: false, type: String })
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('position') position?: string,
    @Query('role') role?: string,
    @CurrentUser() viewer?: any,
  ) {
    if (search && search.length > 100) {
      throw new BadRequestException('search must be at most 100 characters');
    }
    const result = await this.playersService.findAll(
      intParam('page', page, 1, 1, 100000),
      intParam('limit', limit, 100, 1, 250),
      search,
      position,
      role,
      viewer,
    );
    return { success: true, ...result };
  }

  @Patch(':id/toggle-verify')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Toggle player verification badge (Admin)' })
  async toggleVerify(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.playersService.toggleVerify(id);
    return { success: true, data };
  }

  @Patch(':id/admin-update')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update player role or status (Admin)' })
  async adminUpdateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminUpdateUserDto,
    @CurrentUser() actor: any,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!target) {
      throw new NotFoundException('Player not found');
    }

    if (id === actor.id && (body.role !== undefined || body.isSuspended !== undefined)) {
      throw new ForbiddenException('You cannot change your own role or suspension status');
    }

    if (actor.role !== UserRole.SUPER_ADMIN) {
      const touchesElevated =
        ELEVATED_ROLES.includes(target.role) ||
        (body.role !== undefined && ELEVATED_ROLES.includes(body.role));
      if (touchesElevated) {
        throw new ForbiddenException('Only a super admin can manage admin accounts');
      }
    }

    const data = await this.playersService.adminUpdateUser(id, body);
    return { success: true, data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a player by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: any) {
    return { success: true, data: await this.playersService.findOne(id, viewer) };
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get player stats' })
  async getStats(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.playersService.getStats(id) };
  }

  @Get(':id/teams')
  @ApiOperation({ summary: "Get player's teams" })
  async getTeams(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.playersService.getTeams(id) };
  }

  @Get(':id/matches')
  @ApiOperation({ summary: "Get player's match history" })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getMatches(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.playersService.getMatches(
      id,
      intParam('page', page, 1, 1, 100000),
      intParam('limit', limit, 20, 1, 100),
    );
    return { success: true, ...result };
  }
}