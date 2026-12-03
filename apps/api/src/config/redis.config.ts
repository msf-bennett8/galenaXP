import { registerAs } from '@nestjs/config';

export const redisConfig = registerAs('redis', () => {
  const url = process.env.UPSTASH_REDIS_URL?.trim() || undefined;
  const token = process.env.UPSTASH_REDIS_TOKEN?.trim() || undefined;
  return {
    url,
    token,
    enabled: Boolean(url && token),
  };
});