import { GenerateFixturesDto } from './dto/generate-fixtures.dto';
import { Controller, Get, Post, Body, Query, Param, UseGuards } from '@nestjs/common';
import { FixturesService } from './fixtures.service';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@squadup/types';

@ApiBearerAuth()
@Controller('fixtures')
@UseGuards(AuthGuard, RolesGuard)
export class FixturesController {
  constructor(private readonly fixturesService: FixturesService) {}

  @Get()
  async getFixtures(@Query('tournamentId') tournamentId: string) {
    return {
      success: true,
      data: await this.fixturesService.getFixtures(tournamentId),
    };
  }

  @Post('generate')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  async generate(@Body() body: GenerateFixturesDto) {
    return {
      success: true,
      data: await this.fixturesService.generate(body),
    };
  }
}
