import express from 'express';
import helmet from 'helmet';

import { httpLogger } from './utils/http-logger.js';

import { createAuthMiddleware } from './middleware/auth.middleware.js';

import { notFoundMiddleware, errorMiddleware } from './middleware/error.middleware.js';

import { createHealthRouter } from './routes/health.routes.js';
import { createSystemRouter } from './routes/system.routes.js';
import { createMetricsRouter } from './routes/metrics.routes.js';

export function createApp({ env, repository, monitoring }) {
  const app = express();

  app.disable('x-powered-by');

  app.use(httpLogger);
  app.use(helmet());

  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  const authenticate = createAuthMiddleware(env.MONITORING_API_TOKEN);

  app.use('/api/health', createHealthRouter());

  app.use('/api/system', authenticate, createSystemRouter({ repository }));

  app.use(
    '/api/metrics',
    authenticate,
    createMetricsRouter({
      repository,
      monitoring,
      env,
    }),
  );

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
