import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, uniqueEmail } from './helpers/users';

// Each app instance allows 10 checks a minute: CHK-1 to CHK-3 use 4 + 4 + 1 of them.
describe('Early email check (sign-up step 1)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const check = (body: object) => request(app.getHttpServer()).post('/api/auth/check-email').send(body);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  it('CHK-1: says whether an email is taken, ignoring capital letters and spaces, without logging in', async () => {
    const email = uniqueEmail('taken');
    await createUser(prisma, { email });

    expect((await check({ email }).expect(200)).body).toEqual({ success: true, available: false });
    expect((await check({ email: email.toUpperCase() }).expect(200)).body.available).toBe(false);
    expect((await check({ email: `  ${email}  ` }).expect(200)).body.available).toBe(false);
    expect((await check({ email: uniqueEmail('free') }).expect(200)).body).toEqual({ success: true, available: true });
  });

  it('CHK-2: bad input is refused and nothing else is returned about the account', async () => {
    await check({}).expect(400);
    await check({ email: 'not-an-email' }).expect(400);
    await check({ email: uniqueEmail('x'), role: 'ADMIN' }).expect(400);

    const email = uniqueEmail('shape');
    await createUser(prisma, { email });
    const res = await check({ email }).expect(200);
    expect(Object.keys(res.body).sort()).toEqual(['available', 'success']);
  });

  it('CHK-3: the answer matches what sign-up does', async () => {
    const email = uniqueEmail('match');
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'Match Tester', email, password: 'correct horse battery' })
      .expect(201);
    expect((await check({ email }).expect(200)).body.available).toBe(false);
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'Match Tester', email, password: 'correct horse battery' })
      .expect(409);
  });
});

describe('Early email check rate limit', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp(); // a fresh app has fresh rate limit counters
  });
  afterAll(async () => {
    await app?.close();
  });

  it('CHK-4: after 10 checks in a minute the API answers 429', async () => {
    const send = () =>
      request(app.getHttpServer()).post('/api/auth/check-email').send({ email: uniqueEmail('rate') });
    for (let i = 0; i < 10; i++) await send().expect(200);
    await send().expect(429);
  });
});
