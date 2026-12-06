import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../common/email/email.service';
import { Team, User } from '@prisma/client';
import { RegistrationStatus } from '@squadup/types';;
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddPlayerDto } from './dto/add-player.dto';

@Injectable()
export class TeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async create(dto: CreateTeamDto, user: User): Promise<Team> {
    let communityCity = 'Lahore';
    if (dto.communityId) {
      const community = await this.prisma.community.findUnique({
        where: { id: dto.communityId },
      });
      if (community) {
        communityCity = community.city;
      }
    }

    const team = await this.prisma.team.create({
      data: {
        name: dto.name,
        logo: dto.logo,
        jersey: dto.jersey,
        captainId: user.id,
        communityId: dto.communityId || null,
        city: dto.city || communityCity,
        playerCount: 1 + (dto.players?.length || 0),
      },
    });

    const captainPosition = dto.captainPosition || user.position || 'UNIVERSAL';
    const captainJersey = dto.captainJerseyNumber !== undefined ? dto.captainJerseyNumber : (user.jerseyNumber || 10);

    // Add captain as player
    await this.prisma.teamPlayer.create({
      data: {
        teamId: team.id,
        playerId: user.id,
        playerName: user.name,
        playerEmail: user.email ? user.email.toLowerCase() : null,
        jerseyNumber: captainJersey,
        position: captainPosition,
        isActive: true,
      },
    });

    // Update captain's position in profile if not already set
    if (!user.position && dto.captainPosition) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { position: dto.captainPosition },
      }).catch(() => {});
    }

    // Add players and send email invitations
    if (dto.players && dto.players.length > 0) {
      for (const p of dto.players) {
        if (!p.name && !p.email) continue;
        const playerName = p.name || (p.email ? p.email.split('@')[0] : 'Squad Player');
        const normalizedEmail = p.email ? p.email.trim().toLowerCase() : null;

        let existingUser = null;
        if (normalizedEmail) {
          existingUser = await this.prisma.user.findUnique({
            where: { email: normalizedEmail },
          });
        }

        await this.prisma.teamPlayer.create({
          data: {
            teamId: team.id,
            playerId: existingUser ? existingUser.id : null,
            playerName: existingUser ? (existingUser.name || playerName) : playerName,
            playerEmail: normalizedEmail,
            jerseyNumber: p.jerseyNumber,
            position: p.position || 'UNIVERSAL',
            isActive: true,
          },
        });

        // Dispatch invitation email if email is provided
        if (normalizedEmail) {
          this.emailService.sendTeamInvitationEmail({
            to: normalizedEmail,
            playerName: playerName,
            captainName: user.name || 'Team Captain',
            teamName: team.name,
            position: p.position,
            city: team.city || communityCity || 'Lahore',
          }).catch((err) => {
            console.warn(`Could not dispatch team invite to ${normalizedEmail}:`, err.message);
          });
        }
      }
    }

    return team;
  }

  async findAll(
    page = 1,
    limit = 20,
    communityId?: string,
    search?: string,
  ) {
    const where: any = {};
    if (communityId) where.communityId = communityId;
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    const [teams, total] = await Promise.all([
      this.prisma.team.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          captain: {
            select: { id: true, name: true, photo: true },
          },
          community: {
            select: { id: true, name: true },
          },
          _count: { select: { players: true } },
        },
      }),
      this.prisma.team.count({ where }),
    ]);

    return {
      data: teams,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Team> {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        captain: {
          select: { id: true, name: true, photo: true },
        },
        community: {
          select: { id: true, name: true, logo: true },
        },
        players: {
          include: {
            player: {
              select: {
                id: true,
                name: true,
                photo: true,
                position: true,
                jerseyNumber: true,
              },
            },
          },
          where: { isActive: true },
          orderBy: { joinedAt: 'asc' },
        },
        tournamentTeams: {
          include: {
            tournament: {
              select: {
                id: true,
                name: true,
                status: true,
                format: true,
              },
            },
          },
        },
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return team;
  }

  async update(id: string, dto: UpdateTeamDto, user: User): Promise<Team> {
    const team = await this.prisma.team.findUnique({
      where: { id },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (
      team.captainId !== user.id &&
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN'
    ) {
      throw new ForbiddenException('Only the team captain can update the team');
    }

    // Verification is an admin decision; a captain must not be able to self-verify.
    const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'ADMIN';
    if (dto.isVerified !== undefined && !isAdmin) {
      throw new ForbiddenException('Only administrators can verify a team');
    }

    return this.prisma.team.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.logo !== undefined && { logo: dto.logo }),
        ...(dto.jersey !== undefined && { jersey: dto.jersey }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.isVerified !== undefined && { isVerified: dto.isVerified }),
      },
    });
  }

  async remove(id: string, user: User): Promise<void> {
    const team = await this.prisma.team.findUnique({
      where: { id },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (team.captainId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only the team captain can delete the team');
    }

    // Check for active tournament registrations
    const activeRegistrations = await this.prisma.tournamentTeam.count({
      where: {
        teamId: id,
        status: { in: [RegistrationStatus.REGISTERED, RegistrationStatus.APPROVED] },
        tournament: {
          status: { in: ['REGISTRATION_OPEN', 'IN_PROGRESS'] },
        },
      },
    });

    if (activeRegistrations > 0) {
      throw new BadRequestException(
        'Cannot delete a team with active tournament registrations',
      );
    }

    await this.prisma.team.delete({ where: { id } });
  }

  async addPlayer(
    teamId: string,
    dto: AddPlayerDto,
    user: User,
  ) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: { community: true },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (
      team.captainId !== user.id &&
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN'
    ) {
      throw new ForbiddenException('Only the captain can add players');
    }

    const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;
    let existingUser = null;

    if (dto.playerId) {
      existingUser = await this.prisma.user.findUnique({
        where: { id: dto.playerId },
      });
      if (!existingUser && !normalizedEmail) {
        throw new NotFoundException('Player not found');
      }
    } else if (normalizedEmail) {
      existingUser = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
    } else {
      throw new BadRequestException('Either playerId or email must be provided');
    }

    // Check existing membership
    const existing = await this.prisma.teamPlayer.findFirst({
      where: {
        teamId,
        OR: [
          ...(existingUser ? [{ playerId: existingUser.id }] : []),
          ...(normalizedEmail ? [{ playerEmail: normalizedEmail }] : []),
        ],
      },
    });

    if (existing) {
      if (existing.isActive) {
        throw new BadRequestException('Player is already on this team');
      }
      // Re-activate
      const reactivated = await this.prisma.teamPlayer.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          jerseyNumber: dto.jerseyNumber !== undefined ? dto.jerseyNumber : existing.jerseyNumber,
          position: dto.position || existing.position,
          playerId: existingUser ? existingUser.id : existing.playerId,
          playerName: existingUser ? (existingUser.name || existing.playerName) : existing.playerName,
          playerEmail: normalizedEmail || existing.playerEmail,
        },
        include: {
          player: {
            select: { id: true, name: true, photo: true, email: true },
          },
        },
      });

      await this.prisma.team.update({
        where: { id: teamId },
        data: { playerCount: { increment: 1 } },
      });

      if (normalizedEmail) {
        this.emailService.sendTeamInvitationEmail({
          to: normalizedEmail,
          playerName: reactivated.playerName || 'Player',
          captainName: user.name || 'Team Captain',
          teamName: team.name,
          position: dto.position,
          city: team.city || team.community?.city,
        }).catch((err) => {
          console.warn(`Could not dispatch team invite to ${normalizedEmail}:`, err.message);
        });
      }

      return reactivated;
    }

    const playerName = existingUser ? (existingUser.name || dto.name) : (dto.name || (normalizedEmail ? normalizedEmail.split('@')[0] : 'Squad Player'));

    const teamPlayer = await this.prisma.teamPlayer.create({
      data: {
        teamId,
        playerId: existingUser ? existingUser.id : null,
        playerName,
        playerEmail: normalizedEmail,
        jerseyNumber: dto.jerseyNumber,
        position: dto.position || 'UNIVERSAL',
        isActive: true,
      },
      include: {
        player: {
          select: { id: true, name: true, photo: true, email: true },
        },
      },
    });

    await this.prisma.team.update({
      where: { id: teamId },
      data: { playerCount: { increment: 1 } },
    });

    if (normalizedEmail) {
      this.emailService.sendTeamInvitationEmail({
        to: normalizedEmail,
        playerName: playerName || 'Squad Player',
        captainName: user.name || 'Team Captain',
        teamName: team.name,
        position: dto.position,
        city: team.city || team.community?.city,
      }).catch((err) => {
        console.warn(`Could not dispatch team invite to ${normalizedEmail}:`, err.message);
      });
    }

    return teamPlayer;
  }

  async removePlayer(
    teamId: string,
    playerId: string,
    user: User,
  ): Promise<void> {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (
      team.captainId !== user.id &&
      playerId !== user.id &&
      user.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException(
        'Only the captain or the player can remove a player',
      );
    }

    if (playerId === team.captainId) {
      throw new BadRequestException(
        'Cannot remove the captain. Transfer captaincy first.',
      );
    }

    await this.prisma.teamPlayer.updateMany({
      where: { teamId, playerId },
      data: { isActive: false },
    });

    await this.prisma.team.update({
      where: { id: teamId },
      data: { playerCount: { decrement: 1 } },
    });
  }

  async transferCaptain(
    teamId: string,
    newCaptainId: string,
    user: User,
  ): Promise<Team> {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (team.captainId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only the current captain can transfer captaincy');
    }

    // Verify new captain is on the team
    const membership = await this.prisma.teamPlayer.findFirst({
      where: {
        teamId, playerId: newCaptainId,
      },
    });

    if (!membership || !membership.isActive) {
      throw new BadRequestException(
        'New captain must be an active member of the team',
      );
    }

    return this.prisma.team.update({
      where: { id: teamId },
      data: { captainId: newCaptainId },
      include: {
        captain: {
          select: { id: true, name: true, photo: true },
        },
      },
    });
  }

  async approveRegistration(
    tournamentTeamId: string,
    user: User,
  ) {
    const tournamentTeam = await this.prisma.tournamentTeam.findUnique({
      where: { id: tournamentTeamId },
      include: { tournament: { include: { community: true } } },
    });

    if (!tournamentTeam) {
      throw new NotFoundException('Registration not found');
    }

    if (
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN' &&
      (!tournamentTeam.tournament.community || tournamentTeam.tournament.community.createdById !== user.id)
    ) {
      throw new ForbiddenException(
        'Only administrators can approve registrations',
      );
    }

    return this.prisma.tournamentTeam.update({
      where: { id: tournamentTeamId },
      data: { status: RegistrationStatus.APPROVED },
    });
  }

  async rejectRegistration(
    tournamentTeamId: string,
    user: User,
  ) {
    const tournamentTeam = await this.prisma.tournamentTeam.findUnique({
      where: { id: tournamentTeamId },
      include: { tournament: { include: { community: true } } },
    });

    if (!tournamentTeam) {
      throw new NotFoundException('Registration not found');
    }

    if (
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN' &&
      (!tournamentTeam.tournament.community || tournamentTeam.tournament.community.createdById !== user.id)
    ) {
      throw new ForbiddenException(
        'Only administrators can reject registrations',
      );
    }

    const updated = await this.prisma.tournamentTeam.update({
      where: { id: tournamentTeamId },
      data: { status: RegistrationStatus.REJECTED },
    });

    await this.prisma.tournament.update({
      where: { id: tournamentTeam.tournamentId },
      data: { registeredTeams: { decrement: 1 } },
    });

    return updated;
  }
}
