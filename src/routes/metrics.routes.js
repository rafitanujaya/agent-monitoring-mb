import { Router } from 'express';

import { HISTORY_RANGES, historyQuerySchema } from '../schemas/query.schema.js';

function resolveMonitoringStatus(snapshot, status) {
  if (!snapshot) {
    return 'initializing';
  }

  const ageMs = Math.max(0, Date.now() - snapshot.collectedAt);
  const staleThreshold = status.collectionIntervalMs * 3;

  if (ageMs > staleThreshold) {
    return 'stale';
  }

  const hasUnavailableMetrics =
    snapshot.cpu.usagePercent === null ||
    snapshot.network.receiveBytesPerSecond === null ||
    snapshot.network.transmitBytesPerSecond === null;

  if (!status.running || status.consecutiveFailures > 0 || hasUnavailableMetrics) {
    return 'degraded';
  }

  return 'healthy';
}

export function createMetricsRouter({ repository, monitoring, env }) {
  const router = Router();

  router.get('/latest', (_req, res) => {
    const snapshot = repository.findLatest();
    const monitoringStatus = monitoring.getStatus();

    const status = resolveMonitoringStatus(snapshot, monitoringStatus);

    const ageMs = snapshot ? Math.max(0, Date.now() - snapshot.collectedAt) : null;

    return res.status(snapshot ? 200 : 503).json({
      data: snapshot,

      meta: {
        status,
        ageMs,
        stale: status === 'stale',
        monitoring: monitoringStatus,
      },
    });
  });

  router.get('/history', (req, res) => {
    const result = historyQuerySchema.safeParse(req.query);

    if (!result.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid historical metrics query',
          details: result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
    }

    const { range } = result.data;
    const configuration = HISTORY_RANGES[range];

    const to = Date.now();
    const retentionMs = env.RETENTION_DAYS * 86400000;

    const from = Math.max(0, to - configuration.durationMs, to - retentionMs);

    const history = repository.findAggregatedHistory({
      from,
      to,
      bucketMs: configuration.bucketMs,
    });

    return res.status(200).json({
      data: history,

      meta: {
        range,
        from,
        to,
        bucketMs: configuration.bucketMs,
        points: history.length,
        retentionDays: env.RETENTION_DAYS,
        collectionIntervalMs: env.COLLECTION_INTERVAL_SECONDS * 1000,
      },
    });
  });

  return router;
}
