import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      totalCommunities,
      totalTournaments,
      totalTeams,
      totalPlayers,
      payments,
      pendingRegistrationsList,
      recentPayments,
    ] = await Promise.all([
      this.prisma.community.count(),
      this.prisma.tournament.count(),
      this.prisma.team.count(),
      this.prisma.teamPlayer.count(),
      this.prisma.payment.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
      this.prisma.tournamentTeam.findMany({
        where: { status: 'PENDING' },
        include: {
          team: {
            select: {
              id: true,
              name: true,
              logo: true,
              city: true,
              playerCount: true,
              captain: {
                select: { id: true, name: true, email: true, phone: true },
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
      }),
      this.prisma.payment.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          team: { select: { name: true } },
          tournament: { select: { name: true } },
        },
      }),
    ]);

    const enrichedPendingRegistrations = await Promise.all(
      pendingRegistrationsList.map(async (item) => {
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

    const recentActivity = [
      ...enrichedPendingRegistrations.slice(0, 4).map((r) => ({
        title: `Squad Registered: ${r.team?.name}`,
        description: `${r.team?.name} registered for ${r.tournament?.name} (Entry fee: PKR ${r.tournament?.entryFee})`,
        timestamp: r.registeredAt,
      })),
      ...recentPayments.slice(0, 4).map((p) => ({
        title: `Payment ${p.status}: PKR ${p.amount}`,
        description: `${p.team?.name} for ${p.tournament?.name} (${p.method})`,
        timestamp: p.createdAt,
      })),
    ].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    return {
      totalCommunities,
      totalTournaments,
      totalTeams,
      totalPlayers,
      revenue: payments._sum.amount || 0,
      pendingRegistrationsCount: enrichedPendingRegistrations.length,
      pendingRegistrations: enrichedPendingRegistrations,
      recentActivity,
    };
  }

  async getTopScorers(limit: number = 10) {
    const scorers = await this.prisma.matchEvent.groupBy({
      by: ['teamPlayerId'],
      where: { type: 'GOAL' },
      _count: {
        id: true,
      },
      orderBy: {
        _count: {
          id: 'desc',
        },
      },
      take: limit,
    });

    const teamPlayerIds = scorers.map((s) => s.teamPlayerId).filter(Boolean) as string[];
    const teamPlayers = await this.prisma.teamPlayer.findMany({
      where: { id: { in: teamPlayerIds } },
      include: {
        player: true,
        team: true,
      },
    });

    return scorers.map((s) => {
      const tp = teamPlayers.find((u) => u.id === s.teamPlayerId);
      return {
        id: s.teamPlayerId,
        player: {
          name: tp?.playerName || tp?.player?.name || 'Unknown Player',
        },
        team: tp?.team,
        goals: s._count.id,
      };
    });
  }
}
