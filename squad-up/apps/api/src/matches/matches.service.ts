import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MatchesGateway } from './matches.gateway';
import { MatchStatus, MatchEventType } from '@squadup/types';
import { AddMatchEventDto } from './dto/add-match-event.dto';
import { clockPayload, nextClock } from './match-clock';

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

// What a referee may do. COMPLETED, WALKOVER and ABANDONED are final for referees;
// correcting a finished match is an admin action.
const ALLOWED_TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
  [MatchStatus.SCHEDULED]: [MatchStatus.LIVE, MatchStatus.WALKOVER, MatchStatus.ABANDONED],
  [MatchStatus.LIVE]: [
    MatchStatus.HALF_TIME,
    MatchStatus.EXTRA_TIME,
    MatchStatus.PENALTIES,
    MatchStatus.COMPLETED,
    MatchStatus.ABANDONED,
  ],
  [MatchStatus.HALF_TIME]: [MatchStatus.LIVE, MatchStatus.ABANDONED],
  [MatchStatus.EXTRA_TIME]: [
    MatchStatus.HALF_TIME,
    MatchStatus.PENALTIES,
    MatchStatus.COMPLETED,
    MatchStatus.ABANDONED,
  ],
  [MatchStatus.PENALTIES]: [MatchStatus.COMPLETED, MatchStatus.ABANDONED],
  [MatchStatus.COMPLETED]: [],
  [MatchStatus.WALKOVER]: [],
  [MatchStatus.ABANDONED]: [],
};

const isAdmin = (user: User) => user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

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

  /**
   * Admins may officiate anything. A referee must be active and, if the match already has a
   * referee, be that referee. Returns the referee id acting (null for admins).
   *
   * Matches without a referee stay open to any active referee, because nothing in the app
   * assigns referees yet. The first referee to kick off such a match claims it (see
   * updateStatus), so the open window closes at kickoff.
   */
  private async authorizeOfficial(
    match: { refereeId: string | null },
    user: User,
  ): Promise<string | null> {
    if (isAdmin(user)) return null;

    const referee = await this.prisma.referee.findUnique({ where: { userId: user.id } });
    if (!referee || referee.isSuspended) {
      throw new ForbiddenException('Only an active referee can officiate matches');
    }
    if (match.refereeId && match.refereeId !== referee.id) {
      throw new ForbiddenException('This match is assigned to another referee');
    }
    return referee.id;
  }

  async assignReferee(id: string, refereeId?: string | null): Promise<any> {
    const match = await this.prisma.match.findUnique({ where: { id } });
    if (!match) {
      throw new NotFoundException(`Match with ID ${id} not found`);
    }
    if (refereeId) {
      const referee = await this.prisma.referee.findUnique({ where: { id: refereeId } });
      if (!referee) {
        throw new NotFoundException('Referee not found');
      }
      if (referee.isSuspended) {
        throw new BadRequestException('This referee is suspended');
      }
    }
    return this.prisma.match.update({
      where: { id },
      data: { refereeId: refereeId ?? null },
    });
  }

  async updateStatus(
    id: string,
    status: MatchStatus,
    potmTeamPlayerId: string | undefined,
    user: User,
  ): Promise<any> {
    const match = await this.findOne(id);
    const actingRefereeId = await this.authorizeOfficial(match, user);

    if (match.status === status) {
      throw new BadRequestException(`Match is already ${status}`);
    }
    if (!isAdmin(user) && !ALLOWED_TRANSITIONS[match.status as MatchStatus]?.includes(status)) {
      throw new BadRequestException(`A match cannot go from ${match.status} to ${status}`);
    }

    const roster: any[] = [
      ...(match.homeTeam?.players || []),
      ...(match.awayTeam?.players || []),
    ];
    if (status === MatchStatus.COMPLETED && potmTeamPlayerId) {
      if (!roster.some((p) => p.id === potmTeamPlayerId)) {
        throw new BadRequestException('Player of the match must be on one of the two teams');
      }
    }

    const updateData: any = { status, ...nextClock(match as any, status) };
    if (status === MatchStatus.LIVE && !match.startedAt) {
      updateData.startedAt = new Date();
      // Kickoff claims an unassigned match for the referee who started it.
      if (actingRefereeId && !match.refereeId) updateData.refereeId = actingRefereeId;
    } else if (status === MatchStatus.COMPLETED && !match.endedAt) {
      updateData.endedAt = new Date();
    }

    // Status, ratings and standings change together or not at all.
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.match.update({ where: { id }, data: updateData });

      if (status === MatchStatus.COMPLETED) {
        for (const p of roster) {
          const playerEvents = match.events.filter((e: any) => e.teamPlayerId === p.id);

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

          const isPotm = potmTeamPlayerId === p.id;

          // Base rating 6.0
          let rating = 6.0 + goals * 1.5 + assists * 1.0 - yellow * 1.0 - red * 3.0 + (isPotm ? 1.5 : 0);
          rating = Math.max(2.0, Math.min(10.0, rating));

          await tx.teamPlayerMatchStat.upsert({
            where: { matchId_teamPlayerId: { matchId: id, teamPlayerId: p.id } },
            update: { rating, isPotm },
            create: { matchId: id, teamPlayerId: p.id, rating, isPotm },
          });
        }
      }

      if (status === MatchStatus.COMPLETED || match.status === MatchStatus.COMPLETED) {
        await this.recalculateStandings(match.tournamentId, tx);
      }
      return result;
    });

    // Broadcast only after the data is committed.
    this.gateway.sendScoreUpdate(id, {
      homeScore: updated.homeScore,
      awayScore: updated.awayScore,
      status: updated.status,
      clock: clockPayload(updated),
    });

    return updated;
  }

  async recalculateStandings(
    tournamentId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const tTeams = await db.tournamentTeam.findMany({ where: { tournamentId } });
    const completedMatches = await db.match.findMany({
      where: { tournamentId, status: MatchStatus.COMPLETED },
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
      const points = won * 2 + drawn * 1;
      const goalDifference = goalsFor - goalsAgainst;

      await db.tournamentTeam.update({
        where: { id: tt.id },
        data: { played, won, drawn, lost, goalsFor, goalsAgainst, goalDifference, points },
      });
    }
  }

  async addEvent(id: string, dto: AddMatchEventDto, user: User): Promise<any> {
    const match = await this.findOne(id);
    await this.authorizeOfficial(match, user);

    if (match.status !== MatchStatus.LIVE && match.status !== MatchStatus.EXTRA_TIME) {
      throw new BadRequestException('Events can only be added to a Live match');
    }

    if (dto.teamId !== match.homeTeamId && dto.teamId !== match.awayTeamId) {
      throw new BadRequestException('The specified team is not playing in this match');
    }

    let playerId: string | null = null;
    if (dto.teamPlayerId) {
      const teamPlayers: any[] =
        dto.teamId === match.homeTeamId ? match.homeTeam.players : match.awayTeam.players;
      const teamPlayer = teamPlayers.find((tp) => tp.id === dto.teamPlayerId);
      if (!teamPlayer) {
        throw new BadRequestException('The specified player does not belong to the given team');
      }
      playerId = teamPlayer.playerId ?? null;
    }

    // Own goals credit the other side.
    const scoringSide: 'home' | 'away' | null =
      dto.type === MatchEventType.GOAL
        ? dto.teamId === match.homeTeamId ? 'home' : 'away'
        : dto.type === MatchEventType.OWN_GOAL
          ? dto.teamId === match.homeTeamId ? 'away' : 'home'
          : null;

    // The event and the scoreboard move together, and the scoreboard we broadcast is the one
    // the database returned, not a second read that could interleave with another event.
    const { event, score } = await this.prisma.$transaction(async (tx) => {
      const created = await tx.matchEvent.create({
        data: {
          matchId: id,
          playerId,
          teamPlayerId: dto.teamPlayerId ?? null,
          teamId: dto.teamId,
          type: dto.type,
          minute: dto.minute,
          notes: dto.notes,
        },
        include: {
          player: { select: PUBLIC_USER },
          teamPlayer: { select: PUBLIC_TEAM_PLAYER },
        },
      });

      const scoreRow = scoringSide
        ? await tx.match.update({
            where: { id },
            data:
              scoringSide === 'home'
                ? { homeScore: { increment: 1 } }
                : { awayScore: { increment: 1 } },
          })
        : await tx.match.findUniqueOrThrow({ where: { id } });

      return { event: created, score: scoreRow };
    });

    this.gateway.sendScoreUpdate(id, {
      homeScore: score.homeScore,
      awayScore: score.awayScore,
      status: score.status,
      clock: clockPayload(score),
    });
    this.gateway.sendMatchEvent(id, event);

    return event;
  }
}
