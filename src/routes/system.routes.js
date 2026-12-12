import { Router } from 'express';

export function createSystemRouter({ repository }) {
  const router = Router();

  router.get('/', (_req, res) => {
    const snapshot = repository.findLatest();

    if (!snapshot) {
      return res.status(503).json({
        error: {
          code: 'METRICS_UNAVAILABLE',
          message: 'System metrics are not available yet',
        },
      });
    }

    return res.status(200).json({
      data: {
        collectedAt: snapshot.collectedAt,

        hostname: snapshot.system.hostname,
        platform: snapshot.system.platform,
        architecture: snapshot.system.architecture,
        operatingSystem: snapshot.system.operatingSystem,
        kernelVersion: snapshot.system.kernelVersion,
        uptimeSeconds: snapshot.system.uptimeSeconds,

        cpu: {
          model: snapshot.cpu.model,
          cores: snapshot.cpu.cores,
        },

        memory: {
          totalBytes: snapshot.memory.totalBytes,
        },

        swap: {
          enabled: snapshot.swap.enabled,
          totalBytes: snapshot.swap.totalBytes,
        },

        disk: {
          path: snapshot.disk.path,
          totalBytes: snapshot.disk.totalBytes,
        },

        network: {
          interface: snapshot.network.interface,
        },

        service: snapshot.service,
      },
    });
  });

  return router;
}
