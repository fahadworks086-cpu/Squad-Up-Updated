import { Controller, Get, Post, Body, Patch, Param, Query, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@squadup/types';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiOperation({ summary: 'Record a new payment' })
  create(@Body() createPaymentDto: CreatePaymentDto, @CurrentUser() user: any) {
    return this.paymentsService.create(createPaymentDto, user).then(data => ({ success: true, data }));
  }

  @Get()
  @ApiOperation({ summary: 'List payments' })
  @ApiQuery({ name: 'tournamentId', required: false })
  @ApiQuery({ name: 'teamId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'userId', required: false })
  findAll(
    @Query('tournamentId') tournamentId?: string,
    @Query('teamId') teamId?: string,
    @Query('status') status?: string,
    @Query('userId') userId?: string,
    @CurrentUser() user?: any,
  ) {
    // If not admin, restrict to payments related to this user
    const isAdmin = user && (user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN);
    const targetUserId = isAdmin ? userId : user?.id;

    return this.paymentsService
      .findAll({ tournamentId, teamId, status, userId: targetUserId })
      .then(data => ({ success: true, data }));
  }

  @Get('my')
  @ApiOperation({ summary: 'List current user pending and completed payments' })
  findMyPayments(@CurrentUser() user: any) {
    return this.paymentsService
      .findAll({ userId: user.id })
      .then(data => ({ success: true, data }));
  }

  @Patch(':id/receipt')
  @ApiOperation({ summary: 'Upload or update payment receipt' })
  uploadReceipt(
    @Param('id') id: string,
    @Body('receipt') receipt: string,
    @CurrentUser() user: any,
  ) {
    return this.paymentsService
      .uploadReceipt(id, receipt, user)
      .then(data => ({ success: true, data }));
  }

  @Get('tournament/:tournamentId/summary')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get payment summary for a tournament' })
  getTournamentSummary(@Param('tournamentId') tournamentId: string) {
    return this.paymentsService.getTournamentSummary(tournamentId).then(data => ({ success: true, data }));
  }

   @Get(':id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.paymentsService.findOne(id, user).then(data => ({ success: true, data }));
  }

  @Patch(':id/approve')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Approve a payment' })
  approve(@Param('id') id: string) {
    return this.paymentsService.approve(id).then(data => ({ success: true, data }));
  }

  @Patch(':id/reject')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Reject a payment' })
  reject(@Param('id') id: string) {
    return this.paymentsService.reject(id).then(data => ({ success: true, data }));
  }

  @Patch(':id/refund')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Refund a payment' })
  refund(@Param('id') id: string) {
    return this.paymentsService.refund(id).then(data => ({ success: true, data }));
  }
}
