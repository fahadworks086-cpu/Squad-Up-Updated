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
      pendingRegistrationsCount,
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
        take: 200,
      }),
      this.prisma.tournamentTeam.count({ where: { status: 'PENDING' } }),
      this.prisma.payment.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          team: { select: { name: true } },
          tournament: { select: { name: true } },
        },
      }),
    ]);

    // One query for all the latest payments instead of one query per registration.
    const latestPayment = new Map<string, any>();
    if (pendingRegistrationsList.length > 0) {
      const related = await this.prisma.payment.findMany({
        where: {
          OR: pendingRegistrationsList.map((r) => ({ tournamentId: r.tournamentId, teamId: r.teamId })),
        },
        orderBy: { createdAt: 'desc' },
      });
      for (const p of related) {
        const key = `${p.tournamentId}:${p.teamId}`;
        if (!latestPayment.has(key)) latestPayment.set(key, p); // newest first, keep the first
      }
    }

    const enrichedPendingRegistrations = pendingRegistrationsList.map((item) => {
        const payment = latestPayment.get(`${item.tournamentId}:${item.teamId}`);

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
      });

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
      pendingRegistrationsCount,
      pendingRegistrations: enrichedPendingRegistrations,
      recentActivity,
    };
  }

  async getTopScorers(limit: number = 10) {
    const scorers = await this.prisma.matchEvent.groupBy({
      by: ['teamPlayerId'],
      // Goals without a roster player (for example older records) cannot be ranked.
      where: { type: 'GOAL', teamPlayerId: { not: null } },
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
      select: {
        id: true,
        playerName: true,
        player: { select: { name: true } },
        team: { select: { id: true, name: true, logo: true } },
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
