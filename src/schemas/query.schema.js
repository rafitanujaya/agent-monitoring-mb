import { z } from 'zod';

export const historyQuerySchema = z
  .object({
    range: z.enum(['1h', '6h', '24h', '7d']).default('1h'),
  })
  .strict();

export const HISTORY_RANGES = Object.freeze({
  '1h': Object.freeze({
    durationMs: 3600000,
    bucketMs: 60000,
  }),

  '6h': Object.freeze({
    durationMs: 21600000,
    bucketMs: 300000,
  }),

  '24h': Object.freeze({
    durationMs: 86400000,
    bucketMs: 900000,
  }),

  '7d': Object.freeze({
    durationMs: 604800000,
    bucketMs: 3600000,
  }),
});
