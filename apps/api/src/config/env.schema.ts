import { z } from 'zod';

const optionalUrl = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.string().url().optional(),
);

const optionalString = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.string().optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),

  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  BOOKING_HMAC_SECRET: z.string().min(16),

  UPSTASH_REDIS_URL: optionalUrl,
  UPSTASH_REDIS_TOKEN: optionalString,

  MPESA_CONSUMER_KEY: optionalString,
  MPESA_CONSUMER_SECRET: optionalString,
  MPESA_PASSKEY: optionalString,
  MPESA_SHORTCODE: z.string().default('174379'),
  MPESA_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  MPESA_CALLBACK_URL: optionalUrl,

  CLERK_SECRET_KEY: optionalString,
  CLERK_PUBLISHABLE_KEY: optionalString,
  CLERK_WEBHOOK_SECRET: optionalString,

  JWT_SECRET: z.string().min(16),
  MESSAGE_ENCRYPTION_KEY: z.string().length(64),
  MEILI_HOST: optionalUrl,
  OTEL_EXPORTER_OTLP_ENDPOINT: optionalUrl,
  MEILI_MASTER_KEY: optionalString,
  JWT_EXPIRES_IN: z.string().default('1h'),

  // Pilot-only superadmin credentials
  SUPERADMIN_EMAIL: optionalString,
  SUPERADMIN_PASSWORD: optionalString,

  // Attendant default PIN for pilot
  ATTENDANT_DEFAULT_PIN: z.string().length(4).default('0000'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${issues}`);
  }

  // validateEnv returns a replacement for process.env ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â keys not in the schema are stripped.
  // Preserve any existing keys so runtime-only vars (like SUPERADMIN_*) survive.
  return { ...config, ...parsed.data } as Env;
}