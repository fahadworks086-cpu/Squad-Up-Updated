import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Tournament, User } from '@prisma/client';
import { TournamentStatus, RegistrationStatus, PaymentStatus } from '@squadup/types';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';

// Tournaments have no per-event squad rule yet. This used to read `minTeams` (a team-count
// setting) by mistake, which made the effective minimum 4.
const MIN_SQUAD_SIZE = 5;

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    dto: CreateTournamentDto,
    user: User,
  ): Promise<Tournament> {
    // If communityId is provided, optionally check permissions
    if (dto.communityId) {
      const community = await this.prisma.community.findUnique({
        where: { id: dto.communityId },
      });

      if (!community) {
        throw new NotFoundException('Community not found');
      }

      if (
        community.createdById !== user.id &&
        user.role !== 'SUPER_ADMIN' &&
        user.role !== 'ADMIN'
      ) {
        const membership = await this.prisma.communityMember.findUnique({
          where: {
            userId_communityId: {
              userId: user.id,
              communityId: dto.communityId,
            },
          },
        });

        if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
          throw new ForbiddenException(
            'Only community admins can create community tournaments',
          );
        }
      }
    } else {
      if (user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
        throw new ForbiddenException(
          'Only administrators can create tournaments',
        );
      }
    }

    // Default registration & payment deadline to at least 2 days before tournament startDate if omitted
    const startDate = new Date(dto.startDate);
    const calculatedDeadline = new Date(startDate.getTime() - 2 * 24 * 60 * 60 * 1000);
    const registrationDeadline = dto.registrationDeadline
      ? new Date(dto.registrationDeadline)
      : calculatedDeadline;

    const tournament = await this.prisma.tournament.create({
      data: {
        communityId: dto.communityId || null,
        name: dto.name,
        logo: dto.logo,
        banner: dto.banner,
        description: dto.description,
        venue: dto.venue,
        ground: dto.ground,
        startDate,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        startTime: dto.startTime,
        entryFee: dto.entryFee !== undefined ? Number(dto.entryFee) : 0,
        prizePool: dto.prizePool !== undefined ? Number(dto.prizePool) : 0,
        maxTeams: dto.maxTeams ?? 16,
        minTeams: dto.minTeams ?? 4,
        registrationDeadline,
        rules: dto.rules,
        format: dto.format,
        visibility: dto.visibility ?? 'PUBLIC',
        status: 'PUBLISHED',
        customFormat: dto.customFormat as any,
      },
    });

    if (dto.communityId) {
      await this.prisma.community.update({
        where: { id: dto.communityId },
        data: { tournamentCount: { increment: 1 } },
      });
    }

    return tournament;
  }

  async findAll(
    page = 1,
    limit = 20,
    communityId?: string,
    status?: TournamentStatus,
    format?: string,
  ) {
    const where: any = {};
    if (communityId) where.communityId = communityId;
    if (status) where.status = status;
    if (format) where.format = format;

    const [tournaments, total] = await Promise.all([
      this.prisma.tournament.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { startDate: 'desc' },
        include: {
          community: {
            select: { id: true, name: true, logo: true, city: true },
          },
          _count: {
            select: { tournamentTeams: true, matches: true },
          },
        },
      }),
      this.prisma.tournament.count({ where }),
    ]);

    return {
      data: tournaments,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Tournament> {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        community: {
          select: { id: true, name: true, logo: true, city: true },
        },
        groups: {
          include: {
            tournamentTeams: {
              include: {
                team: {
                  select: { id: true, name: true, logo: true },
                },
              },
              orderBy: { points: 'desc' },
            },
          },
          orderBy: { order: 'asc' },
        },
        tournamentTeams: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                logo: true,
                captainId: true,
                captain: { select: { id: true, name: true } },
              },
            },
          },
        },
        _count: {
          select: { matches: true, tournamentTeams: true },
        },
      },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    return tournament;
  }

  async update(
    id: string,
    dto: UpdateTournamentDto,
    user: User,
  ): Promise<Tournament> {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: { community: true },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN' &&
      (!tournament.community || tournament.community.createdById !== user.id)
    ) {
      throw new ForbiddenException(
        'Only administrators can update tournaments',
      );
    }

    return this.prisma.tournament.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.logo !== undefined && { logo: dto.logo }),
        ...(dto.banner !== undefined && { banner: dto.banner }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
        ...(dto.venue !== undefined && { venue: dto.venue }),
        ...(dto.ground !== undefined && { ground: dto.ground }),
        ...(dto.startDate !== undefined && {
          startDate: new Date(dto.startDate),
        }),
        ...(dto.endDate !== undefined && {
          endDate: new Date(dto.endDate),
        }),
        ...(dto.startTime !== undefined && { startTime: dto.startTime }),
        ...(dto.entryFee !== undefined && { entryFee: Number(dto.entryFee) }),
        ...(dto.prizePool !== undefined && { prizePool: Number(dto.prizePool) }),
        ...(dto.maxTeams !== undefined && { 
          maxTeams: dto.maxTeams < tournament.registeredTeams ? tournament.registeredTeams : dto.maxTeams 
        }),
        ...(dto.minTeams !== undefined && { minTeams: dto.minTeams }),
        ...(dto.registrationDeadline !== undefined && {
          registrationDeadline: new Date(dto.registrationDeadline),
        }),
        ...(dto.rules !== undefined && { rules: dto.rules }),
        ...(dto.format !== undefined && { format: dto.format }),
        ...(dto.visibility !== undefined && {
          visibility: dto.visibility,
        }),
        ...(dto.customFormat !== undefined && {
          customFormat: dto.customFormat as any,
        }),
      },
    });
  }

  async updateStatus(
    id: string,
    status: TournamentStatus,
    user: User,
  ): Promise<Tournament> {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: { community: true },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN' &&
      (!tournament.community || tournament.community.createdById !== user.id)
    ) {
      throw new ForbiddenException(
        'Only administrators can change tournament status',
      );
    }

    return this.prisma.tournament.update({
      where: { id },
      data: { status },
    });
  }

  async remove(id: string, user: User): Promise<void> {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: { community: true },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN' &&
      (!tournament.community || tournament.community.createdById !== user.id)
    ) {
      throw new ForbiddenException(
        'Only administrators can delete tournaments',
      );
    }

    if (tournament.status === 'IN_PROGRESS') {
      throw new BadRequestException(
        'Cannot delete a tournament that is in progress',
      );
    }

    await this.prisma.tournament.delete({ where: { id } });

    if (tournament.communityId) {
      await this.prisma.community.update({
        where: { id: tournament.communityId },
        data: { tournamentCount: { decrement: 1 } },
      });
    }
  }

  async registerTeam(
    tournamentId: string,
    teamId: string,
    user: User,
    receipt?: string,
  ) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (
      tournament.status !== 'REGISTRATION_OPEN' &&
      tournament.status !== 'PUBLISHED'
    ) {
      throw new BadRequestException(
        'Tournament is not accepting registrations',
      );
    }

    if (tournament.registeredTeams >= tournament.maxTeams) {
      throw new BadRequestException('Tournament is full');
    }

    // 2-Day Cutoff Rule: Registration and payment must be submitted at least 2 days before kickoff
    const now = new Date();
    const twoDaysBeforeKickoff = new Date(
      new Date(tournament.startDate).getTime() - 2 * 24 * 60 * 60 * 1000,
    );
    const deadline = tournament.registrationDeadline
      ? new Date(tournament.registrationDeadline)
      : twoDaysBeforeKickoff;

    if (now > deadline || now > twoDaysBeforeKickoff) {
      throw new BadRequestException(
        'Registration deadline has closed. Registrations must be submitted and fee settled at least 2 days before the tournament kickoff.',
      );
    }

    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (team.playerCount < MIN_SQUAD_SIZE) {
      throw new BadRequestException(
        `Squad size (${team.playerCount}) does not meet the minimum requirement (${MIN_SQUAD_SIZE} players)`,
      );
    }

    if (
      team.captainId !== user.id &&
      user.role !== 'ADMIN' &&
      user.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException('Only the team captain can register');
    }

    const existing = await this.prisma.tournamentTeam.findUnique({
      where: {
        tournamentId_teamId: { tournamentId, teamId },
      },
    });

    // A rejected team may resubmit (its row is reused below); anything else is a duplicate.
    if (existing && existing.status !== 'REJECTED') {
      throw new BadRequestException(
        existing.status === 'APPROVED'
          ? 'Team is already confirmed for this tournament'
          : 'Team registration has already been submitted and is currently pending admin confirmation',
      );
    }

    // Registration and its invoice are written together: no registration without its payment row.
    let registration;
    try {
      registration = await this.prisma.$transaction(async (tx) => {
        const include = {
          team: {
            select: {
              id: true,
              name: true,
              logo: true,
              captain: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
          tournament: { select: { id: true, name: true, startDate: true, entryFee: true } },
        };
        const reg = existing
          ? await tx.tournamentTeam.update({
              where: { id: existing.id },
              data: { status: 'PENDING' },
              include,
            })
          : await tx.tournamentTeam.create({
              data: { tournamentId, teamId, status: 'PENDING' },
              include,
            });

        if (tournament.entryFee > 0) {
          await tx.payment.create({
            data: {
              userId: user.id,
              tournamentId,
              teamId,
              amount: tournament.entryFee,
              method: receipt ? 'BANK_TRANSFER' : 'CASH',
              status: PaymentStatus.PENDING,
              receipt: receipt || null,
            },
          });
        }
        return reg;
      });
    } catch (err: any) {
      // Two simultaneous submissions: the unique (tournamentId, teamId) index lets one win.
      if (err?.code === 'P2002') {
        throw new ConflictException('Team registration has already been submitted');
      }
      throw err;
    }

    return {
      ...registration,
      message: 'Registration submitted successfully. Please complete payment at least 2 days before kickoff. Admin will confirm your squad upon payment verification.',
    };
  }

  async confirmRegistration(tournamentId: string, teamId: string, user: User) {
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only administrators can confirm tournament registrations');
    }

    return this.prisma.$transaction(async (tx) => {
      const tournament = await tx.tournament.findUnique({ where: { id: tournamentId } });
      if (!tournament) {
        throw new NotFoundException('Tournament not found');
      }

      const reg = await tx.tournamentTeam.findUnique({
        where: { tournamentId_teamId: { tournamentId, teamId } },
        include: {
          team: { select: { id: true, name: true, logo: true } },
          tournament: { select: { id: true, name: true } },
        },
      });
      if (!reg) {
        throw new NotFoundException('Registration record not found');
      }
      if (reg.status === 'APPROVED') {
        return reg; // idempotent: confirming twice must not take a second seat
      }

      // Compare-and-set on the status: of two concurrent confirms only one wins the transition.
      const claimed = await tx.tournamentTeam.updateMany({
        where: { id: reg.id, status: reg.status },
        data: { status: 'APPROVED' },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This registration was just changed by someone else. Reload and retry.');
      }

      // Take a seat atomically: the row lock makes "check capacity + increment" one step.
      // Throwing here rolls back the status change above.
      const seat = await tx.tournament.updateMany({
        where: { id: tournamentId, registeredTeams: { lt: tournament.maxTeams } },
        data: { registeredTeams: { increment: 1 } },
      });
      if (seat.count === 0) {
        throw new BadRequestException('Cannot confirm: Tournament is already full');
      }

      await tx.payment.updateMany({
        where: { tournamentId, teamId, status: 'PENDING' },
        data: { status: 'PAID', paidAt: new Date() },
      });

      return { ...reg, status: 'APPROVED' };
    });
  }

  async rejectRegistration(
    tournamentId: string,
    teamId: string,
    user: User,
  ) {
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only administrators can reject tournament registrations');
    }

    return this.prisma.$transaction(async (tx) => {
      const reg = await tx.tournamentTeam.findUnique({
        where: { tournamentId_teamId: { tournamentId, teamId } },
      });
      if (!reg) {
        throw new NotFoundException('Registration record not found');
      }
      if (reg.status === 'REJECTED') {
        return reg; // idempotent: rejecting twice must not release a second seat
      }

      const claimed = await tx.tournamentTeam.updateMany({
        where: { id: reg.id, status: reg.status },
        data: { status: 'REJECTED' },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This registration was just changed by someone else. Reload and retry.');
      }

      // Only an approved team was holding a seat. The `> 0` guard keeps legacy drift from going negative.
      if (reg.status === 'APPROVED') {
        await tx.tournament.updateMany({
          where: { id: tournamentId, registeredTeams: { gt: 0 } },
          data: { registeredTeams: { decrement: 1 } },
        });
      }

      await tx.payment.updateMany({
        where: { tournamentId, teamId, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });

      return { ...reg, status: 'REJECTED' };
    });
  }

  async getPendingRegistrations(tournamentId?: string) {
    const where: any = {
      status: 'PENDING',
    };
    if (tournamentId) where.tournamentId = tournamentId;

    const pendingTeams = await this.prisma.tournamentTeam.findMany({
      where,
      include: {
        team: {
          select: {
            id: true,
            name: true,
            logo: true,
            city: true,
            playerCount: true,
            captainId: true,
            captain: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        tournament: {
          select: {
            id: true,
            name: true,
            startDate: true,
            entryFee: true,
            maxTeams: true,
            registeredTeams: true,
          },
        },
      },
      orderBy: { registeredAt: 'desc' },
    });

    // Attach payment info for each pending team
    const enriched = await Promise.all(
      pendingTeams.map(async (item) => {
        const payment = await this.prisma.payment.findFirst({
          where: {
            tournamentId: item.tournamentId,
            teamId: item.teamId,
          },
          orderBy: { createdAt: 'desc' },
        });

        return {
          id: item.id,
          tournamentId: item.tournamentId,
          teamId: item.teamId,
          status: item.status,
          registeredAt: item.registeredAt,
          team: item.team,
          tournament: item.tournament,
          payment: payment
            ? {
                id: payment.id,
                amount: payment.amount,
                status: payment.status,
                method: payment.method,
                receipt: payment.receipt,
                createdAt: payment.createdAt,
              }
            : null,
        };
      }),
    );

    return enriched;
  }

  async getStandings(tournamentId: string, groupId?: string) {
    const where: any = { 
      tournamentId,
      status: { in: ['APPROVED', 'REGISTERED'] },
    };
    if (groupId) where.groupId = groupId;

    return this.prisma.tournamentTeam.findMany({
      where,
      include: {
        team: {
          select: { id: true, name: true, logo: true },
        },
        group: {
          select: { id: true, name: true },
        },
      },
      orderBy: [
        { points: 'desc' },
        { goalDifference: 'desc' },
        { goalsFor: 'desc' },
      ],
    });
  }
}
