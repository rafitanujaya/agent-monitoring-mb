import { z } from 'zod';

const bytesSchema = z.number().int().nonnegative();
const durationSchema = z.number().int().nonnegative();
const percentageSchema = z.number().min(0).max(100);

const cpuSchema = z.object({
  model: z.string(),
  cores: z.number().int().positive(),
  usagePercent: percentageSchema.nullable(),
  loadAverage: z.object({
    oneMinute: z.number().nonnegative(),
    fiveMinutes: z.number().nonnegative(),
    fifteenMinutes: z.number().nonnegative(),
  }),
});

const memorySchema = z.object({
  totalBytes: bytesSchema.positive(),
  availableBytes: bytesSchema,
  usedBytes: bytesSchema,
  usagePercent: percentageSchema,
});

const swapSchema = z.object({
  enabled: z.boolean(),
  totalBytes: bytesSchema,
  freeBytes: bytesSchema,
  usedBytes: bytesSchema,
  usagePercent: percentageSchema,
});

const diskSchema = z.object({
  path: z.string(),
  totalBytes: bytesSchema.positive(),
  freeBytes: bytesSchema,
  availableBytes: bytesSchema,
  usedBytes: bytesSchema,
  reservedBytes: bytesSchema,
  usagePercent: percentageSchema,
});

const networkSchema = z.object({
  interface: z.string(),
  receiveTotalBytes: bytesSchema,
  transmitTotalBytes: bytesSchema,
  receiveBytesPerSecond: z.number().nonnegative().nullable(),
  transmitBytesPerSecond: z.number().nonnegative().nullable(),
});

const systemSchema = z.object({
  hostname: z.string(),
  platform: z.string(),
  architecture: z.string(),
  operatingSystem: z.string(),
  kernelVersion: z.string(),
  uptimeSeconds: durationSchema,
});

const serviceSchema = z.object({
  name: z.string(),
  status: z.enum(['running', 'stopped', 'failed', 'starting', 'stopping', 'not_found', 'unknown']),
  activeState: z.string().nullable(),
  subState: z.string().nullable(),
  pid: z.number().int().positive().nullable(),
});

const agentSchema = z.object({
  pid: z.number().int().positive(),
  runtime: z.string(),
  uptimeSeconds: durationSchema,
  memory: z.object({
    rssBytes: bytesSchema,
    heapUsedBytes: bytesSchema,
    heapTotalBytes: bytesSchema,
  }),
});

export const metricsSnapshotSchema = z.object({
  collectedAt: z.number().int().positive(),
  collectionDurationMs: z.number().nonnegative(),
  cpu: cpuSchema,
  memory: memorySchema,
  swap: swapSchema,
  disk: diskSchema,
  network: networkSchema,
  system: systemSchema,
  service: serviceSchema,
  agent: agentSchema,
});
