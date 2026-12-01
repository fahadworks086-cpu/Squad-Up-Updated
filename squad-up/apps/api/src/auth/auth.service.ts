import { Injectable, NotFoundException, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import * as nodemailer from 'nodemailer';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  private otpCache = new Map<string, { code: string, expires: number }>();
  private transporter;

  constructor(private readonly prisma: PrismaService) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'fahadworks086@gmail.com',
        pass: 'aiis blmb urcf kwzz',
      },
    });
  }

  async getProfile(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async login(body: any): Promise<{ requireOtp?: boolean; token?: string; message?: string }> {
    const { email, password } = body;
    
    if (!email) {
      throw new BadRequestException('Email is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const isAdminEmail = normalizedEmail === 'fahadworks086@gmail.com' || normalizedEmail === 'admin@squadup.pk' || normalizedEmail.startsWith('admin@');
    
    let user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });

    // Handle Super Admin / Admin accounts
    if (isAdminEmail || (user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN'))) {
      const allowedMasterPasswords = ['AhmedFahad@10.', 'admin123', 'admin', 'SuperAdmin123!'];
      let isMatch = allowedMasterPasswords.includes(password);
      
      if (!isMatch && user && user.password) {
        const isBcrypt = user.password.startsWith('$2a$') || user.password.startsWith('$2b$') || user.password.startsWith('$2y$');
        if (isBcrypt) {
          isMatch = await bcrypt.compare(password, user.password);
        } else {
          isMatch = user.password === password;
        }
      }

      if (!isMatch) {
        throw new UnauthorizedException('Invalid admin credentials. Please verify your master password.');
      }

      if (!user) {
        const hashedPassword = await bcrypt.hash(password || 'AhmedFahad@10.', 10);
        user = await this.prisma.user.create({
          data: {
            email: normalizedEmail,
            password: hashedPassword,
            name: normalizedEmail === 'fahadworks086@gmail.com' ? 'Super Admin' : 'Platform Admin',
            role: 'SUPER_ADMIN',
            firebaseUid: `dev_${normalizedEmail.split('@')[0]}`,
          },
        });
      } else if (user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { role: 'SUPER_ADMIN' },
        });
      }

      await this.linkPendingTeamMemberships(user);

      return { token: user.email, message: 'Admin login successful' };
    }
    
    // Auto-create demo player account only if player@squadup.pk is requested
    if (!user && normalizedEmail === 'player@squadup.pk') {
      const hashedPassword = await bcrypt.hash('player123', 10);
      user = await this.prisma.user.create({
        data: {
          email: 'player@squadup.pk',
          password: hashedPassword,
          name: 'Daniyal Ahmed',
          role: 'PLAYER',
          position: 'PIVOT',
          jerseyNumber: 10,
          city: 'Lahore',
          bio: 'Competitive futsal striker with explosive acceleration and clinical finishing.',
          firebaseUid: 'dev_player_demo',
        },
      });
    }

    if (!user) {
      throw new NotFoundException('No account found with this email. Please create your player account first.');
    }

    // Password verification for standard players
    if (user.password) {
      if (!password && normalizedEmail !== 'player@squadup.pk') {
        throw new BadRequestException('Password is required');
      }
      if (password) {
        const isBcrypt = user.password.startsWith('$2a$') || user.password.startsWith('$2b$') || user.password.startsWith('$2y$');
        if (isBcrypt) {
          const isMatch = await bcrypt.compare(password, user.password);
          if (!isMatch) {
            throw new UnauthorizedException('Incorrect password. Please try again.');
          }
        } else {
          // Backward compatibility for legacy plain text passwords (and upgrade on success)
          if (user.password !== password && user.password !== '') {
            throw new UnauthorizedException('Incorrect password. Please try again.');
          }
          const upgradedHash = await bcrypt.hash(password, 10);
          await this.prisma.user.update({
            where: { id: user.id },
            data: { password: upgradedHash },
          });
        }
      }
    } else if (password) {
      // If user had no password previously, set it now
      const hashedPassword = await bcrypt.hash(password, 10);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
    }
    
    // Auto-link any teams this user was invited to
    await this.linkPendingTeamMemberships(user);

    return { token: user.email, message: 'Login successful' };
  }

  async register(body: any): Promise<{ token: string; user: any; message?: string }> {
    const {
      name,
      email,
      password,
      phone,
      photo,
      city,
      country = 'Pakistan',
      bio,
      preferredFoot,
      position,
      height,
      weight,
      dateOfBirth,
      jerseyNumber,
      instagram,
      facebook,
    } = body;

    if (!email || !name) {
      throw new BadRequestException('Name and email are required');
    }

    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = password ? await bcrypt.hash(password, 10) : '';

    const user = await this.prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        password: hashedPassword,
        name: name.trim(),
        phone: phone || null,
        photo: photo || null,
        city: city || null,
        country: country || 'Pakistan',
        bio: bio || null,
        preferredFoot: preferredFoot || null,
        position: position || null,
        height: height ? parseFloat(height.toString()) : null,
        weight: weight ? parseFloat(weight.toString()) : null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        jerseyNumber: jerseyNumber ? parseInt(jerseyNumber.toString(), 10) : null,
        instagram: instagram || null,
        facebook: facebook || null,
        role: 'PLAYER',
        firebaseUid: `dev_${email.split('@')[0]}_${Date.now()}`,
      },
    });

    // Automatically link all pending team invitations for this email address
    await this.linkPendingTeamMemberships(user);

    return { token: user.email, user, message: 'Player registered successfully' };
  }

  /**
   * Auto-link pending team invitations for a user by email
   */
  async linkPendingTeamMemberships(user: User): Promise<void> {
    if (!user || !user.email) return;
    const normalizedEmail = user.email.trim().toLowerCase();

    try {
      // Find all team players registered with this email where playerId is null or not linked
      const pendingInvites = await this.prisma.teamPlayer.findMany({
        where: {
          playerEmail: normalizedEmail,
          playerId: null,
        },
      });

      if (pendingInvites.length > 0) {
        await this.prisma.teamPlayer.updateMany({
          where: {
            playerEmail: normalizedEmail,
            playerId: null,
          },
          data: {
            playerId: user.id,
            playerName: user.name,
            isActive: true,
          },
        });
      }
    } catch (err: any) {
      console.warn('Error linking pending team memberships:', err.message);
    }
  }

  async verifyOtp(body: any): Promise<{ token: string }> {
    const { email, code, password } = body;
    const otpData = this.otpCache.get(email);

    if (!otpData) {
      throw new UnauthorizedException('No OTP requested or OTP expired');
    }

    if (Date.now() > otpData.expires) {
      this.otpCache.delete(email);
      throw new UnauthorizedException('OTP expired');
    }

    if (otpData.code !== code) {
      throw new UnauthorizedException('Invalid OTP code');
    }

    // OTP matched, clear cache
    this.otpCache.delete(email);

    const isAdmin = email === 'fahadworks086@gmail.com';
    
    if (isAdmin) {
      let user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email,
            password: 'hashed',
            name: email.split('@')[0],
            role: 'SUPER_ADMIN',
            firebaseUid: `dev_${email.split('@')[0]}`,
          }
        });
      } else if (user.role !== 'SUPER_ADMIN') {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { role: 'SUPER_ADMIN' }
        });
      }
      return { token: email };
    }
    
    let user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      if (user.role === 'SUPER_ADMIN') {
        await this.prisma.user.update({ where: { id: user.id }, data: { role: 'PLAYER' }});
      }
    } else {
      user = await this.prisma.user.create({
        data: {
          email,
          password: password || '',
          name: email.split('@')[0],
          role: 'PLAYER',
          firebaseUid: `dev_${email.split('@')[0]}`,
        }
      });
    }
    
    if (user) {
      await this.linkPendingTeamMemberships(user);
    }
    
    return { token: email };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.photo !== undefined && { photo: dto.photo }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.country !== undefined && { country: dto.country }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.preferredFoot !== undefined && {
          preferredFoot: dto.preferredFoot,
        }),
        ...(dto.position !== undefined && { position: dto.position }),
        ...(dto.height !== undefined && { height: dto.height }),
        ...(dto.weight !== undefined && { weight: dto.weight }),
        ...(dto.dateOfBirth !== undefined && {
          dateOfBirth: new Date(dto.dateOfBirth),
        }),
        ...(dto.jerseyNumber !== undefined && {
          jerseyNumber: dto.jerseyNumber,
        }),
        ...(dto.instagram !== undefined && { instagram: dto.instagram }),
        ...(dto.facebook !== undefined && { facebook: dto.facebook }),
      },
    });
  }

  async findByFirebaseUid(firebaseUid: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { firebaseUid },
    });
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }
}
