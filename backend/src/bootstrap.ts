import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config/config.js';

export async function createApp(config: AppConfig): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config), { logger: ['error', 'warn', 'log'], bodyParser: false });
  app.useBodyParser('json', { limit: '16kb' });
  // Trust X-Forwarded-For only from local/Docker-network proxies (Caddy), so rate limits see real client IPs.
  app.set('trust proxy', process.env.TRUST_PROXY ?? 'loopback, uniquelocal');
  app.use(helmet());
  app.enableCors({ origin: true, methods: ['GET', 'POST', 'PUT', 'DELETE'] });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  return app;
}
