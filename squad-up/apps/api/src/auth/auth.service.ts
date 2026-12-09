import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export type SafeUser = Omit<User, 'password'>;

// Used so unknown emails take as long to reject as wrong passwords
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private sanitize(user: User): SafeUser {
    const { password: _password, ...rest } = user;
    return rest;
  }

  private signToken(user: User): Promise<string> {
    return this.jwt.signAsync({ sub: user.id });
  }

  async getProfile(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.sanitize(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    const hash = user?.password?.startsWith('$2') ? user.password : DUMMY_HASH;
    const passwordOk = await bcrypt.compare(dto.password, hash);

    if (!user || !user.password || !passwordOk) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.isSuspended) {
      throw new ForbiddenException('This account is suspended');
    }

    await this.linkPendingTeamMemberships(user);

    return {
      token: await this.signToken(user),
      user: this.sanitize(user),
      message: 'Login successful',
    };
  }

  /** True when no account uses this email. Emails are stored in lower case. */
  async isEmailAvailable(email: string): Promise<boolean> {
    const existing = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    return !existing;
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
          name: dto.name,
          phone: dto.phone || null,
          photo: dto.photo || null,
          city: dto.city || null,
          country: dto.country || 'Pakistan',
          bio: dto.bio || null,
          preferredFoot: dto.preferredFoot || null,
          position: dto.position || null,
          height: dto.height ? parseFloat(dto.height.toString()) : null,
          weight: dto.weight ? parseFloat(dto.weight.toString()) : null,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          jerseyNumber: dto.jerseyNumber
            ? parseInt(dto.jerseyNumber.toString(), 10)
            : null,
          instagram: dto.instagram || null,
          facebook: dto.facebook || null,
          role: 'PLAYER',
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw err;
    }

    await this.linkPendingTeamMemberships(user);

    return {
      token: await this.signToken(user),
      user: this.sanitize(user),
      message: 'Player registered successfully',
    };
  }

  /**
   * Auto-link pending team invitations for a user by email
   */
  async linkPendingTeamMemberships(user: User): Promise<void> {
    if (!user || !user.email) return;
    const normalizedEmail = user.email.trim().toLowerCase();

    try {
      await this.prisma.teamPlayer.updateMany({
        where: { playerEmail: normalizedEmail, playerId: null },
        data: { playerId: user.id, playerName: user.name, isActive: true },
      });
    } catch (err: any) {
      console.warn('Error linking pending team memberships:', err.message);
    }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.photo !== undefined && { photo: dto.photo }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.country !== undefined && { country: dto.country }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.preferredFoot !== undefined && { preferredFoot: dto.preferredFoot }),
        ...(dto.position !== undefined && { position: dto.position }),
        ...(dto.height !== undefined && { height: dto.height }),
        ...(dto.weight !== undefined && { weight: dto.weight }),
        ...(dto.dateOfBirth !== undefined && {
          dateOfBirth: new Date(dto.dateOfBirth),
        }),
        ...(dto.jerseyNumber !== undefined && { jerseyNumber: dto.jerseyNumber }),
        ...(dto.instagram !== undefined && { instagram: dto.instagram }),
        ...(dto.facebook !== undefined && { facebook: dto.facebook }),
      },
    });
    return this.sanitize(updated);
  }

  async findByFirebaseUid(firebaseUid: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { firebaseUid } });
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }
}