// Structured logging with pino

import pino from 'pino';

export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: process.env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: 'amazon-kdp-automation',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

// Create child logger for specific components
export function createLogger(name: string) {
  return logger.child({ component: name });
}