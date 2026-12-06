import request from 'supertest';
import { randomUUID } from 'crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

const future = (days: number) => new Date(Date.now() + days * 86400000);

describe('Match officiating and fixture generation', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: { id: string };
  const http = () => request(app.getHttpServer());
  const auth = (user: { id: string }) => ({ Authorization: `Bearer ${tokenFor(app, user)}` });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
  });
  afterAll(async () => {
    await app?.close();
  });

  const makeTournament = (format = 'LEAGUE') =>
    prisma.tournament.create({
      data: { name: 'Match Cup', startDate: future(10), registrationDeadline: future(5), format },
    });

  async function makeTeam(tournamentId: string, status = 'APPROVED', players = 2) {
    const captain = await createUser(prisma, { email: uniqueEmail('cap') });
    const team = await prisma.team.create({
      data: { name: 'Team', captainId: captain.id, playerCount: players },
    });
    const rows = [];
    for (let i = 0; i < players; i++) {
      rows.push(await prisma.teamPlayer.create({ data: { teamId: team.id, playerName: `P${i}` } }));
    }
    await prisma.tournamentTeam.create({ data: { tournamentId, teamId: team.id, status } });
    return { team, rows };
  }

  async function makeReferee() {
    const user = await createUser(prisma, { email: uniqueEmail('ref'), role: 'REFEREE' });
    const referee = await prisma.referee.create({ data: { userId: user.id } });
    return { user, referee };
  }

  async function makeMatch(status = 'SCHEDULED', refereeId?: string) {
    const t = await makeTournament();
    const home = await makeTeam(t.id);
    const away = await makeTeam(t.id);
    const match = await prisma.match.create({
      data: {
        tournamentId: t.id,
        homeTeamId: home.team.id,
        awayTeamId: away.team.id,
        scheduledAt: new Date(),
        status,
        refereeId: refereeId ?? null,
      },
    });
    return { t, home, away, match };
  }

  const setStatus = (user: { id: string }, matchId: string, body: object) =>
    http().put(`/api/matches/${matchId}/status`).set(auth(user)).send(body);
  const addEvent = (user: { id: string }, matchId: string, body: object) =>
    http().post(`/api/matches/${matchId}/events`).set(auth(user)).send(body);

  it('MAT-1: a referee cannot officiate a match assigned to someone else (403)', async () => {
    const mine = await makeReferee();
    const other = await makeReferee();
    const { match } = await makeMatch('SCHEDULED', other.referee.id);

    await setStatus(mine.user, match.id, { status: 'LIVE' }).expect(403);
    expect((await prisma.match.findUnique({ where: { id: match.id } }))!.status).toBe('SCHEDULED');
    await setStatus(other.user, match.id, { status: 'LIVE' }).expect(200);
  });

  it('MAT-2: kickoff claims an unassigned match for the referee who started it', async () => {
    const first = await makeReferee();
    const second = await makeReferee();
    const { match } = await makeMatch();

    await setStatus(first.user, match.id, { status: 'LIVE' }).expect(200);
    expect((await prisma.match.findUnique({ where: { id: match.id } }))!.refereeId).toBe(first.referee.id);
    await setStatus(second.user, match.id, { status: 'HALF_TIME' }).expect(403);
  });

  it('MAT-3: a suspended referee and a plain player are refused', async () => {
    const suspended = await makeReferee();
    await prisma.referee.update({ where: { id: suspended.referee.id }, data: { isSuspended: true } });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    const { match } = await makeMatch();

    await setStatus(suspended.user, match.id, { status: 'LIVE' }).expect(403);
    await setStatus(player, match.id, { status: 'LIVE' }).expect(403);
  });

  it('MAT-4: statuses follow the allowed transitions; only admins can reopen', async () => {
    const ref = await makeReferee();
    const { match } = await makeMatch();

    await setStatus(ref.user, match.id, { status: 'COMPLETED' }).expect(400); // skipped kickoff
    await setStatus(ref.user, match.id, { status: 'LIVE' }).expect(200);
    await setStatus(ref.user, match.id, { status: 'LIVE' }).expect(400); // already live
    await setStatus(ref.user, match.id, { status: 'COMPLETED' }).expect(200);
    await setStatus(ref.user, match.id, { status: 'LIVE' }).expect(400); // final for referees
    await setStatus(admin, match.id, { status: 'LIVE' }).expect(200); // admin correction
  });

  it('MAT-5: event input is validated and the score moves with the event', async () => {
    const ref = await makeReferee();
    const { match, home, away } = await makeMatch();
    const foreignPlayer = (await makeTeam(match.tournamentId)).rows[0];

    // not live yet
    await addEvent(ref.user, match.id, { type: 'GOAL', teamId: home.team.id, minute: 1 }).expect(400);
    await setStatus(ref.user, match.id, { status: 'LIVE' }).expect(200);

    await addEvent(ref.user, match.id, { type: 'NOT_A_TYPE', teamId: home.team.id, minute: 1 }).expect(400);
    await addEvent(ref.user, match.id, { type: 'GOAL', teamId: home.team.id, minute: -1 }).expect(400);
    await addEvent(ref.user, match.id, { type: 'GOAL', teamId: randomUUID(), minute: 1 }).expect(400);
    await addEvent(ref.user, match.id, {
      type: 'GOAL', teamId: home.team.id, minute: 1, playerId: randomUUID(),
    }).expect(400); // unknown field
    await addEvent(ref.user, match.id, {
      type: 'GOAL', teamId: home.team.id, minute: 1, teamPlayerId: foreignPlayer.id,
    }).expect(400); // player from a team that is not playing

    await addEvent(ref.user, match.id, {
      type: 'GOAL', teamId: home.team.id, teamPlayerId: home.rows[0].id, minute: 5,
    }).expect(201);
    await addEvent(ref.user, match.id, { type: 'OWN_GOAL', teamId: home.team.id, minute: 9 }).expect(201);

    const row = await prisma.match.findUnique({ where: { id: match.id } });
    expect(row!.homeScore).toBe(1);
    expect(row!.awayScore).toBe(1); // own goal by home credits away
    expect(await prisma.matchEvent.count({ where: { matchId: match.id } })).toBe(2);
    void away;
  });

  it('MAT-6: player of the match must be on one of the two teams', async () => {
    const ref = await makeReferee();
    const { match, home } = await makeMatch();
    const foreignPlayer = (await makeTeam(match.tournamentId)).rows[0];
    await setStatus(ref.user, match.id, { status: 'LIVE' }).expect(200);

    await setStatus(ref.user, match.id, {
      status: 'COMPLETED', potmTeamPlayerId: foreignPlayer.id,
    }).expect(400);
    expect((await prisma.match.findUnique({ where: { id: match.id } }))!.status).toBe('LIVE');

    await setStatus(ref.user, match.id, {
      status: 'COMPLETED', potmTeamPlayerId: home.rows[0].id,
    }).expect(200);
    const stat = await prisma.teamPlayerMatchStat.findFirst({
      where: { matchId: match.id, teamPlayerId: home.rows[0].id },
    });
    expect(stat!.isPotm).toBe(true);
  });

  it('MAT-7: only admins assign referees, and only to real active referees', async () => {
    const ref = await makeReferee();
    const { match } = await makeMatch();

    await http().patch(`/api/matches/${match.id}/referee`).set(auth(ref.user))
      .send({ refereeId: ref.referee.id }).expect(403);
    await http().patch(`/api/matches/${match.id}/referee`).set(auth(admin))
      .send({ refereeId: randomUUID() }).expect(404);
    await http().patch(`/api/matches/${match.id}/referee`).set(auth(admin))
      .send({ refereeId: ref.referee.id }).expect(200);
    expect((await prisma.match.findUnique({ where: { id: match.id } }))!.refereeId).toBe(ref.referee.id);
    await http().patch(`/api/matches/${match.id}/referee`).set(auth(admin)).send({}).expect(200); // unassign
    expect((await prisma.match.findUnique({ where: { id: match.id } }))!.refereeId).toBeNull();
  });

  const generate = (user: { id: string }, body: object) =>
    http().post('/api/fixtures/generate').set(auth(user)).send(body);

  it('FIX-1: only confirmed teams get fixtures', async () => {
    const t = await makeTournament('LEAGUE');
    const a = await makeTeam(t.id);
    const b = await makeTeam(t.id);
    const c = await makeTeam(t.id);
    const pending = await makeTeam(t.id, 'PENDING');
    const rejected = await makeTeam(t.id, 'REJECTED');

    const res = await generate(admin, { tournamentId: t.id }).expect(201);
    expect(res.body.data).toHaveLength(3); // 3 teams round robin
    const ids = res.body.data.flatMap((m: any) => [m.homeTeamId, m.awayTeamId]);
    expect(ids).toEqual(expect.arrayContaining([a.team.id, b.team.id, c.team.id]));
    expect(ids).not.toContain(pending.team.id);
    expect(ids).not.toContain(rejected.team.id);

    // a supplied list cannot widen the set
    await generate(admin, { tournamentId: t.id, teams: [a.team.id, pending.team.id] }).expect(400);
  });

  it('FIX-2: regenerating replaces a pristine schedule instead of doubling it', async () => {
    const t = await makeTournament('LEAGUE');
    await makeTeam(t.id);
    await makeTeam(t.id);
    await makeTeam(t.id);
    await generate(admin, { tournamentId: t.id }).expect(201);
    await generate(admin, { tournamentId: t.id }).expect(201);
    expect(await prisma.match.count({ where: { tournamentId: t.id } })).toBe(3);
  });

  it('FIX-3: once a match has started, regeneration is refused and nothing is deleted', async () => {
    const t = await makeTournament('LEAGUE');
    await makeTeam(t.id);
    await makeTeam(t.id);
    await makeTeam(t.id);
    const res = await generate(admin, { tournamentId: t.id }).expect(201);
    await prisma.match.update({ where: { id: res.body.data[0].id }, data: { status: 'COMPLETED' } });

    await generate(admin, { tournamentId: t.id }).expect(409);
    expect(await prisma.match.count({ where: { tournamentId: t.id } })).toBe(3);
  });

  it('FIX-4: knockout with an odd number of teams is refused instead of dropping one', async () => {
    const t = await makeTournament('KNOCKOUT');
    await makeTeam(t.id);
    await makeTeam(t.id);
    await makeTeam(t.id);
    await generate(admin, { tournamentId: t.id }).expect(400);
    expect(await prisma.match.count({ where: { tournamentId: t.id } })).toBe(0);
  });

  it('FIX-5: input is validated and only admins can generate', async () => {
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await generate(player, { tournamentId: randomUUID() }).expect(403);
    await generate(admin, { tournamentId: 'not-a-uuid' }).expect(400);
    await generate(admin, { tournamentId: randomUUID(), surprise: true }).expect(400);
    await generate(admin, { tournamentId: randomUUID() }).expect(404);
  });
});
