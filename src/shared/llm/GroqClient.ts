// GroqClient - Token-aware Groq API wrapper with rate limiting

import Groq from 'groq-sdk';
import { logger } from '../logger.js';

// ============================================================================
// Types
// ============================================================================

export interface GroqConfig {
  apiKey: string;
  model: string;
  maxRetries?: number;
  baseDelay?: number;
  maxTokens?: number;
  temperature?: number;
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  responseFormat?: { type: 'json_object' } | { type: 'text' };
  stop?: string[];
}

export interface ChatResponse {
  content: string;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason?: string;
}

export interface RateLimitInfo {
  remainingTokens: number;
  resetTime: number;
  remainingRequests: number;
}

/**
 * RateLimitError - thrown when rate limits are exceeded after max retries
 */
export class RateLimitError extends Error {
  retryAfter: number;
  remainingTokens: number;
  resetTime: number;

  constructor(retryAfter: number, remainingTokens: number, resetTime: number) {
    super(`Rate limit exceeded. Retry after ${retryAfter}ms. Tokens: ${remainingTokens}`);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
    this.remainingTokens = remainingTokens;
    this.resetTime = resetTime;
  }
}

/**
 * AuthenticationError - thrown when API key is invalid
 */
export class AuthenticationError extends Error {
  constructor(message: string = 'Invalid or missing Groq API key') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

// Message format compatible with groq-sdk
export interface Message {
  role: 'system' | 'user' | 'assistant' | 'developer';
  content: string;
}

// ============================================================================
// GroqClient
// ============================================================================

export class GroqClient {
  private client: Groq;
  private config: Required<GroqConfig>;
  private tokenBucket: {
    available: number;
    refillRate: number;  // tokens per second
    lastRefill: number;
    tpmLimit: number;
  };

  constructor(config: GroqConfig) {
    if (!config.apiKey) {
      throw new AuthenticationError('GROQ_API_KEY is required');
    }

    this.config = {
      apiKey: config.apiKey,
      model: config.model ?? 'llama-3.1-8b-instant',
      maxRetries: config.maxRetries ?? 5,
      baseDelay: config.baseDelay ?? 1000,
      maxTokens: config.maxTokens ?? 4096,
      temperature: config.temperature ?? 0.7,
    };

    this.client = new Groq({
      apiKey: this.config.apiKey,
    });

    // Initialize token bucket for TPM tracking
    // Llama 3.1 8B has 6K TPM, 3.3 70B has 12K TPM
    const isLargeModel = this.config.model.includes('70b') || this.config.model.includes('3.3');
    this.tokenBucket = {
      available: isLargeModel ? 12000 : 6000,
      refillRate: isLargeModel ? 200 : 100, // tokens per second
      lastRefill: Date.now(),
      tpmLimit: isLargeModel ? 12000 : 6000,
    };

    logger.info({ model: this.config.model, tpmLimit: this.tokenBucket.tpmLimit }, 'GroqClient initialized');
  }

  /**
   * Make a single chat completion request
   */
  async chatCompletion(
    messages: Message[],
    options?: ChatOptions
  ): Promise<ChatResponse> {
    // Check token budget before making request
    const estimatedTokens = this.estimateTokens(messages);
    if (!this.consumeTokens(estimatedTokens)) {
      const waitTime = this.calculateWaitTime(estimatedTokens);
      throw new RateLimitError(
        waitTime,
        this.tokenBucket.available,
        this.tokenBucket.lastRefill + 60000
      );
    }

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: messages as Array<{ role: string; content: string }>,
        temperature: options?.temperature ?? this.config.temperature,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        response_format: options?.responseFormat,
      });

      const choice = response.choices[0];
      const usage = response.usage;

      // Update token bucket from response headers
      this.updateTokenBucket(response);

      return {
        content: choice?.message?.content ?? '',
        model: response.model,
        usage: usage ? {
          promptTokens: usage.prompt_tokens,
          completionTokens: usage.completion_tokens,
          totalTokens: usage.total_tokens,
        } : undefined,
        finishReason: choice?.finish_reason,
      };
    } catch (error: unknown) {
      if (this.isAuthError(error)) {
        throw new AuthenticationError();
      }
      throw error;
    }
  }

  /**
   * Make a chat completion request with automatic retry on rate limits
   */
  async chatCompletionWithRetry(
    messages: Message[],
    options?: ChatOptions
  ): Promise<ChatResponse> {
    let lastError: Error | null = null;
    let retryCount = 0;

    while (retryCount <= this.config.maxRetries) {
      try {
        return await this.chatCompletion(messages, options);
      } catch (error: unknown) {
        if (!this.isRateLimitError(error)) {
          throw error;
        }

        lastError = error as Error;
        const rateLimitError = error as RateLimitError;
        const backoffTime = this.calculateBackoff(retryCount, rateLimitError.resetTime);

        logger.warn(
          {
            retryCount,
            maxRetries: this.config.maxRetries,
            retryAfter: rateLimitError.retryAfter,
            remainingTokens: rateLimitError.remainingTokens,
            backoffTime,
          },
          'Rate limit hit, backing off'
        );

        if (retryCount >= this.config.maxRetries) {
          throw new RateLimitError(
            backoffTime,
            rateLimitError.remainingTokens ?? 0,
            rateLimitError.resetTime ?? Date.now() + backoffTime
          );
        }

        await this.sleep(backoffTime);
        retryCount++;
      }
    }

    throw lastError ?? new Error('Max retries exceeded');
  }

  /**
   * Get current rate limit info
   */
  getRateLimitInfo(): RateLimitInfo {
    this.refillBucket();
    return {
      remainingTokens: this.tokenBucket.available,
      resetTime: this.tokenBucket.lastRefill + 60000,
      remainingRequests: Math.floor(this.tokenBucket.available / 100),
    };
  }

  // ========================================================================
  // Private methods
  // ========================================================================

  private consumeTokens(tokens: number): boolean {
    this.refillBucket();
    if (this.tokenBucket.available >= tokens) {
      this.tokenBucket.available -= tokens;
      return true;
    }
    return false;
  }

  private refillBucket(): void {
    const now = Date.now();
    const elapsedSeconds = (now - this.tokenBucket.lastRefill) / 1000;
    const refillAmount = elapsedSeconds * this.tokenBucket.refillRate;

    if (refillAmount > 0) {
      this.tokenBucket.available = Math.min(
        this.tokenBucket.tpmLimit,
        this.tokenBucket.available + refillAmount
      );
      this.tokenBucket.lastRefill = now;
    }
  }

  private calculateWaitTime(tokensNeeded: number): number {
    this.refillBucket();
    const tokensShort = tokensNeeded - this.tokenBucket.available;
    if (tokensShort <= 0) return 0;
    return Math.ceil((tokensShort / this.tokenBucket.refillRate) * 1000);
  }

  private calculateBackoff(retryCount: number, resetTime: number): number {
    const baseDelay = this.config.baseDelay * Math.pow(2, retryCount);
    const jitter = Math.random() * 0.5 + 0.5;
    const backoff = Math.min(baseDelay * jitter, 60000);

    const timeUntilReset = resetTime - Date.now();
    if (timeUntilReset > 0 && timeUntilReset < backoff) {
      return timeUntilReset + Math.random() * 1000;
    }

    return backoff;
  }

  private updateTokenBucket(response: { headers?: Record<string, string> }): void {
    const headers = response.headers ?? {};
    const remainingTokens = headers['x-ratelimit-remaining-tokens'];
    const resetTokens = headers['x-ratelimit-reset-tokens'];

    if (remainingTokens !== undefined) {
      const remaining = parseInt(remainingTokens, 10);
      if (!isNaN(remaining)) {
        this.tokenBucket.available = remaining;
        this.tokenBucket.lastRefill = Date.now();
        logger.debug(
          { remainingTokens: remaining, resetTime: resetTokens },
          'Token bucket updated from response headers'
        );
      }
    }
  }

  private estimateTokens(messages: Message[]): number {
    let total = 50;
    for (const msg of messages) {
      const content = msg.content;
      total += Math.ceil(content.length / 4) + 10;
    }
    return Math.min(total, this.config.maxTokens);
  }

  private isRateLimitError(error: unknown): boolean {
    if (error instanceof RateLimitError) return true;
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return (
        msg.includes('429') ||
        msg.includes('rate limit') ||
        msg.includes('ratelimit') ||
        msg.includes('too many requests')
      );
    }
    return false;
  }

  private isAuthError(error: unknown): boolean {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return (
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('authentication') ||
        msg.includes('unauthorized') ||
        msg.includes('invalid api key')
      );
    }
    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}