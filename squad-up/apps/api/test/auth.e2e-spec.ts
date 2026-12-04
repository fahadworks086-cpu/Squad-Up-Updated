import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

describe('Auth and permissions (baseline)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  it('AUTH-03: /auth/me without a token returns 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('PERM-01: a player cannot approve payments (403)', async () => {
    const player = await createUser(prisma, { email: uniqueEmail('player') });
    await request(app.getHttpServer())
      .patch('/api/payments/some-id/approve')
      .set('Authorization', `Bearer ${tokenFor(player)}`)
      .expect(403);
  });

  // KNOWN BUGS: these pass today ONLY because the bug exists (it.failing).
  // After the auth fix they will report "unexpectedly passing": remove `.failing`.
  it.failing('AUTH-10: a made-up token is rejected (401)', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  it.failing('AUTH-12: the token "admin" gives no admin access', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/payments/some-id/approve')
      .set('Authorization', 'Bearer admin');
    expect([401, 403]).toContain(res.status);
  });

  it.failing('AUTH-22: /auth/me does not return the password hash', async () => {
    const user = await createUser(prisma, { email: uniqueEmail('player') });
    const res = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor(user)}`)
      .expect(200);
    expect(res.body.data.password).toBeUndefined();
  });
});