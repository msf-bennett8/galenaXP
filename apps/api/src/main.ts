import 'reflect-metadata';
import { initTelemetry } from './shared/telemetry/otel';
import { initSentry } from './shared/telemetry/sentry';
initTelemetry();
initSentry();
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      // rawBody: true preserves the exact request body bytes for webhook
      // signature verification (Svix / Clerk). Do not remove — Clerk will fail.
      // @ts-expect-error Fastify rawBody option is accepted by Nest at runtime
      rawBody: true,
      logger: {
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
        redact: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.body.password',
          'req.body.token',
          'req.body.phoneNumber',
          'req.body.mpesaReceipt',
        ],
      },
      trustProxy: true,
    }),
  );

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: process.env.NODE_ENV === 'production'
      ? ['https://galena-xp.vercel.app', 'https://galenaxp.studio.dev']
      : true,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');

  Logger.log(`API listening on http://0.0.0.0:${port}`, 'Bootstrap');
}

bootstrap();