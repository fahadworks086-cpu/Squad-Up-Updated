import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Community, User } from '@prisma/client';
import { CommunityRole } from '@squadup/types';;
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';

@Injectable()
export class CommunitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCommunityDto, user: User): Promise<Community> {
    const community = await this.prisma.community.create({
      data: {
        name: dto.name,
        logo: dto.logo,
        banner: dto.banner,
        description: dto.description,
        city: dto.city,
        country: dto.country,
        createdById: user.id,
        memberCount: 1,
      },
    });

    // Add creator as OWNER member
    await this.prisma.communityMember.create({
      data: {
        userId: user.id,
        communityId: community.id,
        role: CommunityRole.OWNER,
      },
    });

    // Automatically create a dedicated Club Group Chat
    try {
      await this.prisma.conversation.create({
        data: {
          type: 'CLUB_GROUP',
          title: `${community.name} Club Chat`,
          avatar: community.logo || null,
          communityId: community.id,
          lastMessageText: `🎉 Welcome to ${community.name} Club Group Chat!`,
          participants: {
            create: [
              {
                userId: user.id,
                unreadCount: 0,
              },
            ],
          },
          messages: {
            create: [
              {
                senderId: user.id,
                content: `🎉 Welcome to ${community.name} official club group chat! Coordinate futsal matches, discuss squad lineups, and connect with fellow club members here.`,
                type: 'TEXT',
              },
            ],
          },
        },
      });
    } catch (err) {
      console.error('Failed to create club group chat:', err);
    }

    return community;
  }

  async findAll(page = 1, limit = 20, city?: string, country?: string) {
    const where: any = { isActive: true };
    if (city) where.city = { contains: city, mode: 'insensitive' };
    if (country) where.country = { contains: country, mode: 'insensitive' };

    const [communities, total] = await Promise.all([
      this.prisma.community.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          createdBy: {
            select: { id: true, name: true, photo: true },
          },
          members: {
            select: {
              userId: true,
              role: true,
            },
          },
          _count: {
            select: { tournaments: true, teams: true, members: true },
          },
        },
      }),
      this.prisma.community.count({ where }),
    ]);

    return {
      data: communities,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Community> {
    const community = await this.prisma.community.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, name: true, photo: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, photo: true, role: true, position: true, city: true },
            },
          },
          take: 50,
        },
        _count: {
          select: { tournaments: true, teams: true, members: true },
        },
      },
    });

    if (!community) {
      throw new NotFoundException('Club not found');
    }

    return community;
  }

  async update(
    id: string,
    dto: UpdateCommunityDto,
    user: User,
  ): Promise<Community> {
    const community = await this.prisma.community.findUnique({
      where: { id },
    });

    if (!community) {
      throw new NotFoundException('Club not found');
    }

    // Check ownership or admin role
    if (
      community.createdById !== user.id &&
      user.role !== 'SUPER_ADMIN' &&
      user.role !== 'ADMIN'
    ) {
      const membership = await this.prisma.communityMember.findUnique({
        where: {
          userId_communityId: { userId: user.id, communityId: id },
        },
      });

      if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
        throw new ForbiddenException(
          'Only club admins can update this club',
        );
      }
    }

    return this.prisma.community.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.logo !== undefined && { logo: dto.logo }),
        ...(dto.banner !== undefined && { banner: dto.banner }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.country !== undefined && { country: dto.country }),
      },
    });
  }

  async remove(id: string, user: User): Promise<void> {
    const community = await this.prisma.community.findUnique({
      where: { id },
    });

    if (!community) {
      throw new NotFoundException('Club not found');
    }

    if (
      community.createdById !== user.id &&
      user.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException('Only the creator can delete this club');
    }

    await this.prisma.community.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async join(communityId: string, user: User) {
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
    });

    if (!community || !community.isActive) {
      throw new NotFoundException('Club not found');
    }

    const existing = await this.prisma.communityMember.findUnique({
      where: {
        userId_communityId: {
          userId: user.id,
          communityId,
        },
      },
    });

    let member = existing;
    if (!existing) {
      try {
        member = await this.prisma.communityMember.create({
          data: {
            userId: user.id,
            communityId,
            role: CommunityRole.MEMBER,
          },
        });
      } catch (err: any) {
        // Double tap / two devices: the unique index already admitted this user.
        if (err?.code !== 'P2002') throw err;
        member = await this.prisma.communityMember.findUnique({
          where: { userId_communityId: { userId: user.id, communityId } },
        });
      }
      await this.syncMemberCount(communityId);
    }

    // Automatically add user to the Club Group Chat
    let clubConvo = await this.prisma.conversation.findFirst({
      where: { communityId, type: 'CLUB_GROUP' },
    });

    if (!clubConvo) {
      clubConvo = await this.prisma.conversation.create({
        data: {
          type: 'CLUB_GROUP',
          title: `${community.name} Club Chat`,
          avatar: community.logo || null,
          communityId: community.id,
          lastMessageText: `🎉 Welcome to ${community.name} Club Group Chat!`,
        },
      });
    }

    // Add user as participant to conversation if not already added
    const existingParticipant = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId: clubConvo.id,
          userId: user.id,
        },
      },
    });

    if (!existingParticipant) {
      await this.prisma.conversationParticipant.create({
        data: {
          conversationId: clubConvo.id,
          userId: user.id,
          unreadCount: 0,
        },
      });

      // Post join message to club chat
      await this.prisma.directMessage.create({
        data: {
          conversationId: clubConvo.id,
          senderId: user.id,
          content: `⚽ ${user.name || 'A player'} registered and joined the club! Welcome!`,
          type: 'TEXT',
        },
      });

      await this.prisma.conversation.update({
        where: { id: clubConvo.id },
        data: {
          lastMessageAt: new Date(),
          lastMessageText: `${user.name || 'A player'} joined the club!`,
        },
      });
    }

    return {
      member,
      conversationId: clubConvo.id,
    };
  }

  async leave(communityId: string, user: User): Promise<void> {
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
    });

    if (!community) {
      throw new NotFoundException('Club not found');
    }

    if (community.createdById === user.id) {
      throw new ForbiddenException(
        'Club creator cannot leave their own club. Delete club or transfer ownership.',
      );
    }

    await this.prisma.communityMember.deleteMany({
      where: { userId: user.id, communityId },
    });

    await this.syncMemberCount(communityId);

    // Remove user from Club Group Chat
    const clubConvo = await this.prisma.conversation.findFirst({
      where: { communityId, type: 'CLUB_GROUP' },
    });

    if (clubConvo) {
      await this.prisma.conversationParticipant.deleteMany({
        where: {
          conversationId: clubConvo.id,
          userId: user.id,
        },
      });
    }
  }

  async getClubChat(communityId: string, user: User) {
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
    });

    if (!community || !community.isActive) {
      throw new NotFoundException('Club not found');
    }

    let clubConvo = await this.prisma.conversation.findFirst({
      where: { communityId, type: 'CLUB_GROUP' },
    });

    if (!clubConvo) {
      clubConvo = await this.prisma.conversation.create({
        data: {
          type: 'CLUB_GROUP',
          title: `${community.name} Club Chat`,
          avatar: community.logo || null,
          communityId: community.id,
          lastMessageText: `🎉 Welcome to ${community.name} Club Group Chat!`,
        },
      });
    }

    // If user is a member of the club, ensure they are in participants
    const membership = await this.prisma.communityMember.findUnique({
      where: {
        userId_communityId: { userId: user.id, communityId },
      },
    });

    if (membership) {
      const existingParticipant = await this.prisma.conversationParticipant.findUnique({
        where: {
          conversationId_userId: {
            conversationId: clubConvo.id,
            userId: user.id,
          },
        },
      });

      if (!existingParticipant) {
        await this.prisma.conversationParticipant.create({
          data: {
            conversationId: clubConvo.id,
            userId: user.id,
            unreadCount: 0,
          },
        });
      }
    }

    return {
      conversationId: clubConvo.id,
      title: clubConvo.title || `${community.name} Club Chat`,
      club: {
        id: community.id,
        name: community.name,
        logo: community.logo,
        city: community.city,
        memberCount: community.memberCount,
      },
    };
  }

  async getMembers(communityId: string, page = 1, limit = 50) {
    const [members, total] = await Promise.all([
      this.prisma.communityMember.findMany({
        where: { communityId },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              photo: true,
              role: true,
              position: true,
              city: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.communityMember.count({ where: { communityId } }),
    ]);

    return {
      data: members,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // memberCount is derived: recompute it so leaving twice (or as a non-member) cannot skew it.
  private async syncMemberCount(communityId: string): Promise<void> {
    const memberCount = await this.prisma.communityMember.count({ where: { communityId } });
    await this.prisma.community.update({ where: { id: communityId }, data: { memberCount } });
  }
}
