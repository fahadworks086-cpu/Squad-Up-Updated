import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TournamentFormat, MatchStatus } from '@squadup/types';

@Injectable()
export class FixturesService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(config: any): Promise<any[]> {
    let { tournamentId, format, teams, groups, scheduledStart } = config;
    const startDate = scheduledStart ? new Date(scheduledStart) : new Date();

    if (!teams || teams.length < 2) {
      // Auto-fetch tournament info and registered teams
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        include: { tournamentTeams: true }
      });
      
      if (!tournament) {
        throw new BadRequestException('Tournament not found');
      }

      format = format || tournament.format;
      teams = tournament.tournamentTeams.map(t => t.teamId);

      if (!teams || teams.length < 2) {
        throw new BadRequestException('At least 2 teams must be registered to generate fixtures');
      }
    }

    // Clear existing matches for this tournament
    await this.prisma.match.deleteMany({
      where: { tournamentId },
    });

    const generatedMatches: any[] = [];

    if (format === TournamentFormat.LEAGUE || format === TournamentFormat.ROUND_ROBIN) {
      // Round Robin algorithm (Berger tables / circle method)
      const list = [...teams];
      if (list.length % 2 !== 0) {
        list.push('BYE');
      }

      const numTeams = list.length;
      const rounds = numTeams - 1;
      const matchesPerRound = numTeams / 2;

      for (let round = 1; round <= rounds; round++) {
        for (let matchIdx = 0; matchIdx < matchesPerRound; matchIdx++) {
          const home = list[matchIdx];
          const away = list[numTeams - 1 - matchIdx];

          if (home !== 'BYE' && away !== 'BYE') {
            const scheduledAt = new Date(startDate.getTime() + (round - 1) * 24 * 60 * 60 * 1000);
            generatedMatches.push({
              tournamentId,
              homeTeamId: home,
              awayTeamId: away,
              round,
              stage: 'ROUND_ROBIN',
              scheduledAt,
              status: MatchStatus.SCHEDULED,
            });
          }
        }
        // Rotate teams (keep first team fixed)
        list.splice(1, 0, list.pop()!);
      }
    } else if (format === TournamentFormat.KNOCKOUT) {
      // Knockout bracket setup (Single Elimination)
      // For Phase 1, generate round 1 matches for pairs
      const numTeams = teams.length;
      let round = 1;
      
      for (let i = 0; i < numTeams; i += 2) {
        if (i + 1 < numTeams) {
          generatedMatches.push({
            tournamentId,
            homeTeamId: teams[i],
            awayTeamId: teams[i + 1],
            round,
            stage: 'ROUND_OF_' + Math.pow(2, Math.ceil(Math.log2(numTeams))),
            scheduledAt: new Date(startDate),
            status: MatchStatus.SCHEDULED,
          });
        }
      }
    } else {
      // Stub logic for fallback formats (Phase 1)
      for (let i = 0; i < teams.length; i += 2) {
        if (i + 1 < teams.length) {
          generatedMatches.push({
            tournamentId,
            homeTeamId: teams[i],
            awayTeamId: teams[i + 1],
            round: 1,
            stage: 'QUALIFYING',
            scheduledAt: new Date(startDate),
            status: MatchStatus.SCHEDULED,
          });
        }
      }
    }

    // Save matches in DB
    const savedMatches: any[] = [];
    for (const match of generatedMatches) {
      const saved = await this.prisma.match.create({
        data: match,
      });
      savedMatches.push(saved);
    }

    return savedMatches;
  }

  async getFixtures(tournamentId: string): Promise<any[]> {
    return this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        homeTeam: true,
        awayTeam: true,
      },
      orderBy: [{ round: 'asc' }, { scheduledAt: 'asc' }],
    });
  }
}
