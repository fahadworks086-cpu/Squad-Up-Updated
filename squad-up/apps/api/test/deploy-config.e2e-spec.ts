import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { assertProductionConfig, corsOrigin, isOriginAllowed, parseOrigins } from '../src/common/cors';
import { createTestApp } from './helpers/app';

describe('Deployment configuration', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app?.close();
  });

  it('DEP-1: the health check is public and reports the database as ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('DEP-2: in production only the listed origins are allowed, and * is ignored', () => {
    const prod = { NODE_ENV: 'production', CORS_ORIGINS: 'https://app.example.com, https://admin.example.com/ ,*' } as NodeJS.ProcessEnv;
    expect(parseOrigins(prod.CORS_ORIGINS)).toEqual(['https://app.example.com', 'https://admin.example.com', '*']);
    expect(isOriginAllowed('https://app.example.com', prod)).toBe(true);
    expect(isOriginAllowed('https://admin.example.com', prod)).toBe(true);
    expect(isOriginAllowed('https://evil.example.com', prod)).toBe(false);
    expect(isOriginAllowed('null', prod)).toBe(false);
    // no Origin header: not a cross-site browser request
    expect(isOriginAllowed(undefined, prod)).toBe(true);
  });

  it('DEP-3: outside production every origin is allowed, so local development is unchanged', () => {
    expect(isOriginAllowed('http://localhost:5173', { NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(true);
    expect(isOriginAllowed('http://anything.test', { NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBe(true);
  });

  it('DEP-4: the server refuses to start in production without a safe CORS_ORIGINS', () => {
    const env = (CORS_ORIGINS?: string) => ({ NODE_ENV: 'production', CORS_ORIGINS }) as NodeJS.ProcessEnv;
    expect(() => assertProductionConfig(env(undefined))).toThrow(/CORS_ORIGINS/);
    expect(() => assertProductionConfig(env(''))).toThrow(/CORS_ORIGINS/);
    expect(() => assertProductionConfig(env('*'))).toThrow(/\*/);
    expect(() => assertProductionConfig(env('https://app.example.com, *'))).toThrow(/\*/);
    expect(() => assertProductionConfig(env('https://app.example.com'))).not.toThrow();
    expect(() => assertProductionConfig({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).not.toThrow();
  });

  it('DEP-5: the origin callback answers allow or deny without throwing', () => {
    const results: Array<boolean | undefined> = [];
    const old = { ...process.env };
    process.env.NODE_ENV = 'production';
    process.env.CORS_ORIGINS = 'https://app.example.com';
    try {
      corsOrigin('https://app.example.com', (_e, allow) => results.push(allow));
      corsOrigin('https://evil.example.com', (_e, allow) => results.push(allow));
    } finally {
      process.env.NODE_ENV = old.NODE_ENV;
      if (old.CORS_ORIGINS === undefined) delete process.env.CORS_ORIGINS;
      else process.env.CORS_ORIGINS = old.CORS_ORIGINS;
    }
    expect(results).toEqual([true, false]);
  });
});
