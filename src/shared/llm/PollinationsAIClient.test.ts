/**
 * Tests for PollinationsAIClient
 * Covers free tier image generation, error handling, and prompt building
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PollinationsAIClient, PollinationsError } from './PollinationsAIClient';

describe('PollinationsAIClient', () => {
  let client: PollinationsAIClient;

  beforeEach(() => {
    // Use a test-specific output directory
    client = new PollinationsAIClient({
      baseUrl: 'https://image.pollinations.ai',
      defaultWidth: 1024,
      defaultHeight: 1024,
    });
  });

  describe('constructor', () => {
    it('uses defaults when no config provided (free tier, no API key)', () => {
      const defaultClient = new PollinationsAIClient({});
      expect(defaultClient).toBeInstanceOf(PollinationsAIClient);
      // Should not throw — free tier works without API key
    });
  });

  describe('generateImage', () => {
    it('throws PollinationsError for empty prompt', async () => {
      await expect(client.generateImage('')).rejects.toThrow(PollinationsError);
      await expect(client.generateImage('  ')).rejects.toThrow(PollinationsError);
    });

    it('includes expected query params (width, height, seed, model)', async () => {
      // Spy on fetch to verify URL construction
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(new ArrayBuffer(100), { status: 200 })
      );

      await client.generateImage('test cover', {
        width: 512,
        height: 768,
        seed: 12345,
        model: 'flux',
      });

      const calledUrl = fetchSpy.mock.calls[0][0] as string;
      expect(calledUrl).toContain('width=512');
      expect(calledUrl).toContain('height=768');
      expect(calledUrl).toContain('seed=12345');
      expect(calledUrl).toContain('model=flux');
      expect(calledUrl).toContain(encodeURIComponent('test cover'));

      fetchSpy.mockRestore();
    });

    it('returns ImageResult with imagePath and seed for valid prompt', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(new ArrayBuffer(100), { status: 200 })
      );

      const result = await client.generateImage('a beautiful book cover', {
        seed: 42,
      });

      expect(result).toHaveProperty('imagePath');
      expect(result).toHaveProperty('seed');
      expect(result.seed).toBe(42);
      expect(result).toHaveProperty('prompt');
      expect(result.prompt).toBe('a beautiful book cover');

      vi.restoreAllMocks();
    });

    it('throws PollinationsError with descriptive message on network failure', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

      await expect(
        client.generateImage('a book cover')
      ).rejects.toThrow(/Pollinations\.ai access/);

      vi.restoreAllMocks();
    });

    it('passes apiKey as query param when configured', async () => {
      const authedClient = new PollinationsAIClient({
        apiKey: 'test-key-123',
        baseUrl: 'https://gen.pollinations.ai',
      });

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(new ArrayBuffer(100), { status: 200 })
      );

      await authedClient.generateImage('test cover', { seed: 1 });

      const calledUrl = fetchSpy.mock.calls[0][0] as string;
      expect(calledUrl).toContain('key=test-key-123');

      fetchSpy.mockRestore();
    });
  });

  describe('buildCoverPrompt', () => {
    it('creates prompt with niche keywords, title, and design style', () => {
      const prompt = client.buildCoverPrompt(
        { keywords: ['gratitude', 'journal', ' mindful'], targetAudience: 'adults', bookType: 'journal' },
        'My Gratitude Journal',
        'minimalist'
      );
      expect(prompt).toContain('My Gratitude Journal');
      expect(prompt).toContain('gratitude');
      expect(prompt).toContain('minimal text');
    });

    it('handles different design styles per book type', () => {
      const activityPrompt = client.buildCoverPrompt(
        { keywords: ['fun', 'kids'], targetAudience: 'children', bookType: 'activity' },
        'Fun Activity Book',
        'playful'
      );
      expect(activityPrompt).toContain('playful');

      const plannerPrompt = client.buildCoverPrompt(
        { keywords: ['productivity'], targetAudience: 'professionals', bookType: 'planner' },
        'Daily Planner',
        'professional'
      );
      expect(plannerPrompt).toContain('professional');
    });
  });

  describe('factory function', () => {
    it('createPollinationsClient returns configured client', async () => {
      // Dynamic import to avoid circular issues
      const mod = await import('./PollinationsAIClient');
      const factoryClient = mod.createPollinationsClient();
      expect(factoryClient).toBeInstanceOf(PollinationsAIClient);
    });
  });
});
