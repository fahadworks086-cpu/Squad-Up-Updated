import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentStatus } from '@squadup/types';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createPaymentDto: CreatePaymentDto, userId: string) {
    return this.prisma.payment.create({
      data: {
        ...createPaymentDto,
        userId,
        status: PaymentStatus.PENDING,
      },
      include: {
        user: true,
        team: true,
        tournament: true,
      }
    });
  }

  async findAll(filters: { tournamentId?: string; teamId?: string; status?: string; userId?: string }) {
    const where: any = {};
    if (filters.tournamentId) where.tournamentId = filters.tournamentId;
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.status) where.status = filters.status;
    if (filters.userId) where.userId = filters.userId;

    return this.prisma.payment.findMany({
      where,
      include: {
        user: true,
        team: true,
        tournament: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        user: true,
        team: true,
        tournament: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return payment;
  }

  async approve(id: string) {
    const payment = await this.findOne(id);
    const updated = await this.prisma.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.PAID,
        paidAt: new Date(),
      },
      include: {
        user: true,
        team: true,
        tournament: true,
      }
    });

    // Auto-confirm tournament team registration if pending
    if (payment.tournamentId && payment.teamId) {
      const reg = await this.prisma.tournamentTeam.findUnique({
        where: {
          tournamentId_teamId: {
            tournamentId: payment.tournamentId,
            teamId: payment.teamId,
          },
        },
      });

      if (reg && reg.status !== 'APPROVED') {
        await this.prisma.tournamentTeam.update({
          where: { id: reg.id },
          data: { status: 'APPROVED' },
        });

        await this.prisma.tournament.update({
          where: { id: payment.tournamentId },
          data: { registeredTeams: { increment: 1 } },
        });
      }
    }

    return updated;
  }

  async uploadReceipt(id: string, receipt: string, userId: string) {
    const payment = await this.findOne(id);
    return this.prisma.payment.update({
      where: { id },
      data: {
        receipt,
        method: 'BANK_TRANSFER',
      },
      include: {
        user: true,
        team: true,
        tournament: true,
      },
    });
  }

  async reject(id: string) {
    await this.findOne(id);
    return this.prisma.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.REJECTED,
      },
      include: {
        user: true,
        team: true,
        tournament: true,
      }
    });
  }

  async refund(id: string) {
    await this.findOne(id);
    return this.prisma.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.REFUNDED,
      },
      include: {
        user: true,
        team: true,
        tournament: true,
      }
    });
  }

  async getTournamentSummary(tournamentId: string) {
    const payments = await this.prisma.payment.findMany({
      where: { tournamentId },
    });

    const totalCollected = payments
      .filter((p) => p.status === PaymentStatus.PAID)
      .reduce((sum, p) => sum + p.amount, 0);

    const pendingCount = payments.filter((p) => p.status === PaymentStatus.PENDING).length;
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);

    return {
      totalCollected,
      pendingCount,
      totalAmount,
      totalPayments: payments.length,
    };
  }
}
