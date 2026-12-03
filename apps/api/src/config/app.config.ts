import { registerAs } from '@nestjs/config';
import type { Env } from './env.schema';

export const appConfig = registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV as Env['NODE_ENV'],
  port: Number(process.env.PORT ?? 3001),
  isProduction: process.env.NODE_ENV === 'production',
}));