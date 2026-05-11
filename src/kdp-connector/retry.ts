/**
 * Exponential backoff retry logic for KDP Connector
 * Phase 6, Wave 1: Retry with exponential backoff + jitter
 */
import pino from 'pino';

const logger = pino.default({ name: 'kdp:retry' });

export interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  initialDelayMs: 5000,
  maxDelayMs: 300000,
  backoffMultiplier: 2,
};

/** Sleep utility */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Retry operation with exponential backoff + ±25% jitter */
export async function withRetry<T>(
  operation: () => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<T> {
  const cfg: RetryConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      logger.warn({ attempt, maxAttempts: cfg.maxAttempts, error: lastError.message }, 'Retry attempt');

      if (attempt < cfg.maxAttempts) {
        const baseDelay = Math.min(
          cfg.initialDelayMs * Math.pow(cfg.backoffMultiplier, attempt - 1),
          cfg.maxDelayMs
        );
        // Add ±25% jitter
        const jitter = baseDelay * 0.25 * (Math.random() * 2 - 1);
        const delay = baseDelay + jitter;
        logger.info({ delayMs: delay }, `Retrying after ${(delay / 1000).toFixed(1)}s`);
        await sleep(delay);
      }
    }
  }

  throw new Error(`All ${cfg.maxAttempts} attempts failed. Last error: ${lastError?.message}`);
}
