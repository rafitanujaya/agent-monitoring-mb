import { performance } from 'node:perf_hooks';

import { collectCpu } from '../collectors/cpu.js';
import { collectMemory } from '../collectors/memory.js';
import { collectDisk } from '../collectors/disk.js';
import { collectNetwork } from '../collectors/network.js';
import { collectSystem, collectAgent } from '../collectors/system.js';
import { collectService } from '../collectors/service.js';

import { metricsSnapshotSchema } from '../schemas/metrics.schema.js';
import { roundNumber } from '../utils/metrics.js';
import { logger } from '../utils/logger.js';

export class CollectorService {
  constructor(env) {
    this.env = env;
  }

  async collect() {
    const startedAt = performance.now();

    logger.debug('Collecting system resource metrics');

    const [cpu, memoryResult, disk, network, system, service] = await Promise.all([
      collectCpu(),
      collectMemory(),
      collectDisk(this.env.DISK_PATH),
      collectNetwork(this.env.NETWORK_INTERFACE),
      collectSystem(),
      collectService(this.env.AOI_SERVICE_NAME),
    ]);

    const snapshot = metricsSnapshotSchema.parse({
      collectedAt: Date.now(),
      collectionDurationMs: roundNumber(performance.now() - startedAt),
      cpu,
      memory: memoryResult.memory,
      swap: memoryResult.swap,
      disk,
      network,
      system,
      service,
      agent: collectAgent(),
    });

    logger.debug(
      {
        collectionDurationMs: snapshot.collectionDurationMs,
        cpuUsage: snapshot.cpu.usagePercent,
        memoryUsage: snapshot.memory.usagePercent,
        diskUsage: snapshot.disk.usagePercent,
        serviceStatus: snapshot.service.status,
      },
      'Resource metrics collected successfully',
    );

    return snapshot;
  }
}
