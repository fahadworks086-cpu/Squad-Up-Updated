import request from 'supertest';
import { randomUUID } from 'crypto';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Players and referees permissions', () => {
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

  it('PERM-10: anonymous callers cannot list players or read a player (401)', async () => {
    const victim = await createUser(prisma, { email: uniqueEmail('victim') });
    await http().get('/api/players').expect(401);
    await http().get(`/api/players/${victim.id}`).expect(401);
  });

  it('PERM-11: anonymous callers cannot verify or change a player (401)', async () => {
    const victim = await createUser(prisma, { email: uniqueEmail('victim') });
    await http().patch(`/api/players/${victim.id}/toggle-verify`).expect(401);
    await http()
      .patch(`/api/players/${victim.id}/admin-update`)
      .send({ role: 'SUPER_ADMIN' })
      .expect(401);
    const after = await prisma.user.findUnique({ where: { id: victim.id } });
    expect(after?.role).toBe('PLAYER');
    expect(after?.isVerified).toBe(false);
  });

  it('PERM-12: a player cannot use the admin player routes (403)', async () => {
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http().patch(`/api/players/${player.id}/toggle-verify`).set(auth(player)).expect(403);
    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(player))
      .send({ role: 'SUPER_ADMIN' })
      .expect(403);
    const after = await prisma.user.findUnique({ where: { id: player.id } });
    expect(after?.role).toBe('PLAYER');
  });

  it('PERM-13: an admin can verify a player', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http().patch(`/api/players/${player.id}/toggle-verify`).set(auth(admin)).expect(200);
    const after = await prisma.user.findUnique({ where: { id: player.id } });
    expect(after?.isVerified).toBe(true);
  });

  it('PERM-14: an admin cannot make anyone an admin or touch admin accounts (403)', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    const superAdmin = await createUser(prisma, { email: uniqueEmail('super'), role: 'SUPER_ADMIN' });

    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(admin))
      .send({ role: 'SUPER_ADMIN' })
      .expect(403);
    await http()
      .patch(`/api/players/${superAdmin.id}/admin-update`)
      .set(auth(admin))
      .send({ isSuspended: true })
      .expect(403);
    await http()
      .patch(`/api/players/${admin.id}/admin-update`)
      .set(auth(admin))
      .send({ role: 'SUPER_ADMIN' })
      .expect(403);

    expect((await prisma.user.findUnique({ where: { id: player.id } }))?.role).toBe('PLAYER');
    expect((await prisma.user.findUnique({ where: { id: superAdmin.id } }))?.isSuspended).toBe(false);
  });

  it('PERM-15: an admin can suspend a normal player', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(admin))
      .send({ isSuspended: true })
      .expect(200);
    expect((await prisma.user.findUnique({ where: { id: player.id } }))?.isSuspended).toBe(true);
  });

  it('PERM-16: only a super admin can grant the admin role', async () => {
    const superAdmin = await createUser(prisma, { email: uniqueEmail('super'), role: 'SUPER_ADMIN' });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(superAdmin))
      .send({ role: 'ADMIN' })
      .expect(200);
    expect((await prisma.user.findUnique({ where: { id: player.id } }))?.role).toBe('ADMIN');
  });

  it('PERM-17: invalid roles and unknown fields are rejected (400)', async () => {
    const superAdmin = await createUser(prisma, { email: uniqueEmail('super'), role: 'SUPER_ADMIN' });
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(superAdmin))
      .send({ role: 'GOD' })
      .expect(400);
    await http()
      .patch(`/api/players/${player.id}/admin-update`)
      .set(auth(superAdmin))
      .send({ password: 'x' })
      .expect(400);
  });

  it('PERM-18: player responses never include password hashes', async () => {
    const viewer = await createUser(prisma, { email: uniqueEmail('viewer') });
    const other = await createUser(prisma, { email: uniqueEmail('other') });
    const list = await http().get('/api/players').set(auth(viewer)).expect(200);
    const one = await http().get(`/api/players/${other.id}`).set(auth(viewer)).expect(200);
    expect(JSON.stringify(list.body)).not.toContain('"password"');
    expect(JSON.stringify(one.body)).not.toContain('"password"');
  });

  it('PERM-19: referee routes need a login, and writes need an admin', async () => {
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http().get('/api/referees').expect(401);
    await http().get('/api/referees').set(auth(player)).expect(200);
    await http().post('/api/referees').set(auth(player)).send({}).expect(403);
    await http().delete(`/api/referees/${randomUUID()}`).set(auth(player)).expect(403);
  });
});