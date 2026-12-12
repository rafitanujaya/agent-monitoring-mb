import { logger } from '../utils/logger.js';

export function notFoundMiddleware(_req, res) {
  return res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found',
    },
  });
}

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const requestLogger = req.log ?? logger;

  requestLogger.error(
    {
      err: error,
      requestId: req.id,
    },
    'Unhandled API error',
  );

  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
