import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@squadup/types';
import { RefereesService } from './referees.service';
import { CreateRefereeDto } from './dto/create-referee.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('referees')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('referees')
export class RefereesController {
  constructor(private readonly refereesService: RefereesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new referee' })
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateRefereeDto) {
    return { success: true, data: await this.refereesService.create(dto) };
  }

  @Get()
  @ApiOperation({ summary: 'List all referees' })
  async findAll() {
    const data = await this.refereesService.findAll();
    return { success: true, data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a referee by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: any) {
    return { success: true, data: await this.refereesService.findOne(id, viewer) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Remove a referee' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.refereesService.remove(id);
  }
}