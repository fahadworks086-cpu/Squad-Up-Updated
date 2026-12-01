import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { AuthService } from './auth.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @HttpCode(HttpStatus.OK)
  async getProfile(@CurrentUser() user: User) {
    return {
      success: true,
      data: await this.authService.getProfile(user.id),
    };
  }

  @Post('login')
  @ApiOperation({ summary: 'Login via credentials' })
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: any) {
    const result = await this.authService.login(body);
    return {
      success: true,
      ...result,
    };
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a new player profile' })
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: any) {
    const result = await this.authService.register(body);
    return {
      success: true,
      ...result,
    };
  }

  @Post('verify-otp')
  @ApiOperation({ summary: 'Verify OTP' })
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() body: any) {
    const result = await this.authService.verifyOtp(body);
    return {
      success: true,
      ...result,
    };
  }

  @Put('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ) {
    return {
      success: true,
      data: await this.authService.updateProfile(user.id, dto),
    };
  }
}
