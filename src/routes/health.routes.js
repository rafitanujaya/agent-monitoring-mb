import { Router } from 'express';

export function createHealthRouter() {
  const router = Router();

  router.get('/', (_req, res) => {
    return res.status(200).json({
      status: 'healthy',
      service: 'agent-monitoring',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: Date.now(),
    });
  });

  return router;
}
