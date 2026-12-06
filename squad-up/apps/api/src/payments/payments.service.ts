import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentStatus, UserRole } from '@squadup/types';

type Actor = { id: string; role: string };

// Never include the full user record: it carries the password hash and personal details.
const PAYMENT_INCLUDE = {
  user: { select: { id: true, name: true, email: true, phone: true, photo: true } },
  team: true,
  tournament: true,
} satisfies Prisma.PaymentInclude;

const MAX_RECEIPT_LENGTH = 8_000_000;

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  private isAdmin(actor?: Actor) {
    return !!actor && (actor.role === UserRole.ADMIN || actor.role === UserRole.SUPER_ADMIN);
  }

    async create(dto: CreatePaymentDto, actor: Actor) {
    const [tournament, team] = await Promise.all([
      this.prisma.tournament.findUnique({ where: { id: dto.tournamentId } }),
      this.prisma.team.findUnique({ where: { id: dto.teamId } }),
    ]);
    if (!tournament) throw new NotFoundException('Tournament not found');
    if (!team) throw new NotFoundException('Team not found');

    if (!this.isAdmin(actor) && team.captainId !== actor.id) {
      throw new ForbiddenException('Only the team captain can pay for this team');
    }
    if (!(tournament.entryFee > 0)) {
      throw new BadRequestException('This tournament has no entry fee');
    }
    // The server decides the price. A client-supplied amount may only repeat it.
    if (dto.amount !== undefined && Math.abs(dto.amount - tournament.entryFee) > 0.001) {
      throw new BadRequestException(
        `The amount must equal the tournament entry fee (${tournament.entryFee})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findFirst({
        where: {
          tournamentId: dto.tournamentId,
          teamId: dto.teamId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.PAID] },
        },
      });
      if (existing) {
        throw new ConflictException('A payment for this team and tournament already exists');
      }

      return tx.payment.create({
        data: {
          tournamentId: dto.tournamentId,
          teamId: dto.teamId,
          userId: team.captainId, // team payments belong to the captain
          amount: tournament.entryFee,
          method: dto.method,
          receipt: dto.receipt ?? null,
          status: PaymentStatus.PENDING,
        },
        include: PAYMENT_INCLUDE,
      });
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
      include: PAYMENT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  // With an actor, non-admins may only read their own payments.
  // Other people's payments look like "not found" so their existence is not revealed.
  async findOne(id: string, actor?: Actor) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: PAYMENT_INCLUDE,
    });

    if (!payment || (actor && !this.isAdmin(actor) && payment.userId !== actor.id)) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }
    return payment;
  }

  async approve(id: string) {
    const payment = await this.findOne(id);
    if (payment.status !== PaymentStatus.PENDING) {
      throw new ConflictException(
        `Only pending payments can be approved (this one is ${payment.status})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.PAID, paidAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This payment was already processed');
      }

      // Confirm the team's registration, but only if it is still waiting.
      // A registration an admin rejected is not brought back by a payment.
      const reg = await tx.tournamentTeam.findUnique({
        where: {
          tournamentId_teamId: {
            tournamentId: payment.tournamentId,
            teamId: payment.teamId,
          },
        },
      });
      if (reg && reg.status === 'PENDING') {
        await tx.tournamentTeam.update({
          where: { id: reg.id },
          data: { status: 'APPROVED' },
        });
        await tx.tournament.update({
          where: { id: payment.tournamentId },
          data: { registeredTeams: { increment: 1 } },
        });
      }

      return tx.payment.findUniqueOrThrow({ where: { id }, include: PAYMENT_INCLUDE });
    });
  }

  async uploadReceipt(id: string, receipt: string, actor: Actor) {
    const payment = await this.findOne(id, actor);

    if (payment.status !== PaymentStatus.PENDING) {
      throw new ConflictException('A receipt can only be changed while the payment is pending');
    }
    if (typeof receipt !== 'string' || receipt.length === 0) {
      throw new BadRequestException('A receipt is required');
    }
    if (receipt.length > MAX_RECEIPT_LENGTH) {
      throw new BadRequestException('The receipt file is too large');
    }

    return this.prisma.payment.update({
      where: { id },
      data: { receipt, method: 'BANK_TRANSFER' },
      include: PAYMENT_INCLUDE,
    });
  }

  async reject(id: string) {
    return this.transition(id, PaymentStatus.PENDING, PaymentStatus.REJECTED);
  }

  async refund(id: string) {
    return this.transition(id, PaymentStatus.PAID, PaymentStatus.REFUNDED);
  }

  private async transition(id: string, from: PaymentStatus, to: PaymentStatus) {
    await this.findOne(id);
    const changed = await this.prisma.payment.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    if (changed.count === 0) {
      throw new ConflictException(`Only payments with status ${from} can be changed to ${to}`);
    }
    return this.prisma.payment.findUniqueOrThrow({ where: { id }, include: PAYMENT_INCLUDE });
  }

  async getTournamentSummary(tournamentId: string) {
    const payments = await this.prisma.payment.findMany({ where: { tournamentId } });

    const totalCollected = payments
      .filter((p) => p.status === PaymentStatus.PAID)
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingCount = payments.filter((p) => p.status === PaymentStatus.PENDING).length;
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);

    return { totalCollected, pendingCount, totalAmount, totalPayments: payments.length };
  }
}