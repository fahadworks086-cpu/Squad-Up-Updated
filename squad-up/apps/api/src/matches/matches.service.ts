import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MatchesGateway } from './matches.gateway';
import { MatchStatus, MatchEventType } from '@squadup/types';

// Never `include: { player: true }`: that returns the whole User row, password hash included.
const PUBLIC_USER = {
  id: true,
  name: true,
  photo: true,
  position: true,
  jerseyNumber: true,
} as const;

// TeamPlayer without playerEmail (invited players are often not users yet).
const PUBLIC_TEAM_PLAYER = {
  id: true,
  teamId: true,
  playerId: true,
  playerName: true,
  jerseyNumber: true,
  position: true,
  isActive: true,
  player: { select: PUBLIC_USER },
} as const;

@Injectable()
export class MatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: MatchesGateway,
  ) {}

  async findAll(tournamentId?: string): Promise<any[]> {
    return this.prisma.match.findMany({
      where: tournamentId ? { tournamentId } : {},
      include: {
        homeTeam: true,
        awayTeam: true,
        events: {
          include: {
            player: { select: PUBLIC_USER },
          },
        },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async findOne(id: string): Promise<any> {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        homeTeam: { include: { players: { select: PUBLIC_TEAM_PLAYER } } },
        awayTeam: { include: { players: { select: PUBLIC_TEAM_PLAYER } } },
        events: {
          include: {
            player: { select: PUBLIC_USER },
          },
          orderBy: { minute: 'asc' },
        },
      },
    });
    if (!match) {
      throw new NotFoundException(`Match with ID ${id} not found`);
    }
    return match;
  }

  async updateStatus(id: string, status: MatchStatus, potmTeamPlayerId?: string): Promise<any> {
    const match = await this.findOne(id);
    const updateData: any = { status };

    if (status === MatchStatus.LIVE && !match.startedAt) {
      updateData.startedAt = new Date();
    } else if (status === MatchStatus.COMPLETED && !match.endedAt) {
      updateData.endedAt = new Date();
    }

    const updated = await this.prisma.match.update({
      where: { id },
      data: updateData,
    });

    if (status === MatchStatus.COMPLETED) {
      // Calculate Stats
      const allPlayers = [
        ...(match.homeTeam?.players || []),
        ...(match.awayTeam?.players || [])
      ];

      for (const p of allPlayers) {
        const tpId = p.id;
        const playerEvents = match.events.filter((e: any) => e.teamPlayerId === tpId);

        let goals = 0;
        let assists = 0;
        let yellow = 0;
        let red = 0;

        for (const ev of playerEvents) {
          if (ev.type === MatchEventType.GOAL) goals++;
          if (ev.type === MatchEventType.ASSIST) assists++;
          if (ev.type === MatchEventType.YELLOW_CARD) yellow++;
          if (ev.type === MatchEventType.RED_CARD) red++;
        }

        const isPotm = potmTeamPlayerId === tpId;
        
        // Base rating 6.0
        let rating = 6.0 + (goals * 1.5) + (assists * 1.0) - (yellow * 1.0) - (red * 3.0) + (isPotm ? 1.5 : 0);
        rating = Math.max(2.0, Math.min(10.0, rating));

        await this.prisma.teamPlayerMatchStat.upsert({
          where: {
            matchId_teamPlayerId: {
              matchId: id,
              teamPlayerId: tpId,
            }
          },
          update: { rating, isPotm },
          create: {
            matchId: id,
            teamPlayerId: tpId,
            rating,
            isPotm
          }
        });
      }
    }

    this.gateway.sendScoreUpdate(id, {
      homeScore: updated.homeScore,
      awayScore: updated.awayScore,
      status: updated.status,
    });

    if (status === MatchStatus.COMPLETED || match.status === MatchStatus.COMPLETED) {
      await this.recalculateStandings(match.tournamentId);
    }

    return updated;
  }

  async recalculateStandings(tournamentId: string) {
    const tTeams = await this.prisma.tournamentTeam.findMany({ where: { tournamentId } });
    const completedMatches = await this.prisma.match.findMany({
      where: { tournamentId, status: MatchStatus.COMPLETED }
    });

    for (const tt of tTeams) {
      let played = 0, won = 0, drawn = 0, lost = 0, goalsFor = 0, goalsAgainst = 0;

      for (const m of completedMatches) {
        if (m.homeTeamId === tt.teamId) {
          played++;
          goalsFor += m.homeScore;
          goalsAgainst += m.awayScore;
          if (m.homeScore > m.awayScore) won++;
          else if (m.homeScore === m.awayScore) drawn++;
          else lost++;
        } else if (m.awayTeamId === tt.teamId) {
          played++;
          goalsFor += m.awayScore;
          goalsAgainst += m.homeScore;
          if (m.awayScore > m.homeScore) won++;
          else if (m.awayScore === m.homeScore) drawn++;
          else lost++;
        }
      }

      // Win = 2 points, Draw = 1 point, Loss = 0 points
      const points = (won * 2) + (drawn * 1);
      const goalDifference = goalsFor - goalsAgainst;

      await this.prisma.tournamentTeam.update({
        where: { id: tt.id },
        data: { played, won, drawn, lost, goalsFor, goalsAgainst, goalDifference, points }
      });
    }
  }

  async addEvent(id: string, data: any): Promise<any> {
    const match = await this.findOne(id);
    if (match.status !== MatchStatus.LIVE && match.status !== MatchStatus.EXTRA_TIME) {
      throw new BadRequestException('Events can only be added to a Live match');
    }

    if (data.teamId !== match.homeTeamId && data.teamId !== match.awayTeamId) {
      throw new BadRequestException('The specified team is not playing in this match');
    }

    if (data.teamPlayerId) {
      const teamPlayers = data.teamId === match.homeTeamId ? match.homeTeam.players : match.awayTeam.players;
      const playerExists = teamPlayers.some((tp: any) => tp.id === data.teamPlayerId);
      if (!playerExists) {
        throw new BadRequestException('The specified player does not belong to the given team');
      }
    }

    const event = await this.prisma.matchEvent.create({
      data: {
        matchId: id,
        playerId: data.playerId || null,
        teamPlayerId: data.teamPlayerId || null,
        teamId: data.teamId,
        type: data.type,
        minute: data.minute,
        notes: data.notes,
      },
      include: {
        player: { select: PUBLIC_USER },
        teamPlayer: { select: PUBLIC_TEAM_PLAYER },
      },
    });

    // Automatically update scores on GOAL / OWN_GOAL event types
    if (data.type === MatchEventType.GOAL) {
      if (data.teamId === match.homeTeamId) {
        await this.prisma.match.update({
          where: { id },
          data: { homeScore: { increment: 1 } },
        });
      } else if (data.teamId === match.awayTeamId) {
        await this.prisma.match.update({
          where: { id },
          data: { awayScore: { increment: 1 } },
        });
      }
    } else if (data.type === MatchEventType.OWN_GOAL) {
      if (data.teamId === match.homeTeamId) {
        // Own goal by home team increments away team score
        await this.prisma.match.update({
          where: { id },
          data: { awayScore: { increment: 1 } },
        });
      } else if (data.teamId === match.awayTeamId) {
        await this.prisma.match.update({
          where: { id },
          data: { homeScore: { increment: 1 } },
        });
      }
    }

    const refreshedMatch = await this.findOne(id);

    this.gateway.sendScoreUpdate(id, {
      homeScore: refreshedMatch.homeScore,
      awayScore: refreshedMatch.awayScore,
      status: refreshedMatch.status,
    });

    this.gateway.sendMatchEvent(id, event);

    return event;
  }
}
