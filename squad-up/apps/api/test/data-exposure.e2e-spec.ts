import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Data exposure and team verification', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const auth = (user: { id: string }) => ({ Authorization: `Bearer ${tokenFor(app, user)}` });

  let captain: { id: string; email: string; phone: string | null };
  let viewer: { id: string };
  let tournamentId: string;
  let teamId: string;
  let matchId: string;
  const captainPhone = '+923001234567';
  const invitedEmail = uniqueEmail('invited');

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);

    const c = await createUser(prisma, { email: uniqueEmail('captain') });
    await prisma.user.update({ where: { id: c.id }, data: { phone: captainPhone } });
    captain = { id: c.id, email: c.email!, phone: captainPhone };
    viewer = await createUser(prisma, { email: uniqueEmail('viewer') });

    const tournament = await prisma.tournament.create({
      data: {
        name: 'Exposure Cup',
        startDate: new Date(Date.now() + 30 * 86400000),
        registrationDeadline: new Date(Date.now() + 20 * 86400000),
        status: 'PUBLISHED',
      },
    });
    tournamentId = tournament.id;

    const team = await prisma.team.create({
      data: { name: 'Exposure FC', captainId: captain.id, playerCount: 2 },
    });
    teamId = team.id;
    const other = await prisma.team.create({
      data: { name: 'Other FC', captainId: viewer.id, playerCount: 1 },
    });

    const tp = await prisma.teamPlayer.create({
      data: { teamId, playerId: captain.id, playerName: 'Cap', playerEmail: invitedEmail },
    });
    await prisma.tournamentTeam.create({ data: { tournamentId, teamId, status: 'PENDING' } });

    const match = await prisma.match.create({
      data: {
        tournamentId,
        homeTeamId: team.id,
        awayTeamId: other.id,
        scheduledAt: new Date(),
        status: 'LIVE',
      },
    });
    matchId = match.id;
    await prisma.matchEvent.create({
      data: { matchId, teamId, teamPlayerId: tp.id, playerId: captain.id, type: 'GOAL', minute: 3 },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('EXP-1: match endpoints never contain password hashes or contact details', async () => {
    const list = await http().get('/api/matches').set(auth(viewer)).expect(200);
    const one = await http().get(`/api/matches/${matchId}`).set(auth(viewer)).expect(200);
    for (const body of [JSON.stringify(list.body), JSON.stringify(one.body)]) {
      expect(body).not.toContain('"password"');
      expect(body).not.toContain(captain.email);
      expect(body).not.toContain(invitedEmail);
      expect(body).not.toContain(captainPhone);
    }
    // The UI still needs names for the lineup and the event feed
    expect(JSON.stringify(one.body)).toContain('Cap');
  });

  it('EXP-2: the public tournament page hides captain email and phone', async () => {
    const res = await http().get(`/api/tournaments/${tournamentId}`).expect(200);
    const body = JSON.stringify(res.body);
    expect(body).toContain('Exposure FC');
    expect(body).not.toContain(captain.email);
    expect(body).not.toContain(captainPhone);
  });

  it('EXP-3: the public team page hides the captain phone', async () => {
    const res = await http().get(`/api/teams/${teamId}`).expect(200);
    expect(JSON.stringify(res.body)).not.toContain(captainPhone);
  });

  it('EXP-4: a captain cannot verify their own team (403), an admin can', async () => {
    await http()
      .put(`/api/teams/${teamId}`)
      .set(auth(captain))
      .send({ isVerified: true })
      .expect(403);
    expect((await prisma.team.findUnique({ where: { id: teamId } }))!.isVerified).toBe(false);

    // captains can still edit ordinary fields
    await http().put(`/api/teams/${teamId}`).set(auth(captain)).send({ city: 'Lahore' }).expect(200);

    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    await http().put(`/api/teams/${teamId}`).set(auth(admin)).send({ isVerified: true }).expect(200);
    expect((await prisma.team.findUnique({ where: { id: teamId } }))!.isVerified).toBe(true);
  });

  it('EXP-5: admins still see captain contact details on pending registrations', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin2'), role: 'ADMIN' });
    const res = await http()
      .get(`/api/tournaments/registrations/pending?tournamentId=${tournamentId}`)
      .set(auth(admin))
      .expect(200);
    expect(JSON.stringify(res.body)).toContain(captainPhone);
  });
});
