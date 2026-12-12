import pino from 'pino';

const environment = process.env.NODE_ENV ?? 'development';
const isDevelopment = environment === 'development';
const isTest = environment === 'test';

export const logger = pino({
  level: isTest ? 'silent' : isDevelopment ? 'debug' : 'info',

  base: {
    service: process.env.APP_NAME ?? 'agent-monitoring',
    environment,
    pid: process.pid,
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  serializers: {
    err: pino.stdSerializers.err,
  },

  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'token',
      'apiToken',
      'password',
      'MONITORING_API_TOKEN',
    ],
    censor: '[REDACTED]',
  },

  ...(isDevelopment && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
        ignore: 'pid,hostname,service,environment',
        singleLine: true,
      },
    },
  }),
});
