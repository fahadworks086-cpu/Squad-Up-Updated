import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get or create a 1-on-1 Direct Message conversation with a target user.
   */
  async getOrCreateDirectConversation(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new BadRequestException('You cannot create a conversation with yourself');
    }

    // Verify target user exists
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        name: true,
        photo: true,
        role: true,
        city: true,
        position: true,
        jerseyNumber: true,
        isVerified: true,
        teamPlayers: {
          where: { isActive: true },
          include: { team: true },
          take: 1,
        },
      },
    });

    if (!targetUser) {
      throw new NotFoundException('Player not found');
    }

    // Find if a conversation already exists containing both users
    const existingParticipation = await this.prisma.conversationParticipant.findMany({
      where: {
        userId: { in: [currentUserId, targetUserId] },
      },
      select: {
        conversationId: true,
        userId: true,
      },
    });

    // Group by conversationId to find a conversation with both participants
    const convoMap = new Map<string, Set<string>>();
    for (const p of existingParticipation) {
      if (!convoMap.has(p.conversationId)) {
        convoMap.set(p.conversationId, new Set());
      }
      convoMap.get(p.conversationId)?.add(p.userId);
    }

    let conversationId: string | null = null;
    for (const [cId, usersSet] of convoMap.entries()) {
      if (usersSet.has(currentUserId) && usersSet.has(targetUserId)) {
        // Also check that it's a 2-person direct conversation
        const totalCount = await this.prisma.conversationParticipant.count({
          where: { conversationId: cId },
        });
        if (totalCount === 2) {
          conversationId = cId;
          break;
        }
      }
    }

    if (conversationId) {
      const convo = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  photo: true,
                  role: true,
                  city: true,
                  position: true,
                  jerseyNumber: true,
                  isVerified: true,
                },
              },
            },
          },
        },
      });
      return { conversation: convo, isNew: false };
    }

    // Create new Conversation with 2 participants atomically
    const newConversation = await this.prisma.conversation.create({
      data: {
        lastMessageText: null,
        participants: {
          create: [
            { userId: currentUserId, unreadCount: 0 },
            { userId: targetUserId, unreadCount: 0 },
          ],
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                photo: true,
                role: true,
                city: true,
                position: true,
                jerseyNumber: true,
                isVerified: true,
              },
            },
          },
        },
      },
    });

    return { conversation: newConversation, isNew: true };
  }

  /**
   * Get list of all conversations for current user with unread counts and partner info.
   */
  async getUserConversations(currentUserId: string) {
    const participations = await this.prisma.conversationParticipant.findMany({
      where: { userId: currentUserId },
      include: {
        conversation: {
          include: {
            community: {
              select: {
                id: true,
                name: true,
                logo: true,
                city: true,
                memberCount: true,
              },
            },
            participants: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    photo: true,
                    role: true,
                    city: true,
                    position: true,
                    jerseyNumber: true,
                    isVerified: true,
                    teamPlayers: {
                      where: { isActive: true },
                      include: { team: true },
                      take: 1,
                    },
                  },
                },
              },
            },
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                content: true,
                type: true,
                senderId: true,
                createdAt: true,
              },
            },
          },
        },
      },
      orderBy: {
        conversation: {
          lastMessageAt: 'desc',
        },
      },
    });

    const summaries = participations.map((p) => {
      const convo = p.conversation;
      const isClubGroup = convo.type === 'CLUB_GROUP' || Boolean(convo.communityId);
      const otherParticipant = convo.participants.find(
        (part) => part.userId !== currentUserId
      )?.user;

      const lastMsg = convo.messages[0];

      return {
        id: convo.id,
        isGroup: isClubGroup,
        type: convo.type || 'DIRECT',
        title: isClubGroup ? convo.title || convo.community?.name || 'Club Group Chat' : null,
        avatar: isClubGroup ? convo.avatar || convo.community?.logo : null,
        communityId: convo.communityId,
        memberCount: isClubGroup ? (convo.community?.memberCount || convo.participants.length) : undefined,
        lastMessageAt: convo.lastMessageAt,
        lastMessageText: lastMsg ? lastMsg.content : convo.lastMessageText,
        lastMessageSenderId: lastMsg ? lastMsg.senderId : null,
        unreadCount: p.unreadCount,
        otherParticipant: isClubGroup
          ? {
              id: convo.communityId || convo.id,
              name: convo.title || convo.community?.name || 'Club Group Chat',
              photo: convo.avatar || convo.community?.logo || null,
              role: 'CLUB',
              city: convo.community?.city || 'Club Hub',
              position: `${convo.participants.length} Members`,
              teamName: 'Official Club Group',
              isVerified: true,
              isGroup: true,
            }
          : otherParticipant
          ? {
              id: otherParticipant.id,
              name: otherParticipant.name,
              photo: otherParticipant.photo,
              role: otherParticipant.role,
              city: otherParticipant.city,
              position: otherParticipant.position,
              jerseyNumber: otherParticipant.jerseyNumber,
              teamName: otherParticipant.teamPlayers?.[0]?.team?.name || 'Free Agent',
              isVerified: otherParticipant.isVerified,
              isGroup: false,
            }
          : {
              id: 'unknown',
              name: 'SquadUp Player',
              photo: null,
              role: 'PLAYER',
              teamName: 'SquadUp',
              isGroup: false,
            },
      };
    });

    return summaries;
  }

  /**
   * Get single conversation details and messages.
   */
  async getConversationMessages(
    currentUserId: string,
    conversationId: string,
    page = 1,
    limit = 50
  ) {
    // Validate participant
    const userParticipation = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: currentUserId,
        },
      },
    });

    if (!userParticipation) {
      throw new ForbiddenException('You do not have access to this conversation');
    }

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        community: {
          select: {
            id: true,
            name: true,
            logo: true,
            city: true,
            memberCount: true,
          },
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                photo: true,
                role: true,
                city: true,
                position: true,
                jerseyNumber: true,
                isVerified: true,
                teamPlayers: {
                  where: { isActive: true },
                  include: { team: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const skip = (page - 1) * limit;

    const [messages, totalMessages] = await Promise.all([
      this.prisma.directMessage.findMany({
        where: { conversationId },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              photo: true,
              role: true,
              position: true,
              isVerified: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.directMessage.count({
        where: { conversationId },
      }),
    ]);

    // Mark as read automatically when fetching
    if (userParticipation.unreadCount > 0) {
      await this.prisma.conversationParticipant.update({
        where: { id: userParticipation.id },
        data: {
          unreadCount: 0,
          lastReadAt: new Date(),
        },
      });

      await this.prisma.directMessage.updateMany({
        where: {
          conversationId,
          senderId: { not: currentUserId },
          isRead: false,
        },
        data: { isRead: true },
      });
    }

    const isClubGroup = conversation.type === 'CLUB_GROUP' || Boolean(conversation.communityId);
    const otherParticipant = conversation.participants.find(
      (p) => p.userId !== currentUserId
    )?.user;

    return {
      conversation: {
        id: conversation.id,
        type: conversation.type,
        title: conversation.title,
        avatar: conversation.avatar,
        communityId: conversation.communityId,
        isGroup: isClubGroup,
        participantsCount: conversation.participants.length,
        createdAt: conversation.createdAt,
        lastMessageAt: conversation.lastMessageAt,
      },
      otherParticipant: isClubGroup
        ? {
            id: conversation.communityId || conversation.id,
            name: conversation.title || conversation.community?.name || 'Club Group Chat',
            photo: conversation.avatar || conversation.community?.logo || null,
            role: 'CLUB',
            city: conversation.community?.city || 'Club Hub',
            position: `${conversation.participants.length} Members`,
            teamName: 'Official Club Chat',
            isVerified: true,
            isGroup: true,
          }
        : otherParticipant
        ? {
            id: otherParticipant.id,
            name: otherParticipant.name,
            photo: otherParticipant.photo,
            role: otherParticipant.role,
            city: otherParticipant.city,
            position: otherParticipant.position,
            jerseyNumber: otherParticipant.jerseyNumber,
            teamName: otherParticipant.teamPlayers?.[0]?.team?.name || 'Free Agent',
            isVerified: otherParticipant.isVerified,
            isGroup: false,
          }
        : null,
      messages,
      totalMessages,
      page,
      limit,
    };
  }

  /**
   * Send a message to a conversation.
   */
  async sendMessage(currentUserId: string, conversationId: string, dto: SendMessageDto) {
    // Validate participant
    const userParticipation = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: currentUserId,
        },
      },
    });

    if (!userParticipation) {
      throw new ForbiddenException('You cannot send messages to this conversation');
    }

    const now = new Date();

    // Create message
    const message = await this.prisma.directMessage.create({
      data: {
        conversationId,
        senderId: currentUserId,
        content: dto.content.trim(),
        type: dto.type || 'TEXT',
        metadata: dto.metadata || null,
        isRead: false,
        createdAt: now,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            photo: true,
            role: true,
          },
        },
      },
    });

    // Update conversation lastMessageAt and lastMessageText
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: now,
        lastMessageText: dto.content.trim().substring(0, 120),
      },
    });

    // Increment unread count for other participants
    await this.prisma.conversationParticipant.updateMany({
      where: {
        conversationId,
        userId: { not: currentUserId },
      },
      data: {
        unreadCount: {
          increment: 1,
        },
      },
    });

    return message;
  }

  /**
   * Mark a conversation as read.
   */
  async markAsRead(currentUserId: string, conversationId: string) {
    const userParticipation = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: currentUserId,
        },
      },
    });

    if (!userParticipation) {
      return { success: false };
    }

    await this.prisma.conversationParticipant.update({
      where: { id: userParticipation.id },
      data: {
        unreadCount: 0,
        lastReadAt: new Date(),
      },
    });

    await this.prisma.directMessage.updateMany({
      where: {
        conversationId,
        senderId: { not: currentUserId },
        isRead: false,
      },
      data: { isRead: true },
    });

    return { success: true };
  }

  /**
   * Get total unread count across all conversations.
   */
  async getTotalUnreadCount(currentUserId: string) {
    const result = await this.prisma.conversationParticipant.aggregate({
      where: { userId: currentUserId },
      _sum: {
        unreadCount: true,
      },
    });

    return {
      unreadCount: result._sum.unreadCount || 0,
    };
  }

  /**
   * Edit an existing message (only by sender).
   */
  async editMessage(currentUserId: string, messageId: string, content: string) {
    const message = await this.prisma.directMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    if (message.senderId !== currentUserId) {
      throw new ForbiddenException('You can only edit your own messages');
    }

    let existingMeta: any = {};
    if (message.metadata) {
      try {
        existingMeta = JSON.parse(message.metadata);
      } catch {
        existingMeta = {};
      }
    }

    existingMeta.isEdited = true;
    existingMeta.editedAt = new Date().toISOString();

    const updatedMessage = await this.prisma.directMessage.update({
      where: { id: messageId },
      data: {
        content: content.trim(),
        metadata: JSON.stringify(existingMeta),
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            photo: true,
            role: true,
            position: true,
            isVerified: true,
          },
        },
      },
    });

    // If this message was the latest message in the conversation, update conversation lastMessageText
    const latestMessage = await this.prisma.directMessage.findFirst({
      where: { conversationId: message.conversationId },
      orderBy: { createdAt: 'desc' },
    });

    if (latestMessage && latestMessage.id === messageId) {
      await this.prisma.conversation.update({
        where: { id: message.conversationId },
        data: {
          lastMessageText: content.trim().substring(0, 120),
        },
      });
    }

    return updatedMessage;
  }

  /**
   * Delete / unsend a message (only by sender or admin).
   */
  async deleteMessage(currentUserId: string, messageId: string) {
    const message = await this.prisma.directMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    if (message.senderId !== currentUserId) {
      throw new ForbiddenException('You can only delete your own messages');
    }

    const conversationId = message.conversationId;

    await this.prisma.directMessage.delete({
      where: { id: messageId },
    });

    // Update conversation lastMessageAt and lastMessageText to the newest remaining message
    const latestMessage = await this.prisma.directMessage.findFirst({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: latestMessage ? latestMessage.createdAt : new Date(),
        lastMessageText: latestMessage ? latestMessage.content.substring(0, 120) : null,
      },
    });

    return { success: true, messageId, conversationId };
  }

  /**
   * Delete conversation or remove user from conversation.
   */
  async deleteConversation(currentUserId: string, conversationId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: currentUserId,
        },
      },
      include: {
        conversation: true,
      },
    });

    if (!participant) {
      throw new NotFoundException('Conversation not found or you are not a participant');
    }

    const convo = participant.conversation;

    // Delete participant
    await this.prisma.conversationParticipant.delete({
      where: { id: participant.id },
    });

    // If direct message and no participants left, delete conversation and messages
    if (convo.type === 'DIRECT' || !convo.communityId) {
      const remainingCount = await this.prisma.conversationParticipant.count({
        where: { conversationId },
      });

      if (remainingCount === 0) {
        await this.prisma.conversation.delete({
          where: { id: conversationId },
        });
      }
    } else if (convo.communityId) {
      // If it is a club group chat, also remove club membership
      await this.prisma.communityMember.deleteMany({
        where: {
          communityId: convo.communityId,
          userId: currentUserId,
        },
      });

      const memberCount = await this.prisma.communityMember.count({
        where: { communityId: convo.communityId },
      });

      await this.prisma.community.update({
        where: { id: convo.communityId },
        data: { memberCount },
      });
    }

    return { success: true, conversationId };
  }

  /**
   * Leave a group chat (specifically for club group chats).
   */
  async leaveGroupChat(currentUserId: string, conversationId: string) {
    return this.deleteConversation(currentUserId, conversationId);
  }
}

