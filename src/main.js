import os from 'node:os';

import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDatabase } from './database/database.js';
import { MetricsRepository } from './database/metrics.repository.js';
import { CollectorService } from './services/collector.service.js';
import { MonitoringService } from './services/monitoring.service.js';
import { logger } from './utils/logger.js';

function main() {
  const env = loadEnv();

  if (process.platform !== 'linux') {
    throw new Error('Monitoring agent requires a Linux environment');
  }

  logger.info(
    {
      runtime: process.version,
      platform: process.platform,
      architecture: process.arch,
      hostname: os.hostname(),
    },
    'Monitoring agent initializing',
  );

  const database = createDatabase(env.DATABASE_PATH);

  try {
    const repository = new MetricsRepository(database.database);
    const collector = new CollectorService(env);

    const monitoring = new MonitoringService({
      collector,
      repository,
      env,
    });

    const app = createApp({
      env,
      repository,
      monitoring,
    });

    const server = app.listen(env.PORT, env.HOST, () => {
      logger.info(
        {
          host: env.HOST,
          port: env.PORT,
        },
        'Monitoring HTTP server started',
      );

      monitoring.start();
    });

    let shuttingDown = false;

    async function shutdown(reason, exitCode = 0) {
      if (shuttingDown) {
        return;
      }

      shuttingDown = true;
      process.exitCode = exitCode;

      logger.info({ reason }, 'Monitoring agent shutting down');

      const timeout = setTimeout(() => {
        logger.fatal('Graceful shutdown timed out');

        server.closeAllConnections();
        process.exit(1);
      }, 10000);

      timeout.unref();

      const closeServer = new Promise((resolve, reject) => {
        server.close((error) => {
          if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') {
            reject(error);
            return;
          }

          resolve();
        });
      });

      try {
        const results = await Promise.allSettled([monitoring.stop(), closeServer]);

        for (const result of results) {
          if (result.status === 'rejected') {
            process.exitCode = 1;

            logger.error({ err: result.reason }, 'Shutdown operation failed');
          }
        }

        database.close();

        logger.info('Monitoring agent stopped successfully');
      } catch (error) {
        process.exitCode = 1;

        logger.error({ err: error }, 'Monitoring agent shutdown failed');
      } finally {
        clearTimeout(timeout);
      }
    }

    server.on('error', (error) => {
      logger.fatal({ err: error }, 'Monitoring HTTP server failed');

      void shutdown('HTTP_SERVER_ERROR', 1);
    });

    process.once('SIGINT', () => {
      void shutdown('SIGINT');
    });

    process.once('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
  } catch (error) {
    database.close();
    throw error;
  }
}

try {
  main();
} catch (error) {
  logger.fatal({ err: error }, 'Monitoring agent initialization failed');

  process.exitCode = 1;
}
