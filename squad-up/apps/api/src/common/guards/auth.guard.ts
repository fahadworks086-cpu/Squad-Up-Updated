import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as admin from 'firebase-admin';

@Injectable()
export class AuthGuard implements CanActivate {
  private firebaseApp: admin.app.App | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.initFirebase();
  }

  private initFirebase() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');

    if (
      projectId &&
      projectId !== 'your-firebase-project-id' &&
      admin.apps.length === 0
    ) {
      try {
        this.firebaseApp = admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            clientEmail: this.configService.get<string>(
              'FIREBASE_CLIENT_EMAIL',
            ),
            privateKey: this.configService
              .get<string>('FIREBASE_PRIVATE_KEY')
              ?.replace(/\\n/g, '\n'),
          }),
        });
      } catch {
        console.warn(
          '⚠️  Firebase initialization failed, using dev mode auth',
        );
      }
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization header');
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      throw new UnauthorizedException('Token not provided');
    }

    if (this.firebaseApp) {
      // Production: verify Firebase token if configured
      try {
        const decodedToken = await admin
          .auth(this.firebaseApp)
          .verifyIdToken(token);

        let user = await this.prisma.user.findUnique({
          where: { firebaseUid: decodedToken.uid },
        });

        if (!user) {
          user = await this.prisma.user.create({
            data: {
              firebaseUid: decodedToken.uid,
              email: decodedToken.email || `${decodedToken.uid}@squadup.dev`,
              name: decodedToken.name || 'New Player',
              photo: decodedToken.picture || null,
              password: '',
            },
          });
        }

        request.user = user;
        return true;
      } catch {
        // Fallback to local token / dev auth if token is custom or email/id
        return this.handleDevAuth(request, token);
      }
    }

    // Default standalone auth: accept user id, email, firebaseUid, or dev tokens
    return this.handleDevAuth(request, token);
  }

  private async handleDevAuth(request: any, token: string): Promise<boolean> {
    // In dev mode, token can be: a user id, a firebase uid, an email, or any string
    const normalizedToken = token.trim().toLowerCase();
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { id: token },
          { firebaseUid: token },
          { email: token },
          { email: normalizedToken },
          { email: `dev_${token}@squadup.dev` },
        ],
      },
    });

    if (!user) {
      const email = token.includes('@') ? normalizedToken : `dev_${token}@squadup.dev`;
      const nameFromEmail = email.split('@')[0].split(/[._-]/).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

      // Create a dev user on the fly if non-existent
      const role = (email.includes('admin') || email === 'fahadworks086@gmail.com') ? 'SUPER_ADMIN' : 'PLAYER';
      user = await this.prisma.user.create({
        data: {
          firebaseUid: `dev_${token}`,
          email,
          name: nameFromEmail || 'Dev User',
          role,
          password: '',
        },
      });
    }

    // Auto-link pending team memberships by user email
    if (user && user.email) {
      const normalizedEmail = user.email.trim().toLowerCase();
      try {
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
      } catch (err: any) {
        // silent catch
      }
    }

    request.user = user;
    return true;
  }
}
