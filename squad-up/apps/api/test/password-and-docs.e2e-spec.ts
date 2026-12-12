import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { uniqueEmail } from './helpers/users';

describe('Password rules and API docs', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  // Sign-up is limited to 10 calls a minute, and this file makes 5.
  const register = (email: string, password: string) =>
    request(app.getHttpServer()).post('/api/auth/register').send({ name: 'Pass Tester', email, password });

  it('PWD-1: blank or space-padded passwords are refused and no account is created', async () => {
    for (const password of ['        ', '\t\t\t\t\t\t\t\t', 'a       ', '     abc  ']) {
      const email = uniqueEmail('pwd');
      await register(email, password).expect(400);
      expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    }
  });

  it('PWD-2: normal passwords still work, including ones with spaces inside', async () => {
    const email = uniqueEmail('pwd');
    await register(email, 'correct horse battery').expect(201);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'correct horse battery' })
      .expect(200);
  });

  it('DOC-1: Swagger sends the login token for fixtures, matches and venues', () => {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder().addBearerAuth().build());
    const paths = Object.entries(doc.paths).filter(([p]) => /\/(fixtures|matches|venues)(\/|$)/.test(p));
    expect(paths.length).toBeGreaterThan(5);
    for (const [path, item] of paths) {
      for (const [method, op] of Object.entries(item as Record<string, any>)) {
        if (!op || typeof op !== 'object' || !('responses' in op)) continue;
        const secured = (op.security || []).some((s: object) => Object.keys(s).includes('bearer'));
        expect({ route: `${method.toUpperCase()} ${path}`, secured }).toEqual({ route: `${method.toUpperCase()} ${path}`, secured: true });
      }
    }
  });
});
