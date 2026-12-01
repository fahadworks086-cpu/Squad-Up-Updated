import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@squadup/types';

@ApiTags('analytics')
@Controller('analytics')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get global dashboard statistics' })
  async getDashboard() {
    return {
      success: true,
      data: await this.analyticsService.getDashboardStats(),
    };
  }

  @Get('top-scorers')
  @ApiOperation({ summary: 'Get top goal scorers' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getTopScorers(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return {
      success: true,
      data: await this.analyticsService.getTopScorers(limitNum),
    };
  }
}
