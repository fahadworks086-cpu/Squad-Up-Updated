import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import helmet from 'helmet';
import { assertProductionConfig, corsOrigin } from './common/cors';

async function bootstrap() {
  assertProductionConfig();

  // Behind a hosting proxy every request seems to come from the proxy. Set TRUST_PROXY_HOPS to the
  // number of proxies in front of the API (1 on Render) so rate limits use the real client address.
  const trustProxyHops = parseInt(process.env.TRUST_PROXY_HOPS || '0', 10);

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ 
      logger: true,
      trustProxy: trustProxyHops > 0 ? trustProxyHops : false,
      bodyLimit: 15 * 1024 * 1024 // 15MB limit for Base64 photos & receipts
    }),
  );

  // Global prefix
  app.setGlobalPrefix('api');

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
      crossOriginOpenerPolicy: false,
    }),
  );

  // CORS
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
  });

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global filters
  app.useGlobalFilters(new HttpExceptionFilter());

  // Swagger: off in production unless ENABLE_SWAGGER=true
  const swaggerEnabled =
    process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true';
  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('SquadUp API')
      .setDescription('Football/Futsal Tournament Management Platform API')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', 'Authentication endpoints')
      .addTag('communities', 'Community management')
      .addTag('tournaments', 'Tournament management')
      .addTag('teams', 'Team management')
      .addTag('players', 'Player management')
      .addTag('fixtures', 'Fixture generation and management')
      .addTag('venues', 'Venue management')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = parseInt(process.env.PORT || process.env.API_PORT || '3001', 10);
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 SquadUp API running on http://0.0.0.0:${port}/api`);
  if (swaggerEnabled) console.log(`📚 Swagger docs at http://0.0.0.0:${port}/api/docs`);
}

bootstrap();
