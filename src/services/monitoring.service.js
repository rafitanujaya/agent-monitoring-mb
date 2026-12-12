import { performance } from 'node:perf_hooks';
import { logger } from '../utils/logger.js';

const MILLISECONDS_PER_SECOND = 1000;
const MILLISECONDS_PER_DAY = 86400000;

export class MonitoringService {
  constructor({ collector, repository, env }) {
    this.collector = collector;
    this.repository = repository;

    this.collectionIntervalMs = env.COLLECTION_INTERVAL_SECONDS * MILLISECONDS_PER_SECOND;

    this.cleanupIntervalMs = env.CLEANUP_INTERVAL_SECONDS * MILLISECONDS_PER_SECOND;

    this.retentionMs = env.RETENTION_DAYS * MILLISECONDS_PER_DAY;

    this.running = false;
    this.timer = null;
    this.activeTask = null;
    this.nextCleanupAt = 0;

    this.lastCollectedAt = null;
    this.lastAttemptAt = null;
    this.lastErrorAt = null;
    this.consecutiveFailures = 0;
    this.totalCollections = 0;
    this.totalFailures = 0;
  }

  start() {
    if (this.running || this.activeTask) {
      return;
    }

    this.running = true;

    logger.info(
      {
        collectionIntervalMs: this.collectionIntervalMs,
        retentionDays: this.retentionMs / MILLISECONDS_PER_DAY,
        cleanupIntervalMs: this.cleanupIntervalMs,
      },
      'Resource monitoring started',
    );

    this.schedule(0);
  }

  schedule(delay) {
    if (!this.running) {
      return;
    }

    this.timer = setTimeout(() => {
      this.timer = null;
      this.run();
    }, delay);
  }

  run() {
    if (!this.running || this.activeTask) {
      return;
    }

    const startedAt = performance.now();

    this.activeTask = this.executeCycle().finally(() => {
      this.activeTask = null;

      if (!this.running) {
        return;
      }

      const elapsed = performance.now() - startedAt;

      const delay = Math.max(1000, this.collectionIntervalMs - elapsed);

      this.schedule(delay);
    });
  }

  async executeCycle() {
    this.lastAttemptAt = Date.now();

    try {
      const snapshot = await this.collector.collect();

      this.repository.insert(snapshot);

      this.lastCollectedAt = snapshot.collectedAt;
      this.consecutiveFailures = 0;
      this.totalCollections += 1;

      logger.debug(
        {
          collectedAt: snapshot.collectedAt,
          collectionDurationMs: snapshot.collectionDurationMs,
          totalCollections: this.totalCollections,
        },
        'Resource snapshot persisted',
      );
    } catch (error) {
      this.lastErrorAt = Date.now();
      this.consecutiveFailures += 1;
      this.totalFailures += 1;

      logger.error(
        {
          err: error,
          consecutiveFailures: this.consecutiveFailures,
        },
        'Resource collection failed',
      );
    }

    if (Date.now() >= this.nextCleanupAt) {
      this.cleanup();
    }
  }

  cleanup() {
    const cutoff = Math.max(0, Date.now() - this.retentionMs);

    try {
      const deleted = this.repository.deleteExpired(cutoff);

      this.nextCleanupAt = Date.now() + this.cleanupIntervalMs;

      logger.info(
        {
          deleted,
          cutoff: new Date(cutoff).toISOString(),
        },
        'Historical metrics cleanup completed',
      );
    } catch (error) {
      this.nextCleanupAt = Date.now() + 60000;

      logger.error({ err: error }, 'Historical metrics cleanup failed');
    }
  }

  getStatus() {
    return {
      running: this.running,
      collecting: this.activeTask !== null,
      collectionIntervalMs: this.collectionIntervalMs,
      lastCollectedAt: this.lastCollectedAt,
      lastAttemptAt: this.lastAttemptAt,
      lastErrorAt: this.lastErrorAt,
      consecutiveFailures: this.consecutiveFailures,
      totalCollections: this.totalCollections,
      totalFailures: this.totalFailures,
      nextCleanupAt: this.nextCleanupAt || null,
    };
  }

  async stop() {
    this.running = false;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.activeTask) {
      await this.activeTask;
    }

    logger.info('Resource monitoring stopped');
  }
}
