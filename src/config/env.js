import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  APP_NAME: z.string().trim().min(1).default('agent-monitoring'),

  HOST: z.string().trim().min(1).default('127.0.0.1'),

  PORT: z.coerce.number().int().min(1).max(65535).default(9100),

  DATABASE_PATH: z.string().trim().min(1).default('./data/monitoring.db'),

  COLLECTION_INTERVAL_SECONDS: z.coerce.number().int().min(5).max(3600).default(30),

  RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(7),

  CLEANUP_INTERVAL_SECONDS: z.coerce.number().int().min(60).max(86400).default(86400),

  DISK_PATH: z.string().trim().min(1).default('/'),

  NETWORK_INTERFACE: z.string().trim().min(1).default('auto'),

  AOI_SERVICE_NAME: z.string().trim().min(1).default('aoi-discord-bot.service'),

  MONITORING_API_TOKEN: z.string().regex(/^[a-f0-9]{64}$/i, {
    message: 'API token must be a 64-character hexadecimal string',
  }),
});

export function loadEnv(source = process.env) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);

    throw new Error(`Invalid environment configuration:\n${issues.join('\n')}`);
  }

  return Object.freeze({
    ...result.data,
    DATABASE_PATH: resolve(result.data.DATABASE_PATH),
    DISK_PATH: resolve(result.data.DISK_PATH),
  });
}
