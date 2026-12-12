import { metricsSnapshotSchema } from '../schemas/metrics.schema.js';

export class MetricsRepository {
  constructor(database) {
    this.insertStatement = database.prepare(`
      INSERT INTO resource_metrics (
        collected_at,
        collection_duration_ms,
        cpu_usage_percent,
        cpu_cores,
        load_average_1m,
        memory_total_bytes,
        memory_used_bytes,
        memory_available_bytes,
        memory_usage_percent,
        swap_total_bytes,
        swap_used_bytes,
        swap_usage_percent,
        disk_total_bytes,
        disk_used_bytes,
        disk_available_bytes,
        disk_usage_percent,
        network_rx_bytes_per_second,
        network_tx_bytes_per_second,
        uptime_seconds,
        service_status,
        agent_memory_rss_bytes,
        snapshot_json
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `);

    this.latestStatement = database.prepare(`
      SELECT snapshot_json
      FROM resource_metrics
      ORDER BY collected_at DESC
      LIMIT 1
    `);

    this.historyStatement = database.prepare(`
      SELECT
        collected_at AS collectedAt,
        cpu_usage_percent AS cpuUsagePercent,
        memory_used_bytes AS memoryUsedBytes,
        memory_usage_percent AS memoryUsagePercent,
        swap_used_bytes AS swapUsedBytes,
        swap_usage_percent AS swapUsagePercent,
        disk_used_bytes AS diskUsedBytes,
        disk_usage_percent AS diskUsagePercent,
        network_rx_bytes_per_second AS networkRxBytesPerSecond,
        network_tx_bytes_per_second AS networkTxBytesPerSecond,
        agent_memory_rss_bytes AS agentMemoryRssBytes,
        service_status AS serviceStatus
      FROM resource_metrics
      WHERE collected_at BETWEEN ? AND ?
      ORDER BY collected_at ASC
      LIMIT ?
    `);

    this.aggregatedHistoryStatement = database.prepare(`
  SELECT
    collected_at - (collected_at % ?) AS collectedAt,

    COUNT(*) AS sampleCount,

    ROUND(AVG(cpu_usage_percent), 2) AS cpuUsagePercent,
    MAX(cpu_usage_percent) AS cpuMaxPercent,

    ROUND(AVG(memory_usage_percent), 2) AS memoryUsagePercent,
    MAX(memory_usage_percent) AS memoryMaxPercent,
    ROUND(AVG(memory_used_bytes)) AS memoryUsedBytes,

    ROUND(AVG(swap_usage_percent), 2) AS swapUsagePercent,
    ROUND(AVG(swap_used_bytes)) AS swapUsedBytes,

    ROUND(AVG(disk_usage_percent), 2) AS diskUsagePercent,
    MAX(disk_usage_percent) AS diskMaxPercent,
    ROUND(AVG(disk_used_bytes)) AS diskUsedBytes,

    ROUND(AVG(network_rx_bytes_per_second), 2)
      AS networkRxBytesPerSecond,

    ROUND(AVG(network_tx_bytes_per_second), 2)
      AS networkTxBytesPerSecond,

    ROUND(AVG(agent_memory_rss_bytes))
      AS agentMemoryRssBytes

  FROM resource_metrics

  WHERE collected_at BETWEEN ? AND ?

  GROUP BY collectedAt
  ORDER BY collectedAt ASC
`);

    this.deleteExpiredStatement = database.prepare(`
      DELETE FROM resource_metrics
      WHERE collected_at < ?
    `);

    this.countStatement = database.prepare(`
      SELECT COUNT(*) AS total
      FROM resource_metrics
    `);
  }

  insert(input) {
    const snapshot = metricsSnapshotSchema.parse(input);

    const result = this.insertStatement.run(
      snapshot.collectedAt,
      snapshot.collectionDurationMs,

      snapshot.cpu.usagePercent,
      snapshot.cpu.cores,
      snapshot.cpu.loadAverage.oneMinute,

      snapshot.memory.totalBytes,
      snapshot.memory.usedBytes,
      snapshot.memory.availableBytes,
      snapshot.memory.usagePercent,

      snapshot.swap.totalBytes,
      snapshot.swap.usedBytes,
      snapshot.swap.usagePercent,

      snapshot.disk.totalBytes,
      snapshot.disk.usedBytes,
      snapshot.disk.availableBytes,
      snapshot.disk.usagePercent,

      snapshot.network.receiveBytesPerSecond,
      snapshot.network.transmitBytesPerSecond,

      snapshot.system.uptimeSeconds,
      snapshot.service.status,
      snapshot.agent.memory.rssBytes,

      JSON.stringify(snapshot),
    );

    return Number(result.lastInsertRowid);
  }

  findLatest() {
    const row = this.latestStatement.get();

    if (!row) {
      return null;
    }

    return metricsSnapshotSchema.parse(JSON.parse(row.snapshot_json));
  }

  findHistory({ from, to, limit = 1000 }) {
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from) {
      throw new RangeError('Invalid historical metrics time range');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 5000) {
      throw new RangeError('History limit must be between 1 and 5000');
    }

    return this.historyStatement.all(from, to, limit);
  }

  deleteExpired(cutoff) {
    if (!Number.isSafeInteger(cutoff) || cutoff < 0) {
      throw new RangeError('Invalid retention cutoff timestamp');
    }

    const result = this.deleteExpiredStatement.run(cutoff);

    return Number(result.changes);
  }

  count() {
    const result = this.countStatement.get();

    return Number(result.total);
  }

  findAggregatedHistory({ from, to, bucketMs }) {
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from) {
      throw new RangeError('Invalid historical metrics time range');
    }

    if (to - from > 604800000) {
      throw new RangeError('Historical range cannot exceed seven days');
    }

    const allowedBuckets = [60000, 300000, 900000, 3600000];

    if (!allowedBuckets.includes(bucketMs)) {
      throw new RangeError('Invalid historical aggregation interval');
    }

    if (Math.ceil((to - from) / bucketMs) > 500) {
      throw new RangeError('Historical query exceeds the maximum number of buckets');
    }

    return this.aggregatedHistoryStatement.all(bucketMs, from, to);
  }
}
