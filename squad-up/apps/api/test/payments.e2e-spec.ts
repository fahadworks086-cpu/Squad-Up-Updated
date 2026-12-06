import request from 'supertest';
import { randomUUID } from 'crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PaymentStatus } from '@squadup/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Payments access and state rules', () => {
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

  async function makePayment(owner: { id: string }, status: string = PaymentStatus.PENDING) {
    const tournament = await prisma.tournament.create({
      data: { name: 'Test Cup', startDate: new Date(), registrationDeadline: new Date(), entryFee: 1000 },
    });
    const team = await prisma.team.create({ data: { name: 'Test Team', captainId: owner.id } });
    await prisma.tournamentTeam.create({
      data: { tournamentId: tournament.id, teamId: team.id, status: 'PENDING' },
    });
    const payment = await prisma.payment.create({
      data: { userId: owner.id, tournamentId: tournament.id, teamId: team.id, amount: 1000, status },
    });
    return { tournament, team, payment };
  }

  it('PAY-10: only the owner and admins can read a payment (others get 404)', async () => {
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const other = await createUser(prisma, { email: uniqueEmail('other') });
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const { payment } = await makePayment(owner);

    await http().get(`/api/payments/${payment.id}`).set(auth(owner)).expect(200);
    await http().get(`/api/payments/${payment.id}`).set(auth(admin)).expect(200);
    await http().get(`/api/payments/${payment.id}`).set(auth(other)).expect(404);
    await http().get(`/api/payments/${payment.id}`).expect(401);
  });

  it('PAY-11: payment responses never include password hashes', async () => {
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const { payment } = await makePayment(owner);

    const one = await http().get(`/api/payments/${payment.id}`).set(auth(owner)).expect(200);
    const mine = await http().get('/api/payments/my').set(auth(owner)).expect(200);
    const all = await http().get('/api/payments').set(auth(admin)).expect(200);
    for (const res of [one, mine, all]) {
      expect(JSON.stringify(res.body)).not.toContain('"password"');
    }
  });

  it('PAY-12: nobody else can replace someone else\'s receipt', async () => {
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const other = await createUser(prisma, { email: uniqueEmail('other') });
    const { payment } = await makePayment(owner);

    await http()
      .patch(`/api/payments/${payment.id}/receipt`)
      .set(auth(other))
      .send({ receipt: 'data:image/png;base64,AAAA' })
      .expect(404);
    expect((await prisma.payment.findUnique({ where: { id: payment.id } }))?.receipt).toBeNull();

    await http()
      .patch(`/api/payments/${payment.id}/receipt`)
      .set(auth(owner))
      .send({ receipt: 'data:image/png;base64,AAAA' })
      .expect(200);
  });

  it('PAY-02: approving confirms the registration once; a second approval is refused (409)', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const { tournament, team, payment } = await makePayment(owner);

    await http().patch(`/api/payments/${payment.id}/approve`).set(auth(admin)).expect(200);
    await http().patch(`/api/payments/${payment.id}/approve`).set(auth(admin)).expect(409);

    expect((await prisma.tournament.findUnique({ where: { id: tournament.id } }))?.registeredTeams).toBe(1);
    const reg = await prisma.tournamentTeam.findUnique({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: team.id } },
    });
    expect(reg?.status).toBe('APPROVED');
  });

  it('PAY-13: a receipt cannot be changed after approval (409)', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const { payment } = await makePayment(owner, PaymentStatus.PAID);
    await http()
      .patch(`/api/payments/${payment.id}/receipt`)
      .set(auth(owner))
      .send({ receipt: 'data:image/png;base64,BBBB' })
      .expect(409);
    void admin;
  });

  it('PAY-03: refund and reject follow the payment status', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const superAdmin = await createUser(prisma, { email: uniqueEmail('super'), role: 'SUPER_ADMIN' });
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });

    const pending = (await makePayment(owner)).payment;
    await http().patch(`/api/payments/${pending.id}/refund`).set(auth(superAdmin)).expect(409);

    const paid = (await makePayment(owner, PaymentStatus.PAID)).payment;
    await http().patch(`/api/payments/${paid.id}/reject`).set(auth(admin)).expect(409);
    await http().patch(`/api/payments/${paid.id}/refund`).set(auth(admin)).expect(403);
    await http().patch(`/api/payments/${paid.id}/refund`).set(auth(superAdmin)).expect(200);
  });

  it('PAY-14: approving a payment that does not exist returns 404, not 500', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    await http().patch(`/api/payments/${randomUUID()}/approve`).set(auth(admin)).expect(404);
  });
});