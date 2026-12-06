import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { MatchesGateway } from '../src/matches/matches.gateway';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

const future = (days: number) => new Date(Date.now() + days * 86400000);

// These tests call the gateway's own methods with a fake socket, so no socket client is needed.
// The real browser connection is covered by the manual QA cases in the Round 3 workbook.
describe('Match socket authentication', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let gateway: MatchesGateway;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    gateway = app.get(MatchesGateway);
  });
  afterAll(async () => {
    await app?.close();
  });

  const fakeSocket = (auth?: unknown) => ({
    handshake: { auth },
    data: {} as Record<string, unknown>,
    rooms: new Set<string>(),
    join: jest.fn(function (this: any, room: string) { this.rooms.add(room); }),
    leave: jest.fn(function (this: any, room: string) { this.rooms.delete(room); }),
  });

  async function makeMatch() {
    const t = await prisma.tournament.create({
      data: { name: 'Socket Cup', startDate: future(10), registrationDeadline: future(5), format: 'LEAGUE' },
    });
    const cap = await createUser(prisma, { email: uniqueEmail('cap') });
    const [home, away] = await Promise.all(
      ['A', 'B'].map((n) => prisma.team.create({ data: { name: n, captainId: cap.id } })),
    );
    return prisma.match.create({
      data: { tournamentId: t.id, homeTeamId: home.id, awayTeamId: away.id, scheduledAt: new Date(), status: 'SCHEDULED' },
    });
  }

  it('SOCK-1: a connection without a valid login token is refused', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    for (const auth of [undefined, {}, { token: '' }, { token: 123 }, { token: 'admin' }, { token: user.email }, { token: 'a.b.c' }]) {
      await expect(gateway.authenticate(fakeSocket(auth) as any)).rejects.toThrow('Unauthorized');
    }
  });

  it('SOCK-2: a valid token is accepted and the user is remembered on the socket', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    const socket = fakeSocket({ token: tokenFor(app, user) });
    await gateway.authenticate(socket as any);
    expect(socket.data.userId).toBe(user.id);
  });

  it('SOCK-3: suspended or deleted users are refused', async () => {
    const suspended = await createUser(prisma, { email: uniqueEmail('susp') });
    const token = tokenFor(app, suspended);
    await prisma.user.update({ where: { id: suspended.id }, data: { isSuspended: true } });
    await expect(gateway.authenticate(fakeSocket({ token }) as any)).rejects.toThrow('Unauthorized');

    const gone = await createUser(prisma, { email: uniqueEmail('gone') });
    const goneToken = tokenFor(app, gone);
    await prisma.user.delete({ where: { id: gone.id } });
    await expect(gateway.authenticate(fakeSocket({ token: goneToken }) as any)).rejects.toThrow('Unauthorized');
  });

  it('SOCK-4: joining needs a login, and only real matches can be joined', async () => {
    const match = await makeMatch();
    const anon = fakeSocket();
    expect(await gateway.handleJoinMatch(match.id, anon as any)).toMatchObject({ status: 'error' });
    expect(anon.join).not.toHaveBeenCalled();

    const user = await createUser(prisma, { email: uniqueEmail('player') });
    const socket = fakeSocket({ token: tokenFor(app, user) });
    await gateway.authenticate(socket as any);

    expect(await gateway.handleJoinMatch('does-not-exist', socket as any)).toMatchObject({ status: 'error' });
    for (const bad of [undefined, null, 42, {}, '', 'x'.repeat(65)]) {
      expect(await gateway.handleJoinMatch(bad, socket as any)).toMatchObject({ status: 'error' });
    }
    expect(socket.join).not.toHaveBeenCalled();

    expect(await gateway.handleJoinMatch(match.id, socket as any)).toEqual({ status: 'joined', room: `match_${match.id}` });
    expect(socket.join).toHaveBeenCalledWith(`match_${match.id}`);
    expect(gateway.handleLeaveMatch(match.id, socket as any)).toMatchObject({ status: 'left' });
    expect(socket.rooms.has(`match_${match.id}`)).toBe(false);
  });

  it('SOCK-5: one socket cannot follow an unlimited number of matches', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    const socket = fakeSocket({ token: tokenFor(app, user) });
    await gateway.authenticate(socket as any);
    const matches = [];
    for (let i = 0; i < 11; i++) matches.push(await makeMatch());
    for (let i = 0; i < 10; i++) {
      expect(await gateway.handleJoinMatch(matches[i].id, socket as any)).toMatchObject({ status: 'joined' });
    }
    expect(await gateway.handleJoinMatch(matches[10].id, socket as any)).toMatchObject({ status: 'error' });
    // Rejoining one it already follows is still fine.
    expect(await gateway.handleJoinMatch(matches[0].id, socket as any)).toMatchObject({ status: 'joined' });
  });
});
