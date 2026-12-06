import request from 'supertest';
import { randomUUID } from 'crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Creating payments', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const auth = (user: { id: string }) => ({ Authorization: `Bearer ${tokenFor(app, user)}` });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  async function setup(captain: { id: string }, entryFee = 1000) {
    const tournament = await prisma.tournament.create({
      data: { name: 'Fee Cup', startDate: new Date(), registrationDeadline: new Date(), entryFee },
    });
    const team = await prisma.team.create({ data: { name: 'Fee Team', captainId: captain.id } });
    return { tournament, team };
  }
  const body = (t: { id: string }, tm: { id: string }, extra: object = {}) => ({
    tournamentId: t.id,
    teamId: tm.id,
    method: 'BANK_TRANSFER',
    ...extra,
  });

  it('PAY-20: the captain can pay, and the amount comes from the tournament', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const { tournament, team } = await setup(captain);
    const res = await http().post('/api/payments').set(auth(captain)).send(body(tournament, team)).expect(201);
    expect(res.body.data.amount).toBe(1000);
    expect(res.body.data.status).toBe('PENDING');
    expect(JSON.stringify(res.body)).not.toContain('"password"');
  });

  it('PAY-21: a client cannot pick a different amount (400)', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const { tournament, team } = await setup(captain);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { amount: 1 })).expect(400);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { amount: -5 })).expect(400);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { amount: 1000 })).expect(201);
  });

  it('PAY-22: only the captain (or an admin) can pay for a team (403)', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const stranger = await createUser(prisma, { email: uniqueEmail('stranger') });
    const { tournament, team } = await setup(captain);
    await http().post('/api/payments').set(auth(stranger)).send(body(tournament, team)).expect(403);
    await http().post('/api/payments').send(body(tournament, team)).expect(401);
  });

  it('PAY-23: a team cannot pay twice, but can try again after a rejection', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const { tournament, team } = await setup(captain);

    const first = await http().post('/api/payments').set(auth(captain)).send(body(tournament, team)).expect(201);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team)).expect(409);

    await http().patch(`/api/payments/${first.body.data.id}/reject`).set(auth(admin)).expect(200);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team)).expect(201);
  });

  it('PAY-24: invalid method, ids and amounts are rejected (400)', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const { tournament, team } = await setup(captain);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { method: 'BITCOIN' })).expect(400);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { teamId: 'abc' })).expect(400);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { status: 'PAID' })).expect(400);
  });

  it('PAY-25: a free tournament takes no payment (400)', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const { tournament, team } = await setup(captain, 0);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team)).expect(400);
  });

  it('PAY-26: an admin can record a payment, and it belongs to the captain', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const { tournament, team } = await setup(captain);
    const res = await http()
      .post('/api/payments')
      .set(auth(admin))
      .send(body(tournament, team, { method: 'CASH' }))
      .expect(201);
    const saved = await prisma.payment.findUnique({ where: { id: res.body.data.id } });
    expect(saved?.userId).toBe(captain.id);
  });

  it('PAY-27: an unknown tournament or team returns 404', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('captain') });
    const { tournament, team } = await setup(captain);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { teamId: randomUUID() })).expect(404);
    await http().post('/api/payments').set(auth(captain)).send(body(tournament, team, { tournamentId: randomUUID() })).expect(404);
  });
});