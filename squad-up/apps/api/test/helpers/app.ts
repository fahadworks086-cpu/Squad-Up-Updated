import { PrismaService } from '../../src/prisma/prisma.service';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';

export async function createTestApp(): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const prisma = app.get(PrismaService);
  const dbs: any[] = await prisma.$queryRawUnsafe('PRAGMA database_list');
  if (!dbs.some((d) => String(d.file).endsWith('test.db'))) {
    await app.close();
    const shown = JSON.stringify(dbs, (_k, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    throw new Error(
      `Refusing to run: tests are not using test.db (${shown}). Run: pnpm --filter @squadup/api exec prisma generate`,
    );
  }
  return app;
}