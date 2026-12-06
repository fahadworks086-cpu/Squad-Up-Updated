import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TournamentFormat, MatchStatus } from '@squadup/types';
import { GenerateFixturesDto } from './dto/generate-fixtures.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

type NewMatch = {
  tournamentId: string;
  homeTeamId: string;
  awayTeamId: string;
  round: number;
  stage: string;
  scheduledAt: Date;
  status: string;
};

@Injectable()
export class FixturesService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(dto: GenerateFixturesDto): Promise<any[]> {
    const { tournamentId } = dto;
    const startDate = dto.scheduledStart ? new Date(dto.scheduledStart) : new Date();

    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: { tournamentTeams: { where: { status: 'APPROVED' } } },
    });
    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    // Only teams an admin has confirmed play. Pending and rejected teams never get fixtures,
    // and a caller-supplied list can only narrow this set, never widen it.
    const approved = tournament.tournamentTeams.map((t) => t.teamId);
    let teams = approved;
    if (dto.teams) {
      const outsiders = dto.teams.filter((id) => !approved.includes(id));
      if (outsiders.length > 0) {
        throw new BadRequestException(
          `These teams are not confirmed for this tournament: ${outsiders.join(', ')}`,
        );
      }
      teams = dto.teams;
    }
    if (teams.length < 2) {
      throw new BadRequestException('At least 2 confirmed teams are required to generate fixtures');
    }

    const format = dto.format ?? (tournament.format as TournamentFormat);
    const generated = this.buildFixtures(format, tournamentId, teams, startDate);

    // Regenerating replaces the schedule, which is only safe while nothing has been played.
    // Once a match has started, its events, ratings and standings depend on it.
    const startedOrFinished = await this.prisma.match.count({
      where: { tournamentId, NOT: { status: MatchStatus.SCHEDULED } },
    });
    if (startedOrFinished > 0) {
      throw new ConflictException(
        `Cannot regenerate fixtures: ${startedOrFinished} match(es) have already started or finished`,
      );
    }

    // Delete and recreate in one transaction so a failure cannot leave a half-built schedule.
    return this.prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({
        where: { tournamentId, status: MatchStatus.SCHEDULED },
      });
      const saved: any[] = [];
      for (const match of generated) {
        saved.push(await tx.match.create({ data: match }));
      }
      return saved;
    });
  }

  private buildFixtures(
    format: TournamentFormat,
    tournamentId: string,
    teams: string[],
    startDate: Date,
  ): NewMatch[] {
    const matches: NewMatch[] = [];

    if (format === TournamentFormat.LEAGUE || format === TournamentFormat.ROUND_ROBIN) {
      // Round Robin algorithm (Berger tables / circle method)
      const list: string[] = [...teams];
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
            matches.push({
              tournamentId,
              homeTeamId: home,
              awayTeamId: away,
              round,
              stage: 'ROUND_ROBIN',
              scheduledAt: new Date(startDate.getTime() + (round - 1) * DAY_MS),
              status: MatchStatus.SCHEDULED,
            });
          }
        }
        // Rotate teams (keep first team fixed)
        list.splice(1, 0, list.pop()!);
      }
      return matches;
    }

    // Pairing formats build only the first round for now. With an odd number of teams the
    // last team would silently get no match, so refuse until byes are modelled properly.
    if (teams.length % 2 !== 0) {
      throw new BadRequestException(
        `${format} fixtures need an even number of confirmed teams (found ${teams.length})`,
      );
    }

    const isKnockout = format === TournamentFormat.KNOCKOUT;
    const stage = isKnockout
      ? 'ROUND_OF_' + Math.pow(2, Math.ceil(Math.log2(teams.length)))
      : 'QUALIFYING'; // stub for the other formats (Phase 1)
    for (let i = 0; i < teams.length; i += 2) {
      matches.push({
        tournamentId,
        homeTeamId: teams[i],
        awayTeamId: teams[i + 1],
        round: 1,
        stage,
        scheduledAt: new Date(startDate),
        status: MatchStatus.SCHEDULED,
      });
    }
    return matches;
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
