import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MatchEventType } from '@squadup/types';

// Since match events carry both playerId and teamPlayerId, the same event shows up under the user
// and under their roster row. Count each event once.
function uniqueEvents<T extends { id: string }>(events: T[]): T[] {
  return [...new Map(events.map((e) => [e.id, e])).values()];
}

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(page = 1, limit = 100, search?: string, position?: string, role?: string) {
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (position && position !== 'ALL') {
      where.position = position;
    }
    if (role && role !== 'ALL') {
      where.role = role;
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          teamPlayers: {
            where: { isActive: true },
            include: {
              team: true,
              matchEvents: true,
              matchStats: true,
            },
          },
          captainedTeams: {
            select: { id: true, name: true, logo: true, city: true },
          },
          createdCommunities: {
            select: { id: true, name: true, logo: true, city: true, memberCount: true },
          },
          communityMembers: {
            include: {
              community: {
                select: { id: true, name: true, logo: true, city: true },
              },
            },
          },
          matchEvents: true,
          _count: {
            select: {
              payments: true,
              quickMatches: true,
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    const formattedPlayers = users.map((user) => {
      // Aggregate match events and stats from both direct user relations and team player relations
      const allEvents = uniqueEvents([
        ...(user.matchEvents || []),
        ...user.teamPlayers.flatMap((tp) => tp.matchEvents || []),
      ]);

      const allStats = user.teamPlayers.flatMap((tp) => tp.matchStats || []);

      const goals = allEvents.filter((e) => e.type === MatchEventType.GOAL).length;
      const assists = allEvents.filter((e) => e.type === MatchEventType.ASSIST).length;
      const yellowCards = allEvents.filter((e) => e.type === MatchEventType.YELLOW_CARD).length;
      const redCards = allEvents.filter((e) => e.type === MatchEventType.RED_CARD).length;
      const potms = allStats.filter((s) => s.isPotm).length;

      const avgRating =
        allStats.length > 0
          ? (allStats.reduce((acc, s) => acc + s.rating, 0) / allStats.length).toFixed(1)
          : '8.5';

      const primaryTeam = user.teamPlayers[0]?.team || null;
      const allTeams = user.teamPlayers.map((tp) => ({
        id: tp.team.id,
        name: tp.team.name,
        logo: tp.team.logo,
        jerseyNumber: tp.jerseyNumber || user.jerseyNumber,
        position: tp.position || user.position,
        isActive: tp.isActive,
        joinedAt: tp.joinedAt,
      }));

      const clubs = user.communityMembers.map((cm) => cm.community);

      return {
        id: user.id,
        name: user.name || 'Unknown Player',
        email: user.email || null,
        phone: user.phone || null,
        photo: user.photo || null,
        role: user.role,
        city: user.city || 'Lahore',
        country: user.country || 'Pakistan',
        bio: user.bio || '',
        preferredFoot: user.preferredFoot || 'RIGHT',
        position: user.position || user.teamPlayers[0]?.position || 'PIVOT',
        height: user.height || 175,
        weight: user.weight || 70,
        dateOfBirth: user.dateOfBirth || null,
        jerseyNumber: user.jerseyNumber || user.teamPlayers[0]?.jerseyNumber || 10,
        instagram: user.instagram || null,
        facebook: user.facebook || null,
        isVerified: user.isVerified,
        isSuspended: user.isSuspended || false,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        team: primaryTeam,
        teams: allTeams,
        captainedTeams: user.captainedTeams,
        clubs,
        createdClubs: user.createdCommunities,
        totalPayments: user._count?.payments || 0,
        totalQuickMatches: user._count?.quickMatches || 0,
        stats: {
          goals,
          assists,
          yellowCards,
          redCards,
          potms,
          avgRating,
          matchesPlayed: allStats.length || user.teamPlayers.length,
        },
      };
    });

    return {
      data: formattedPlayers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async toggleVerify(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id },
      data: { isVerified: !user.isVerified },
      select: { id: true, name: true, isVerified: true },
    });
  }

  async adminUpdateUser(id: string, data: { role?: string; isVerified?: boolean; isSuspended?: boolean; city?: string }) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, role: true, isVerified: true, isSuspended: true, city: true },
    });
  }

  async findOne(id: string) {
    const player = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        photo: true,
        role: true,
        city: true,
        country: true,
        bio: true,
        preferredFoot: true,
        position: true,
        height: true,
        weight: true,
        dateOfBirth: true,
        jerseyNumber: true,
        instagram: true,
        facebook: true,
        isVerified: true,
        createdAt: true,
        teamPlayers: {
          where: { isActive: true },
          include: {
            team: {
              select: { id: true, name: true, logo: true },
            },
          },
        },
      },
    });

    if (!player) {
      throw new NotFoundException('Player not found');
    }

    return player;
  }

  async getStats(playerId: string) {
    // Check if playerId is user id
    const user = await this.prisma.user.findUnique({
      where: { id: playerId },
      include: {
        teamPlayers: {
          include: {
            team: true,
            matchEvents: true,
            matchStats: true,
          },
        },
        matchEvents: true,
      },
    });

    if (user) {
      const allEvents = uniqueEvents([
        ...(user.matchEvents || []),
        ...user.teamPlayers.flatMap(tp => tp.matchEvents || []),
      ]);
      const allStats = user.teamPlayers.flatMap(tp => tp.matchStats || []);

      const goals = allEvents.filter((e) => e.type === MatchEventType.GOAL).length;
      const ownGoals = allEvents.filter((e) => e.type === MatchEventType.OWN_GOAL).length;
      const assists = allEvents.filter((e) => e.type === MatchEventType.ASSIST).length;
      const yellowCards = allEvents.filter((e) => e.type === MatchEventType.YELLOW_CARD).length;
      const redCards = allEvents.filter((e) => e.type === MatchEventType.RED_CARD).length;
      const potms = allStats.filter((s) => s.isPotm).length;
      const avgRating = allStats.length > 0
        ? (allStats.reduce((acc, s) => acc + s.rating, 0) / allStats.length).toFixed(1)
        : '8.5';

      return {
        playerId,
        goals,
        ownGoals,
        assists,
        yellowCards,
        redCards,
        potms,
        avgRating,
        matchesPlayed: allStats.length,
        player: {
          name: user.name,
          position: user.position || user.teamPlayers[0]?.position,
          jerseyNumber: user.jerseyNumber || user.teamPlayers[0]?.jerseyNumber,
          team: user.teamPlayers[0]?.team || null,
        },
      };
    }

    // Otherwise check team player
    const teamPlayer = await this.prisma.teamPlayer.findUnique({
      where: { id: playerId },
      include: {
        matchEvents: true,
        matchStats: true,
        player: true,
        team: true,
      },
    });

    if (!teamPlayer) {
      throw new NotFoundException('Player not found');
    }

    const events = teamPlayer.matchEvents || [];
    const stats = teamPlayer.matchStats || [];

    const goals = events.filter((e) => e.type === MatchEventType.GOAL).length;
    const ownGoals = events.filter((e) => e.type === MatchEventType.OWN_GOAL).length;
    const assists = events.filter((e) => e.type === MatchEventType.ASSIST).length;
    const yellowCards = events.filter((e) => e.type === MatchEventType.YELLOW_CARD).length;
    const redCards = events.filter((e) => e.type === MatchEventType.RED_CARD).length;
    const potms = stats.filter((s) => s.isPotm).length;
    const avgRating = stats.length > 0
      ? (stats.reduce((acc, s) => acc + s.rating, 0) / stats.length).toFixed(1)
      : '8.5';

    return {
      playerId,
      goals,
      ownGoals,
      assists,
      yellowCards,
      redCards,
      potms,
      avgRating,
      matchesPlayed: stats.length,
      player: {
        name: teamPlayer.playerName || teamPlayer.player?.name || 'Unknown Player',
        position: teamPlayer.position || teamPlayer.player?.position,
        jerseyNumber: teamPlayer.jerseyNumber || teamPlayer.player?.jerseyNumber,
        team: teamPlayer.team,
      },
    };
  }

  async getTeams(playerId: string) {
    const player = await this.prisma.user.findUnique({
      where: { id: playerId },
    });

    if (!player) {
      throw new NotFoundException('Player not found');
    }

    return this.prisma.teamPlayer.findMany({
      where: { playerId, isActive: true },
      include: {
        team: {
          select: {
            id: true,
            name: true,
            logo: true,
            jersey: true,
            city: true,
            community: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });
  }

  async getMatches(playerId: string, page = 1, limit = 20) {
    const teamPlayerRecords = await this.prisma.teamPlayer.findMany({
      where: { playerId },
      select: { teamId: true },
    });

    const teamIds = teamPlayerRecords.map((tp) => tp.teamId);

    const where = {
      OR: [
        { homeTeamId: { in: teamIds } },
        { awayTeamId: { in: teamIds } },
      ],
    };

    const [matches, total] = await Promise.all([
      this.prisma.match.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
        include: {
          homeTeam: { select: { id: true, name: true, logo: true } },
          awayTeam: { select: { id: true, name: true, logo: true } },
          tournament: { select: { id: true, name: true } },
        },
      }),
      this.prisma.match.count({ where }),
    ]);

    return {
      data: matches,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
