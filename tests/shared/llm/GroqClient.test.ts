/**
 * GroqClient — Token-aware Groq API wrapper tests
 * Phase 1 (Foundation), Plan 1: Shared Infrastructure Foundation
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ============================================================================
// Mock groq-sdk module
// The GroqClient creates `new Groq({apiKey})` internally to make API calls.
// We mock the module so no real network calls are made.
// ============================================================================

let mockCreate = vi.fn();

vi.mock('groq-sdk', () => ({
  default: vi.fn(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  })),
}));

// Import AFTER mock
import {
  GroqClient,
  RateLimitError,
  AuthenticationError,
} from '../../../src/shared/llm/GroqClient.js';
import type { GroqConfig, ChatResponse } from '../../../src/shared/llm/GroqClient.js';

// ============================================================================
// Test: GroqClient
// ============================================================================

describe('GroqClient', () => {
  let client: GroqClient;
  const validConfig: GroqConfig = {
    apiKey: 'test-api-key-12345',
    model: 'llama-3.1-8b-instant',
    maxRetries: 2,
    baseDelay: 1,
  };

  const successResponse = {
    choices: [
      {
        message: { content: 'This is a test response from Groq.' },
        finish_reason: 'stop',
      },
    ],
    model: 'llama-3.1-8b-instant',
    usage: {
      prompt_tokens: 25,
      completion_tokens: 50,
      total_tokens: 75,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate = vi.fn();
    client = new GroqClient(validConfig);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ========================================================================
  // Test 1: Chat completion succeeds with valid API key
  // ========================================================================

  describe('Test 1 — Successful chat completion', () => {
    it('should return structured ChatResponse on successful API call', async () => {
      mockCreate.mockResolvedValueOnce(successResponse);

      const response: ChatResponse = await client.chatCompletion([
        { role: 'user', content: 'Write a short poem.' },
      ]);

      expect(response).toBeDefined();
      expect(response.content).toBe('This is a test response from Groq.');
      expect(response.model).toBe('llama-3.1-8b-instant');
      expect(response.usage).toBeDefined();
      expect(response.usage!.totalTokens).toBe(75);
      expect(response.usage!.promptTokens).toBe(25);
      expect(response.usage!.completionTokens).toBe(50);
      expect(response.finishReason).toBe('stop');
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });
  });

  // ========================================================================
  // Test 2: Rate limit error (429) triggers exponential backoff and retry
  // ========================================================================

  describe('Test 2 — 429 rate limit triggers backoff and retry', () => {
    it('should retry on 429 and succeed on subsequent attempt', async () => {
      mockCreate
        .mockRejectedValueOnce(new Error('429 Too Many Requests'))
        .mockResolvedValueOnce(successResponse);

      const response: ChatResponse = await client.chatCompletionWithRetry([
        { role: 'user', content: 'Hello' },
      ]);

      expect(response.content).toBe('This is a test response from Groq.');
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });

    it('should retry multiple times if needed', async () => {
      mockCreate
        .mockRejectedValueOnce(new Error('429 rate limit'))
        .mockRejectedValueOnce(new Error('429 rate limit'))
        .mockResolvedValueOnce(successResponse);

      const response = await client.chatCompletionWithRetry([
        { role: 'user', content: 'Hello' },
      ]);

      expect(response.content).toBe('This is a test response from Groq.');
      expect(mockCreate).toHaveBeenCalledTimes(3);
    });

    it('should recognize RateLimitError instances as retryable', async () => {
      // Simulate token budget exhaustion (which throws RateLimitError)
      const overSizedMessages = Array.from({ length: 1000 }, () => ({
        role: 'user' as const,
        content: 'x'.repeat(1000),
      }));

      // Configure tiny TPM for test
      const smallClient = new GroqClient({
        ...validConfig,
        baseDelay: 1,
      });
      // Force token bucket to have very few tokens
      (smallClient as unknown as { tokenBucket: { available: number; refillRate: number; lastRefill: number; tpmLimit: number } }).tokenBucket.available = 0;

      await expect(
        smallClient.chatCompletionWithRetry(overSizedMessages),
      ).rejects.toThrow(RateLimitError);
    });
  });

  // ========================================================================
  // Test 3: Token budget exhaustion pauses until reset
  // ========================================================================

  describe('Test 3 — Token budget exhaustion pauses requests', () => {
    it('should throw RateLimitError when token budget is exhausted in chatCompletion', async () => {
      // Exhaust the token bucket
      const exhaustedClient = new GroqClient({
        ...validConfig,
        baseDelay: 1,
      });
      // Force token bucket empty
      (exhaustedClient as unknown as { tokenBucket: { available: number } }).tokenBucket.available = 0;

      await expect(
        exhaustedClient.chatCompletion([
          { role: 'user', content: 'Hello, this is a test message.' },
        ]),
      ).rejects.toThrow(RateLimitError);
    });

    it('should throw RateLimitError with retryAfter and remainingTokens', async () => {
      const exhaustedClient = new GroqClient({
        ...validConfig,
        baseDelay: 1,
      });
      (exhaustedClient as unknown as { tokenBucket: { available: number } }).tokenBucket.available = 0;

      try {
        await exhaustedClient.chatCompletion([
          { role: 'user', content: 'Test message.' },
        ]);
        expect.unreachable('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(RateLimitError);
        const rateError = error as RateLimitError;
        expect(rateError.retryAfter).toBeGreaterThan(0);
        expect(typeof rateError.remainingTokens).toBe('number');
        expect(typeof rateError.resetTime).toBe('number');
      }
    });

    it('should refill tokens over time', async () => {
      // Set bucket nearly empty but with refilling tokens
      const refillingClient = new GroqClient({
        ...validConfig,
        baseDelay: 1,
      });
      const bucket = (refillingClient as unknown as { tokenBucket: { available: number; refillRate: number; lastRefill: number } }).tokenBucket;
      bucket.available = 1; // Only 1 token available
      bucket.lastRefill = Date.now() - 2000; // 2 seconds ago → should have refilled ~200 tokens

      // This should succeed because tokens refilled
      mockCreate.mockResolvedValueOnce(successResponse);

      const response = await refillingClient.chatCompletion([
        { role: 'user', content: 'Hi' },
      ]);

      expect(response.content).toBe('This is a test response from Groq.');
      expect(bucket.available).toBeGreaterThan(1); // Refilled
    });
  });

  // ========================================================================
  // Test 4: Max retries exceeded throws RateLimitError
  // ========================================================================

  describe('Test 4 — Max retries exceeded throws RateLimitError', () => {
    it('should throw RateLimitError after exhausting all retries with retryAfter', async () => {
      mockCreate.mockRejectedValue(new Error('429 rate limit'));

      try {
        await client.chatCompletionWithRetry([
          { role: 'user', content: 'Hello' },
        ]);
        expect.unreachable('Should have thrown RateLimitError');
      } catch (error) {
        expect(error).toBeInstanceOf(RateLimitError);
        const rateError = error as RateLimitError;
        expect(rateError.retryAfter).toBeGreaterThan(0);
        expect(typeof rateError.remainingTokens).toBe('number');
        expect(typeof rateError.resetTime).toBe('number');
      }
    });

    it('should call mock the expected number of times (maxRetries + 1)', async () => {
      mockCreate.mockRejectedValue(new Error('429 rate limit'));

      await expect(
        client.chatCompletionWithRetry([
          { role: 'user', content: 'Hello' },
        ]),
      ).rejects.toThrow(RateLimitError);

      // maxRetries=2, so 3 calls total (initial + 2 retries)
      expect(mockCreate).toHaveBeenCalledTimes(3);
    });
  });

  // ========================================================================
  // Test 5: Invalid API key throws authentication error
  // ========================================================================

  describe('Test 5 — Invalid API key throws AuthenticationError', () => {
    it('should reject empty API key at construction', () => {
      expect(() => new GroqClient({ apiKey: '', model: 'llama-3.1-8b-instant' })).toThrow(AuthenticationError);
    });

    it('should throw AuthenticationError when Groq API returns 401', async () => {
      mockCreate.mockRejectedValue(new Error('401 Unauthorized - Invalid API Key'));

      await expect(
        client.chatCompletion([
          { role: 'user', content: 'Hello' },
        ]),
      ).rejects.toThrow(AuthenticationError);
    });

    it('should throw AuthenticationError when Groq API returns 403', async () => {
      mockCreate.mockRejectedValue(new Error('403 Forbidden'));

      await expect(
        client.chatCompletion([
          { role: 'user', content: 'Hello' },
        ]),
      ).rejects.toThrow(AuthenticationError);
    });
  });

  // ========================================================================
  // Additional: Rate limit info query
  // ========================================================================

  describe('Rate limit info', () => {
    it('should return current rate limit info', () => {
      const info = client.getRateLimitInfo();
      expect(info).toBeDefined();
      expect(info.remainingTokens).toBeGreaterThan(0);
      expect(info.remainingRequests).toBeGreaterThan(0);
      expect(info.resetTime).toBeGreaterThan(Date.now());
    });
  });
});
