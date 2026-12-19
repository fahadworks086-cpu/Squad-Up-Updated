import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRefereeDto } from './dto/create-referee.dto';

@Injectable()
export class RefereesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateRefereeDto) {
    const idOrEmail = dto.userId.trim();
    const email = idOrEmail.includes('@') ? idOrEmail.toLowerCase() : null;
    let user = await this.prisma.user.findFirst({
      where: email ? { email } : { id: idOrEmail },
    });

    if (!user) {
      if (email) {
        // Auto-create user if email provided
        user = await this.prisma.user.create({
          data: {
            email,
            name: 'New Referee',
            role: 'REFEREE',
            firebaseUid: email,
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

    // Match routes only accept the REFEREE role, so a referee record on its own is not enough.
    // Admins keep their role.
    const needsRole = user.role === 'PLAYER' || user.role === 'CAPTAIN';
    const [created] = await this.prisma.$transaction([
      this.prisma.referee.create({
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
      }),
      ...(needsRole
        ? [this.prisma.user.update({ where: { id: user.id }, data: { role: 'REFEREE' } })]
        : []),
    ]);
    return created;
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

  async findOne(id: string, viewer?: { role: string }) {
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

    // Only admins see a referee's email address.
    if (!viewer || (viewer.role !== 'ADMIN' && viewer.role !== 'SUPER_ADMIN')) {
      const { email: _email, ...publicUser } = referee.user;
      return { ...referee, user: publicUser };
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

    // Take the REFEREE role away again, unless the person is an admin or has since changed role.
    const [deleted] = await this.prisma.$transaction([
      this.prisma.referee.delete({ where: { id } }),
      this.prisma.user.updateMany({
        where: { id: referee.userId, role: 'REFEREE' },
        data: { role: 'PLAYER' },
      }),
    ]);
    return deleted;
  }
}
