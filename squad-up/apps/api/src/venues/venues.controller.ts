import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { VenuesService } from './venues.service';
import { CreateVenueDto } from './dto/create-venue.dto';
import { UpdateVenueDto } from './dto/update-venue.dto';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@squadup/types';

@ApiBearerAuth()
@Controller('venues')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
export class VenuesController {
  constructor(private readonly venuesService: VenuesService) {}

  @Get()
  async findAll(@Query('communityId') communityId?: string) {
    return {
      success: true,
      data: await this.venuesService.findAll(communityId),
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return {
      success: true,
      data: await this.venuesService.findOne(id),
    };
  }

  @Post()
  async create(@Body() body: CreateVenueDto) {
    return {
      success: true,
      data: await this.venuesService.create(body),
    };
  }

  @Put(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateVenueDto) {
    return {
      success: true,
      data: await this.venuesService.update(id, body),
    };
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.venuesService.remove(id);
    return {
      success: true,
      message: 'Venue deleted successfully',
    };
  }
}
