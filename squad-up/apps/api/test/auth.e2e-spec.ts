import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Auth and permissions', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const PASSWORD = 'Passw0rd!test';

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  it('AUTH-03: /auth/me without a token returns 401', async () => {
    await http().get('/api/auth/me').expect(401);
  });

  it('AUTH-10: a made-up token is rejected (401)', async () => {
    await http().get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token').expect(401);
  });

  it('AUTH-12: the token "admin" is rejected and creates no user', async () => {
    const before = await prisma.user.count();
    await http().get('/api/auth/me').set('Authorization', 'Bearer admin').expect(401);
    await http()
      .patch('/api/payments/some-id/approve')
      .set('Authorization', 'Bearer admin')
      .expect(401);
    expect(await prisma.user.count()).toBe(before);
  });

  it('AUTH-21: a user email used as a token is rejected', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    await http().get('/api/auth/me').set('Authorization', `Bearer ${user.email}`).expect(401);
  });

  it('AUTH-22: /auth/me returns the profile without the password hash', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    const res = await http()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor(app, user)}`)
      .expect(200);
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.password).toBeUndefined();
  });

  it('PERM-01: a player cannot approve payments (403)', async () => {
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await http()
      .patch('/api/payments/some-id/approve')
      .set('Authorization', `Bearer ${tokenFor(app, player)}`)
      .expect(403);
  });

  it('PERM-02: an admin passes the role check on payments', async () => {
    const admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    const res = await http()
      .patch('/api/payments/some-id/approve')
      .set('Authorization', `Bearer ${tokenFor(app, admin)}`);
    expect([401, 403]).not.toContain(res.status);
  });

  it('AUTH-01: login with the right password returns a token and no hash', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('login') });
    const res = await http()
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD })
      .expect(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.password).toBeUndefined();
  });

  it('AUTH-02/05: wrong password and unknown email give the same 401', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('login') });
    const wrong = await http()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
    const unknown = await http()
      .post('/api/auth/login')
      .send({ email: uniqueEmail('nobody'), password: 'wrong-password' })
      .expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('AUTH-13: a password-less account cannot log in', async () => {
    const email = uniqueEmail('nopass');
    await prisma.user.create({ data: { email, name: 'No Pass', password: '', role: 'PLAYER' } });
    await http().post('/api/auth/login').send({ email, password: 'anything-at-all' }).expect(401);
  });

  it('AUTH-08: register works and returns no password hash', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ name: 'New Player', email: uniqueEmail('reg'), password: PASSWORD })
      .expect(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.role).toBe('PLAYER');
    expect(res.body.user.password).toBeUndefined();
  });

  it('AUTH-10: duplicate email is rejected, even in a different case', async () => {
    const email = uniqueEmail('dup');
    await http().post('/api/auth/register').send({ name: 'A', email, password: PASSWORD }).expect(201);
    await http()
      .post('/api/auth/register')
      .send({ name: 'B', email: email.toUpperCase(), password: PASSWORD })
      .expect(409);
  });

  it('AUTH-11: a weak password is rejected', async () => {
    await http()
      .post('/api/auth/register')
      .send({ name: 'Weak', email: uniqueEmail('weak'), password: 'abc' })
      .expect(400);
  });

  it('AUTH-23: an admin@ email gets no admin access', async () => {
    const email = `admin@qa-${Date.now()}.test.squadup`;
    const res = await http()
      .post('/api/auth/register')
      .send({ name: 'Fake Admin', email, password: PASSWORD })
      .expect(201);
    expect(res.body.user.role).toBe('PLAYER');
    await http()
      .patch('/api/payments/some-id/approve')
      .set('Authorization', `Bearer ${res.body.token}`)
      .expect(403);
  });

  it('AUTH-28: registration cannot set a role', async () => {
    await http()
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: uniqueEmail('sneaky'), password: PASSWORD, role: 'SUPER_ADMIN' })
      .expect(400);
  });

  it('AUTH-29: a suspended user cannot log in or use an old token', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('susp') });
    const token = tokenFor(app, user);
    await prisma.user.update({ where: { id: user.id }, data: { isSuspended: true } });
    await http().post('/api/auth/login').send({ email: user.email, password: PASSWORD }).expect(403);
    await http().get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(403);
  });
});