import { randomUUID } from 'node:crypto';
import pinoHttp from 'pino-http';
import { logger } from './logger.js';

export const httpLogger = pinoHttp({
  logger,

  genReqId() {
    return randomUUID();
  },

  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url?.split('?')[0],
      };
    },

    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },

  customLogLevel(req, res, error) {
    if (error || res.statusCode >= 500) {
      return 'error';
    }

    if (res.statusCode >= 400) {
      return 'warn';
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return 'debug';
    }

    return 'info';
  },

  customSuccessMessage() {
    return 'HTTP request completed';
  },

  customErrorMessage() {
    return 'HTTP request failed';
  },
});
