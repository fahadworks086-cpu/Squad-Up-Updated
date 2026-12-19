import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { corsOrigin } from '../common/cors';

/** Socket.IO ids are checked loosely: uuids are 36 characters, so 64 leaves room. */
const MAX_ID_LENGTH = 64;
const MAX_ROOMS_PER_SOCKET = 10;

@WebSocketGateway({
  cors: {
    origin: corsOrigin,
  },
  namespace: 'matches',
})
export class MatchesGateway implements OnGatewayInit {
  private readonly logger = new Logger(MatchesGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Every connection must present a valid login token in the handshake:
   * io(url, { auth: { token } }). Rejected connections never reach the handlers below.
   */
  afterInit(server: Server) {
    server.use(async (socket: Socket, next: (err?: Error) => void) => {
      try {
        await this.authenticate(socket);
        next();
      } catch {
        next(new Error('Unauthorized'));
      }
    });
  }

  /** Verifies the handshake token the same way the HTTP AuthGuard does. Throws when it is not valid. */
  async authenticate(socket: Pick<Socket, 'handshake' | 'data'>): Promise<void> {
    const token = socket.handshake?.auth?.token;
    if (typeof token !== 'string' || !token.trim()) {
      throw new Error('Unauthorized');
    }
    let payload: { sub?: string };
    try {
      payload = await this.jwt.verifyAsync(token.trim());
    } catch {
      throw new Error('Unauthorized');
    }
    if (!payload?.sub) {
      throw new Error('Unauthorized');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, isSuspended: true },
    });
    if (!user || user.isSuspended) {
      throw new Error('Unauthorized');
    }
    socket.data.userId = user.id;
    socket.data.role = user.role;
  }

  handleConnection(client: Socket) {
    this.logger.debug(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinMatch')
  async handleJoinMatch(@MessageBody() matchId: unknown, @ConnectedSocket() client: Socket) {
    // Defense in depth: the connection middleware already requires a login.
    if (!client.data?.userId) {
      return { status: 'error', message: 'Unauthorized' };
    }
    if (typeof matchId !== 'string' || !matchId || matchId.length > MAX_ID_LENGTH) {
      return { status: 'error', message: 'Invalid match id' };
    }
    const match = await this.prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
    if (!match) {
      return { status: 'error', message: 'Match not found' };
    }
    const joined = [...client.rooms].filter((r) => r.startsWith('match_')).length;
    if (joined >= MAX_ROOMS_PER_SOCKET && !client.rooms.has(`match_${matchId}`)) {
      return { status: 'error', message: 'Too many matches followed at once' };
    }
    client.join(`match_${matchId}`);
    return { status: 'joined', room: `match_${matchId}` };
  }

  @SubscribeMessage('leaveMatch')
  handleLeaveMatch(@MessageBody() matchId: unknown, @ConnectedSocket() client: Socket) {
    if (typeof matchId !== 'string' || !matchId || matchId.length > MAX_ID_LENGTH) {
      return { status: 'error', message: 'Invalid match id' };
    }
    client.leave(`match_${matchId}`);
    return { status: 'left', room: `match_${matchId}` };
  }

  sendMatchEvent(matchId: string, event: any) {
    this.server.to(`match_${matchId}`).emit('matchEvent', event);
  }

  sendScoreUpdate(
    matchId: string,
    score: { homeScore: number; awayScore: number; status: string; clock?: unknown },
  ) {
    this.server.to(`match_${matchId}`).emit('scoreUpdate', score);
  }
}
