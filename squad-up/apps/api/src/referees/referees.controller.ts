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
import { RefereesService } from './referees.service';
import { CreateRefereeDto } from './dto/create-referee.dto';
import { AuthGuard } from '../common/guards/auth.guard';

@ApiTags('referees')
@Controller('referees')
export class RefereesController {
  constructor(private readonly refereesService: RefereesService) {}

  @Post()
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new referee' })
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateRefereeDto) {
    return {
      success: true,
      data: await this.refereesService.create(dto),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all referees' })
  async findAll() {
    const data = await this.refereesService.findAll();
    return { success: true, data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a referee by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.refereesService.findOne(id),
    };
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a referee' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.refereesService.remove(id);
  }
}
