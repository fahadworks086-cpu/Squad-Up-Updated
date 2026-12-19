import request from 'supertest';
import { randomUUID } from 'crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

// The app allows 100 requests a minute per client, so each test keeps its calls small.
describe('Input limits: venues, referees, analytics (LIM)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: any, player: any;
  const as = (user: any) => ({ Authorization: `Bearer ${tokenFor(app, user)}` });
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    player = await createUser(prisma, { email: uniqueEmail('player') });
  });
  afterAll(async () => {
    await app?.close();
  });

  const goodVenue = { name: 'Arena One', address: '1 Main Road', price: 3000, capacity: 20 };

  it('LIM-1: venue input is checked', async () => {
    const post = (body: object) => http().post('/api/venues').set(as(admin)).send(body);
    await post({ ...goodVenue, price: -5 }).expect(400);
    await post({ ...goodVenue, price: 1_000_001 }).expect(400);
    await post({ ...goodVenue, name: 'x'.repeat(101) }).expect(400);
    await post({ ...goodVenue, photos: ['a', 'b', 'c', 'd', 'e', 'f'] }).expect(400);
    await post({ ...goodVenue, photos: ['x'.repeat(200_001)] }).expect(400);
    await post({ ...goodVenue, mapUrl: 'javascript:alert(1)' }).expect(400);
    await post({ ...goodVenue, capacity: 1.5 }).expect(400);
    await post({ ...goodVenue, communityId: 'not-a-uuid' }).expect(400);
    await post({ ...goodVenue, availableTimes: { note: 'x'.repeat(6000) } }).expect(400);
    const ok = await post({
      ...goodVenue,
      mapUrl: 'https://maps.example.com/p/1',
      photos: ['https://img.example.com/1.jpg'],
      availableTimes: { mon: ['18:00-22:00'] },
    }).expect(201);
    expect(ok.body.data.name).toBe('Arena One');
  });

  it('LIM-2: a null or bad id on a venue update gives a clean 400, not a 500', async () => {
    const created = (await http().post('/api/venues').set(as(admin)).send(goodVenue).expect(201)).body.data;
    const upd = await http().put(`/api/venues/${created.id}`).set(as(admin)).send({ name: null, price: null }).expect(200);
    expect(upd.body.data.name).toBe('Arena One');
    expect(upd.body.data.price).toBe(3000);
    await http().put(`/api/venues/${created.id}`).set(as(admin)).send({ price: 'free' }).expect(400);
    await http().get('/api/venues/not-a-uuid').set(as(admin)).expect(400);
    await http().get(`/api/venues/${randomUUID()}`).set(as(admin)).expect(404);
  });

  it('LIM-3: referee input is checked', async () => {
    const post = (body: object) => http().post('/api/referees').set(as(admin)).send(body);
    await post({ userId: 'abc' }).expect(400);
    await post({ userId: null }).expect(400);
    await post({ userId: 'x'.repeat(300) }).expect(400);
    await post({ userId: randomUUID(), rating: 999 }).expect(400);
    await post({ userId: randomUUID(), matchesOfficiated: -1 }).expect(400);
    await post({ userId: randomUUID() }).expect(404);
  });

  it('LIM-4: adding a referee gives the REFEREE role, removing one takes it back', async () => {
    const person = await createUser(prisma, { email: uniqueEmail('future-ref') });
    const made = await http().post('/api/referees').set(as(admin)).send({ userId: person.id }).expect(201);
    expect((await prisma.user.findUnique({ where: { id: person.id } }))!.role).toBe('REFEREE');
    await http().delete(`/api/referees/${made.body.data.id}`).set(as(admin)).expect(204);
    expect((await prisma.user.findUnique({ where: { id: person.id } }))!.role).toBe('PLAYER');

    // An admin who is made a referee keeps the admin role.
    const boss = await createUser(prisma, { email: uniqueEmail('boss'), role: 'ADMIN' });
    const bossRef = await http().post('/api/referees').set(as(admin)).send({ userId: boss.id }).expect(201);
    expect((await prisma.user.findUnique({ where: { id: boss.id } }))!.role).toBe('ADMIN');
    await http().delete(`/api/referees/${bossRef.body.data.id}`).set(as(admin)).expect(204);
    expect((await prisma.user.findUnique({ where: { id: boss.id } }))!.role).toBe('ADMIN');
  });

  it('LIM-5: a referee given by email is matched ignoring capital letters', async () => {
    const person = await createUser(prisma, { email: uniqueEmail('mixed') });
    const res = await http().post('/api/referees').set(as(admin)).send({ userId: person.email.toUpperCase() }).expect(201);
    expect(res.body.data.userId).toBe(person.id);
  });

  it('LIM-6: only admins see a referee\'s email', async () => {
    const person = await createUser(prisma, { email: uniqueEmail('ref-priv') });
    const made = (await http().post('/api/referees').set(as(admin)).send({ userId: person.id }).expect(201)).body.data;
    const asPlayer = (await http().get(`/api/referees/${made.id}`).set(as(player)).expect(200)).body.data;
    expect(asPlayer.user).not.toHaveProperty('email');
    expect(asPlayer.user.name).toBeDefined();
    const asAdmin = (await http().get(`/api/referees/${made.id}`).set(as(admin)).expect(200)).body.data;
    expect(asAdmin.user.email).toBe(person.email);
  });

  it('LIM-7: top scorers limit is checked and capped', async () => {
    await http().get('/api/analytics/top-scorers?limit=abc').set(as(player)).expect(400);
    await http().get('/api/analytics/top-scorers?limit=-1').set(as(player)).expect(400);
    await http().get('/api/analytics/top-scorers?limit=0').set(as(player)).expect(200);
    const big = await http().get('/api/analytics/top-scorers?limit=999999').set(as(player)).expect(200);
    expect(big.body.data.length).toBeLessThanOrEqual(50);
    for (const row of big.body.data) {
      expect(Object.keys(row).sort()).toEqual(['goals', 'id', 'player', 'team']);
      expect(Object.keys(row.player)).toEqual(['name']);
    }
  });

  it('LIM-8: the admin dashboard still loads and is admin only', async () => {
    await http().get('/api/analytics/dashboard').set(as(player)).expect(403);
    const res = await http().get('/api/analytics/dashboard').set(as(admin)).expect(200);
    expect(typeof res.body.data.pendingRegistrationsCount).toBe('number');
    expect(res.body.data.pendingRegistrations.length).toBe(res.body.data.pendingRegistrationsCount > 200 ? 200 : res.body.data.pendingRegistrationsCount);
    expect(typeof res.body.data.revenue).toBe('number');
  });
});
