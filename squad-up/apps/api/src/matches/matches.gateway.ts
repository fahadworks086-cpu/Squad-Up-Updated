import { WebSocketGateway, WebSocketServer, SubscribeMessage, MessageBody, ConnectedSocket } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: 'matches',
})
export class MatchesGateway {
  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    console.log(`Client connected to matches gateway: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected from matches gateway: ${client.id}`);
  }

  @SubscribeMessage('joinMatch')
  handleJoinMatch(@MessageBody() matchId: string, @ConnectedSocket() client: Socket) {
    client.join(`match_${matchId}`);
    console.log(`Client ${client.id} joined room match_${matchId}`);
    return { status: 'joined', room: `match_${matchId}` };
  }

  @SubscribeMessage('leaveMatch')
  handleLeaveMatch(@MessageBody() matchId: string, @ConnectedSocket() client: Socket) {
    client.leave(`match_${matchId}`);
    console.log(`Client ${client.id} left room match_${matchId}`);
    return { status: 'left', room: `match_${matchId}` };
  }

  sendMatchEvent(matchId: string, event: any) {
    this.server.to(`match_${matchId}`).emit('matchEvent', event);
  }

  sendScoreUpdate(matchId: string, score: { homeScore: number; awayScore: number; status: string }) {
    this.server.to(`match_${matchId}`).emit('scoreUpdate', score);
  }
}
