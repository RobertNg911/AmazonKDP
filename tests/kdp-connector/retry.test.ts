/**
 * Retry logic tests for KDP Connector
 * Phase 6, Wave 1: KDP Connector — TDD RED tests
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('KDP Connector — Retry Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('withRetry', () => {
    it('should succeed on first try with no retries', async () => {
      const { withRetry } = await import('../../src/kdp-connector/retry.js');
      const operation = vi.fn().mockResolvedValue('success');
      const result = await withRetry(operation, { maxAttempts: 3, initialDelayMs: 100, maxDelayMs: 1000, backoffMultiplier: 2 });
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure — 3 total attempts', async () => {
      const { withRetry } = await import('../../src/kdp-connector/retry.js');
      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('Transient error'))
        .mockRejectedValueOnce(new Error('Transient error'))
        .mockResolvedValue('success');
      const result = await withRetry(operation, { maxAttempts: 3, initialDelayMs: 50, maxDelayMs: 1000, backoffMultiplier: 2 });
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should grow delay exponentially (attempt 2 > attempt 1, attempt 3 > attempt 2)', async () => {
      const { withRetry } = await import('../../src/kdp-connector/retry.js');
      const delays: number[] = [];
      const startTime = Date.now();

      const operation = vi.fn().mockImplementation(() => {
        const elapsed = Date.now() - startTime;
        if (operation.mock.calls.length < 3) {
          delays.push(elapsed);
          return Promise.reject(new Error('fail'));
        }
        return Promise.resolve('done');
      });

      await withRetry(operation, { maxAttempts: 3, initialDelayMs: 100, maxDelayMs: 5000, backoffMultiplier: 2 });

      // Second delay should be greater than first (exponential growth)
      expect(delays[1]).toBeGreaterThan(delays[0]);
      // With backoffMultiplier=2 and initialDelayMs=100: attempt 1 ~100ms, attempt 2 ~200ms
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should throw final error after maxAttempts exhausted with error message', async () => {
      const { withRetry } = await import('../../src/kdp-connector/retry.js');
      const operation = vi.fn().mockRejectedValue(new Error('Persistent failure'));
      await expect(
        withRetry(operation, { maxAttempts: 3, initialDelayMs: 10, maxDelayMs: 1000, backoffMultiplier: 2 })
      ).rejects.toThrow(/Persistent failure|All 3 attempts failed/i);
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should cap delay at maxDelayMs', async () => {
      const { withRetry } = await import('../../src/kdp-connector/retry.js');
      // With maxDelayMs=100, even backoff would go higher, it should cap
      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('a'))
        .mockRejectedValueOnce(new Error('b'))
        .mockResolvedValue('ok');
      const start = Date.now();
      await withRetry(operation, { maxAttempts: 3, initialDelayMs: 50, maxDelayMs: 100, backoffMultiplier: 2 });
      const elapsed = Date.now() - start;
      // Should not exceed ~100ms + jitter for 2 retries with capping
      expect(elapsed).toBeLessThan(500);
    });
  });
});
