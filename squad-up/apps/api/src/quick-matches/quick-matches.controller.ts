import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { QuickMatchesService } from './quick-matches.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateQuickMatchDto } from './dto/create-quick-match.dto';
import { AddQuickMatchEventDto } from './dto/add-quick-match-event.dto';
import { UpdateQuickMatchDto } from './dto/update-quick-match.dto';

@ApiTags('quick-matches')
@Controller('quick-matches')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class QuickMatchesController {
  constructor(private readonly quickMatchesService: QuickMatchesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new quick match' })
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateQuickMatchDto,
  ) {
    const match = await this.quickMatchesService.create(user.id, dto);
    return {
      success: true,
      data: match,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all quick matches for current user' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @HttpCode(HttpStatus.OK)
  async findAll(
    @CurrentUser() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const result = await this.quickMatchesService.findAll(user.id, pageNum, limitNum, status);
    return {
      success: true,
      ...result,
    };
  }

  @Get('stats/me')
  @ApiOperation({ summary: 'Get aggregated quick match stats for current user profile' })
  @HttpCode(HttpStatus.OK)
  async getStats(@CurrentUser() user: User) {
    const stats = await this.quickMatchesService.getStats(user.id);
    return {
      success: true,
      data: stats,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get quick match details by ID' })
  @HttpCode(HttpStatus.OK)
  async findOne(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const match = await this.quickMatchesService.findOne(user.id, id);
    return {
      success: true,
      data: match,
    };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update quick match details (score, status, half, potm)' })
  @HttpCode(HttpStatus.OK)
  async update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateQuickMatchDto,
  ) {
    const match = await this.quickMatchesService.update(user.id, id, dto);
    return {
      success: true,
      data: match,
    };
  }

  @Post(':id/events')
  @ApiOperation({ summary: 'Add a live event to a quick match' })
  @HttpCode(HttpStatus.CREATED)
  async addEvent(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: AddQuickMatchEventDto,
  ) {
    const match = await this.quickMatchesService.addEvent(user.id, id, dto);
    return {
      success: true,
      data: match,
    };
  }

  @Delete(':id/events/:eventId')
  @ApiOperation({ summary: 'Delete/undo a live match event' })
  @HttpCode(HttpStatus.OK)
  async removeEvent(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Param('eventId') eventId: string,
  ) {
    const match = await this.quickMatchesService.removeEvent(user.id, id, eventId);
    return {
      success: true,
      data: match,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a quick match' })
  @HttpCode(HttpStatus.OK)
  async delete(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.quickMatchesService.delete(user.id, id);
  }
}
