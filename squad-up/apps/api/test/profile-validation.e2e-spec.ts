import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

// A 1x1 transparent PNG.
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('Profile validation (sign-up and profile edit)', () => {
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

  const newUser = async () => {
    const user = await createUser(prisma, { email: uniqueEmail('prof') });
    return { user, auth: `Bearer ${tokenFor(app, user)}` };
  };
  const put = (auth: string, body: object) =>
    http().put('/api/auth/me').set('Authorization', auth).send(body);

  // Register is rate limited to 10 per minute, so only a few sign-up calls are made here.
  const register = (extra: object, name = 'Valid Name') =>
    http().post('/api/auth/register').send({ name, email: uniqueEmail('reg'), password: PASSWORD, ...extra });

  it('PROF-1: letters in the phone number are rejected, at sign-up and on edit', async () => {
    const before = await prisma.user.count();
    await register({ phone: 'abcdefghij' }).expect(400);
    expect(await prisma.user.count()).toBe(before);

    const { auth } = await newUser();
    for (const phone of ['abcdefghij', '12', '+92 300 <b>', '1'.repeat(20)]) {
      await put(auth, { phone }).expect(400);
    }
    await put(auth, { phone: '+92 300-1234567' }).expect(200);
  });

  it('PROF-2: height, weight and jersey number must be in a sensible range', async () => {
    await register({ height: 1 }).expect(400);
    const { auth, user } = await newUser();
    for (const body of [
      { height: 1 }, { height: 99 }, { height: 251 }, { height: -5 }, { height: 'tall' },
      { weight: 1 }, { weight: 29 }, { weight: 201 }, { weight: -70 },
      { jerseyNumber: 0 }, { jerseyNumber: 100 }, { jerseyNumber: 7.5 },
    ]) {
      await put(auth, body).expect(400);
    }
    await put(auth, { height: 100, weight: 30, jerseyNumber: 1 }).expect(200);
    await put(auth, { height: 250, weight: 200, jerseyNumber: 99 }).expect(200);
    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect([row?.height, row?.weight, row?.jerseyNumber]).toEqual([250, 200, 99]);
  });

  it('PROF-3: the date of birth must be a real date, not in the future', async () => {
    await register({ dateOfBirth: '2999-01-01' }).expect(400);
    const { auth } = await newUser();
    for (const dateOfBirth of ['2999-01-01', '1800-01-01', 'not-a-date', '2000-02-31', '2000-13-01', 20000101]) {
      await put(auth, { dateOfBirth }).expect(400);
    }
    await put(auth, { dateOfBirth: '2000-01-01' }).expect(200);
    await put(auth, { dateOfBirth: '2000-02-29' }).expect(200);
  });

  it('PROF-4: names reject HTML, emoji and over-long text but allow real names', async () => {
    await register({}, '<b>x</b>').expect(400);
    const { auth } = await newUser();
    for (const name of ['<b>x</b>', '😀 Player', 'Bob123', 'x'.repeat(101), '   ', '']) {
      await put(auth, { name }).expect(400);
    }
    for (const name of ['Zoë O\'Brien-Smith', 'محمد علی', 'J. R. Khan']) {
      const res = await put(auth, { name }).expect(200);
      expect(res.body.data.name).toBe(name);
    }
  });

  it('PROF-5: free text rejects HTML and is length limited', async () => {
    const { auth } = await newUser();
    for (const body of [
      { bio: '<script>alert(1)</script>' },
      { bio: 'x'.repeat(501) },
      { city: '<img src=x>' },
      { city: 'x'.repeat(101) },
      { country: 'a>b' },
      { instagram: 'has space' },
      { facebook: '<b>' },
      { instagram: 'x'.repeat(101) },
    ]) {
      await put(auth, body).expect(400);
    }
    await put(auth, { bio: 'I play pivot. Left footed!', city: 'Lahore', instagram: '@ali_khan' }).expect(200);
  });

  it('PROF-6: photos must be small images or links, never SVG or scripts', async () => {
    const { auth } = await newUser();
    for (const photo of [
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'data:text/html;base64,PGgxPmhpPC9oMT4=',
      'javascript:alert(1)',
      'not a url',
      `data:image/png;base64,${'A'.repeat(800_000)}`,
    ]) {
      await put(auth, { photo }).expect(400);
    }
    await put(auth, { photo: TINY_PNG }).expect(200);
    await put(auth, { photo: 'https://example.com/me.jpg' }).expect(200);
  });

  it('PROF-7: position and foot must be known values, and the app\'s own position codes work', async () => {
    const { auth } = await newUser();
    await put(auth, { position: 'WIZARD' }).expect(400);
    await put(auth, { preferredFoot: 'MIDDLE' }).expect(400);
    for (const position of ['GK', 'FIXO', 'ALA_L', 'ALA_R', 'PIVOT', 'UNIVERSAL', 'GOALKEEPER']) {
      await put(auth, { position }).expect(200);
    }
    await put(auth, { preferredFoot: 'LEFT' }).expect(200);
  });

  it('PROF-8: a valid full sign-up works, and blank optional fields are stored as empty', async () => {
    // This is what the sign-up and profile pages send, including blank handles and a null photo.
    const res = await register({
      phone: '+92 300 1234567', photo: null, city: 'Lahore', dateOfBirth: '2000-01-01',
      preferredFoot: 'RIGHT', position: 'GK', height: 175, weight: 70, jerseyNumber: 10,
      bio: 'INTERMEDIATE futsal player with passion for the game.',
    }).expect(201);
    expect(res.body.user.phone).toBe('+923001234567');
    expect(res.body.user.password).toBeUndefined();

    const { auth, user } = await newUser();
    await put(auth, { phone: '+923001234567', instagram: '@ali', facebook: 'ali.khan' }).expect(200);
    await put(auth, { phone: '', instagram: '', facebook: '', bio: '  ' }).expect(200);
    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect([row?.phone, row?.instagram, row?.facebook, row?.bio]).toEqual([null, null, null, null]);
  });

  it('PROF-9: a rejected edit changes nothing, and unknown fields are still refused', async () => {
    const { auth, user } = await newUser();
    await put(auth, { name: 'Safe Name', height: 180 }).expect(200);
    await put(auth, { name: 'Another Name', height: 1 }).expect(400);
    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect([row?.name, row?.height]).toEqual(['Safe Name', 180]);
    await put(auth, { role: 'ADMIN' }).expect(400);
    await put(auth, { isVerified: true }).expect(400);
  });
});
