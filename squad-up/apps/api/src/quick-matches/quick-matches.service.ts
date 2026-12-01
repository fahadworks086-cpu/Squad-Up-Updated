import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateQuickMatchDto } from './dto/create-quick-match.dto';
import { AddQuickMatchEventDto } from './dto/add-quick-match-event.dto';
import { UpdateQuickMatchDto } from './dto/update-quick-match.dto';
import { QuickMatchStatus, QuickMatchEventType } from '@squadup/types';

@Injectable()
export class QuickMatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateQuickMatchDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    const hasPlayers = dto.players && dto.players.length > 0;

    const match = await this.prisma.quickMatch.create({
      data: {
        userId,
        teamAName: dto.teamAName || 'My Squad',
        teamBName: dto.teamBName || 'Opponents',
        halfDuration: dto.halfDuration || 20,
        playersAside: dto.playersAside || 5,
        subsCount: dto.subsCount !== undefined ? dto.subsCount : 3,
        status: dto.status || QuickMatchStatus.IN_PROGRESS,
        currentHalf: dto.currentHalf || 1,
        notes: dto.notes || null,
        players: hasPlayers ? {
          create: dto.players!.map((p) => {
            const isUser = Boolean(p.isUser || (p.team === 'TEAM_A' && user && p.name.toLowerCase() === user.name.toLowerCase()));
            return {
              team: p.team,
              name: p.name,
              jerseyNumber: p.jerseyNumber,
              position: p.position,
              isStarter: p.isStarter !== undefined ? p.isStarter : true,
              isUser,
              userId: isUser ? userId : null,
            };
          }),
        } : undefined,
      },
      include: {
        players: true,
        events: true,
      },
    });

    return match;
  }

  async findAll(userId: string, page = 1, limit = 20, status?: string) {
    const where: any = { userId };
    if (status) {
      where.status = status;
    }

    const [matches, total] = await Promise.all([
      this.prisma.quickMatch.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          players: true,
          events: {
            orderBy: { minute: 'asc' },
          },
        },
      }),
      this.prisma.quickMatch.count({ where }),
    ]);

    return {
      data: matches,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(userId: string, id: string) {
    const match = await this.prisma.quickMatch.findUnique({
      where: { id },
      include: {
        players: true,
        events: {
          orderBy: { minute: 'asc' },
        },
      },
    });

    if (!match) {
      throw new NotFoundException(`Quick match with ID ${id} not found`);
    }

    if (match.userId !== userId) {
      throw new ForbiddenException('You do not have access to this quick match');
    }

    return match;
  }

  async update(userId: string, id: string, dto: UpdateQuickMatchDto) {
    await this.findOne(userId, id);

    const updateData: any = {};
    if (dto.teamAScore !== undefined) updateData.teamAScore = dto.teamAScore;
    if (dto.teamBScore !== undefined) updateData.teamBScore = dto.teamBScore;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.currentHalf !== undefined) updateData.currentHalf = dto.currentHalf;
    if (dto.potmName !== undefined) updateData.potmName = dto.potmName;
    if (dto.notes !== undefined) updateData.notes = dto.notes;

    const updated = await this.prisma.quickMatch.update({
      where: { id },
      data: updateData,
      include: {
        players: true,
        events: {
          orderBy: { minute: 'asc' },
        },
      },
    });

    return updated;
  }

  async addEvent(userId: string, matchId: string, dto: AddQuickMatchEventDto) {
    await this.findOne(userId, matchId);

    await this.prisma.quickMatchEvent.create({
      data: {
        quickMatchId: matchId,
        team: dto.team,
        type: dto.type,
        minute: dto.minute,
        playerName: dto.playerName || null,
        playerId: dto.playerId || null,
        assistPlayerName: dto.assistPlayerName || null,
        notes: dto.notes || null,
      },
    });

    // Automatically update match scores
    let incrementTeamA = 0;
    let incrementTeamB = 0;

    const isGoalType = 
      dto.type === QuickMatchEventType.GOAL || 
      dto.type === QuickMatchEventType.PENALTY_SCORED ||
      (dto.type === QuickMatchEventType.FREE_KICK && dto.notes?.toLowerCase().includes('scored'));

    if (isGoalType) {
      if (dto.team === 'TEAM_A') {
        incrementTeamA = 1;
      } else {
        incrementTeamB = 1;
      }
    } else if (dto.type === QuickMatchEventType.OWN_GOAL) {
      if (dto.team === 'TEAM_A') {
        incrementTeamB = 1; // Own goal by Team A gives 1 to Team B
      } else {
        incrementTeamA = 1;
      }
    }

    if (incrementTeamA > 0 || incrementTeamB > 0) {
      await this.prisma.quickMatch.update({
        where: { id: matchId },
        data: {
          teamAScore: { increment: incrementTeamA },
          teamBScore: { increment: incrementTeamB },
        },
      });
    }

    return this.findOne(userId, matchId);
  }

  async removeEvent(userId: string, matchId: string, eventId: string) {
    const match = await this.findOne(userId, matchId);

    const event = await this.prisma.quickMatchEvent.findUnique({
      where: { id: eventId },
    });

    if (!event || event.quickMatchId !== matchId) {
      throw new NotFoundException('Event not found for this match');
    }

    // Check if score decrement is needed
    let decrementTeamA = 0;
    let decrementTeamB = 0;

    const isGoalType = 
      event.type === QuickMatchEventType.GOAL || 
      event.type === QuickMatchEventType.PENALTY_SCORED ||
      (event.type === QuickMatchEventType.FREE_KICK && event.notes?.toLowerCase().includes('scored'));

    if (isGoalType) {
      if (event.team === 'TEAM_A') {
        decrementTeamA = 1;
      } else {
        decrementTeamB = 1;
      }
    } else if (event.type === QuickMatchEventType.OWN_GOAL) {
      if (event.team === 'TEAM_A') {
        decrementTeamB = 1;
      } else {
        decrementTeamA = 1;
      }
    }

    await this.prisma.quickMatchEvent.delete({
      where: { id: eventId },
    });

    if (decrementTeamA > 0 || decrementTeamB > 0) {
      await this.prisma.quickMatch.update({
        where: { id: matchId },
        data: {
          teamAScore: Math.max(0, match.teamAScore - decrementTeamA),
          teamBScore: Math.max(0, match.teamBScore - decrementTeamB),
        },
      });
    }

    return this.findOne(userId, matchId);
  }

  async delete(userId: string, id: string) {
    await this.findOne(userId, id);

    await this.prisma.quickMatch.delete({
      where: { id },
    });

    return { success: true, message: 'Quick match deleted successfully' };
  }

  async getStats(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    const userName = user?.name?.toLowerCase() || '';

    const matches = await this.prisma.quickMatch.findMany({
      where: { userId },
      include: {
        players: true,
        events: true,
      },
    });

    const totalMatches = matches.length;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goals = 0;
    let assists = 0;
    let freeKicks = 0;
    let penalties = 0;
    let yellowCards = 0;
    let redCards = 0;
    let potmAwards = 0;

    for (const match of matches) {
      // Find user player slot
      const userPlayer = match.players.find(
        (p) => p.isUser || p.userId === userId || (p.name && p.name.toLowerCase() === userName)
      );

      const userTeam = userPlayer?.team || 'TEAM_A';
      const userWon = userTeam === 'TEAM_A' ? match.teamAScore > match.teamBScore : match.teamBScore > match.teamAScore;
      const isDraw = match.teamAScore === match.teamBScore;
      const userLost = userTeam === 'TEAM_A' ? match.teamAScore < match.teamBScore : match.teamBScore < match.teamAScore;

      if (userWon) wins++;
      else if (isDraw) draws++;
      else if (userLost) losses++;

      if (match.potmName && (match.potmName.toLowerCase() === userName || match.potmName.toLowerCase().includes('you'))) {
        potmAwards++;
      }

      for (const ev of match.events) {
        const isUserEvent = 
          (userPlayer && ev.playerId === userPlayer.id) ||
          (ev.playerName && ev.playerName.toLowerCase() === userName) ||
          (ev.playerName && ev.playerName.toLowerCase().includes('you'));

        const isUserAssist = 
          (ev.assistPlayerName && ev.assistPlayerName.toLowerCase() === userName) ||
          (ev.assistPlayerName && ev.assistPlayerName.toLowerCase().includes('you'));

        if (isUserEvent) {
          if (ev.type === QuickMatchEventType.GOAL || ev.type === QuickMatchEventType.PENALTY_SCORED) {
            goals++;
          }
          if (ev.type === QuickMatchEventType.ASSIST) {
            assists++;
          }
          if (ev.type === QuickMatchEventType.FREE_KICK) {
            freeKicks++;
            if (ev.notes?.toLowerCase().includes('scored')) {
              goals++;
            }
          }
          if (ev.type === QuickMatchEventType.PENALTY_SCORED || ev.type === QuickMatchEventType.PENALTY_MISSED) {
            penalties++;
          }
          if (ev.type === QuickMatchEventType.YELLOW_CARD) {
            yellowCards++;
          }
          if (ev.type === QuickMatchEventType.RED_CARD) {
            redCards++;
          }
        }

        if (isUserAssist && ev.type === QuickMatchEventType.GOAL) {
          assists++;
        }
      }
    }

    const winPercentage = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

    return {
      totalMatches,
      wins,
      draws,
      losses,
      winPercentage,
      goals,
      assists,
      freeKicks,
      penalties,
      yellowCards,
      redCards,
      potmAwards,
    };
  }
}
