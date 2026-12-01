import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRefereeDto } from './dto/create-referee.dto';

@Injectable()
export class RefereesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateRefereeDto) {
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { id: dto.userId },
          { email: dto.userId }
        ]
      }
    });

    if (!user) {
      if (dto.userId.includes('@')) {
        // Auto-create user if email provided
        user = await this.prisma.user.create({
          data: {
            email: dto.userId,
            name: 'New Referee',
            role: 'REFEREE',
            firebaseUid: dto.userId,
            password: '',
          },
        });
      } else {
        throw new NotFoundException('User not found');
      }
    }

    const existing = await this.prisma.referee.findUnique({
      where: { userId: user.id },
    });

    if (existing) {
      throw new ConflictException('Referee already exists for this user');
    }

    return this.prisma.referee.create({
      data: {
        userId: user.id,
        matchesOfficiated: dto.matchesOfficiated,
        rating: dto.rating,
        isSuspended: dto.isSuspended,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            photo: true,
          },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.referee.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            photo: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const referee = await this.prisma.referee.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            photo: true,
          },
        },
      },
    });

    if (!referee) {
      throw new NotFoundException(`Referee with ID ${id} not found`);
    }

    return referee;
  }

  async remove(id: string) {
    const referee = await this.prisma.referee.findUnique({
      where: { id },
    });

    if (!referee) {
      throw new NotFoundException(`Referee with ID ${id} not found`);
    }

    return this.prisma.referee.delete({
      where: { id },
    });
  }
}
