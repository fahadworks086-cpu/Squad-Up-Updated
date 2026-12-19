import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Players privacy and paging (PLY)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let viewer: any, other: any, admin: any;
  const get = (url: string, user: any) =>
    request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${tokenFor(app, user)}`);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    viewer = await createUser(prisma, { email: uniqueEmail('viewer'), name: 'Viewer One' });
    other = await createUser(prisma, { email: uniqueEmail('other'), name: 'Zzprivacy Other' });
    admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN', name: 'Admin One' });
    await prisma.user.update({ where: { id: other.id }, data: { phone: '+923001112233' } });
  });
  afterAll(async () => {
    await app?.close();
  });

  const find = (body: any, id: string) => (body.data as any[]).find((p) => p.id === id);

  it('PLY-1: a player does not see other players\' email, phone or date of birth', async () => {
    const list = (await get('/api/players?search=Zzprivacy', viewer).expect(200)).body;
    const row = find(list, other.id);
    expect(row).toBeDefined();
    for (const f of ['email', 'phone', 'dateOfBirth', 'isSuspended', 'totalPayments']) {
      expect(row).not.toHaveProperty(f);
    }
    const one = (await get(`/api/players/${other.id}`, viewer).expect(200)).body.data;
    for (const f of ['email', 'phone', 'dateOfBirth']) expect(one).not.toHaveProperty(f);
  });

  it('PLY-2: a player still sees their own details, and an admin sees everyone\'s', async () => {
    const mine = (await get(`/api/players/${viewer.id}`, viewer).expect(200)).body.data;
    expect(mine.email).toBe(viewer.email);
    const asAdmin = (await get(`/api/players/${other.id}`, admin).expect(200)).body.data;
    expect(asAdmin.email).toBe(other.email);
    expect(asAdmin.phone).toBe('+923001112233');
    const list = (await get('/api/players?search=Zzprivacy', admin).expect(200)).body;
    expect(find(list, other.id).email).toBe(other.email);
  });

  it('PLY-3: only admins can search by email or phone', async () => {
    const byEmail = (await get(`/api/players?search=${encodeURIComponent(other.email)}`, viewer).expect(200)).body;
    expect(find(byEmail, other.id)).toBeUndefined();
    const byPhone = (await get('/api/players?search=3001112233', viewer).expect(200)).body;
    expect(find(byPhone, other.id)).toBeUndefined();
    const adminByEmail = (await get(`/api/players?search=${encodeURIComponent(other.email)}`, admin).expect(200)).body;
    expect(find(adminByEmail, other.id)).toBeDefined();
  });

  it('PLY-4: page and limit are checked and capped', async () => {
    await get('/api/players?limit=abc', viewer).expect(400);
    await get('/api/players?page=1.5', viewer).expect(400);
    await get(`/api/players/${other.id}/matches?limit=abc`, viewer).expect(400);
    const big = (await get('/api/players?limit=999999', viewer).expect(200)).body;
    expect(big.limit).toBe(250);
    const neg = (await get('/api/players?page=-3&limit=0', viewer).expect(200)).body;
    expect(neg.page).toBe(1);
    expect(neg.limit).toBe(1);
    await get(`/api/players?search=${'a'.repeat(101)}`, viewer).expect(400);
  });

  it('PLY-5: missing data is null, not invented', async () => {
    const list = (await get('/api/players?search=Zzprivacy', viewer).expect(200)).body;
    const row = find(list, other.id);
    expect(row.stats.avgRating).toBeNull();
    expect(row.height).toBeNull();
    expect(row.weight).toBeNull();
    expect(row.city).toBeNull();
    expect(row.jerseyNumber).toBeNull();
    const stats = (await get(`/api/players/${other.id}/stats`, viewer).expect(200)).body.data;
    expect(stats.avgRating).toBeNull();
  });
});
