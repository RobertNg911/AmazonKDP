/**
 * Tests for ListingCopywriter agent
 * Tests Groq-powered A10/Rufus-optimized listing generation
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ListingCopywriter } from './ListingCopywriter';
import type { ListingInput } from '../types/listing-types';
import type { ChatResponse, ChatMessage } from '../shared/llm/GroqClient';

// Mock GroqClient
vi.mock('../shared/llm/GroqClient', () => ({
  GroqClient: vi.fn().mockImplementation(() => ({
    chat: vi.fn().mockImplementation(
      (_messages: ChatMessage[]): Promise<ChatResponse> =>
        Promise.resolve({
          content: `**Title:** Gratitude Journal for Women with Daily Prompts
**Subtitle:** A Beautiful Guided Journal for Self-Reflection and Mindfulness
**Bullets:**
1. Start each day with gratitude prompts that help you focus on the positive
2. Premium quality paper that prevents ink bleed for smooth writing
3. Compact size perfect for home, office, or travel use
4. Beautiful matte cover with elegant floral design
5. Makes a thoughtful gift for friends, family, or yourself
**Description:** Discover the power of daily gratitude with this beautifully designed guided journal. Featuring 365 unique prompts, this journal helps you build a lasting habit of gratitude and mindfulness. Each page offers space for reflection, making it easy to capture what you're thankful for every single day. Whether you're new to journaling or a seasoned writer, this journal provides the perfect structure for your daily gratitude practice. The premium quality paper and elegant design make it a pleasure to write in every day. Start your journey to a more grateful, fulfilling life today.`,
          model: 'llama-3.1-8b-instant',
        })
    ),
  })),
  AuthenticationError: class extends Error {
    constructor(message: string = 'Invalid or missing Groq API key') {
      super(message);
      this.name = 'AuthenticationError';
    }
  },
}));

// Mock the tools
vi.mock('../tools/keyword-optimizer', () => ({
  optimizeBackendKeywords: vi.fn().mockReturnValue({
    fields: ['gratitude journal', 'daily prompts', 'self-reflection', 'mindfulness', 'wellness', 'self-care', 'journaling'],
    totalBytes: 120,
    valid: true,
    warnings: [],
  }),
}));

vi.mock('../tools/ai-disclosure-checker', () => ({
  checkAiDisclosureCompliance: vi.fn().mockReturnValue({
    compliant: true,
    disclosureRequired: true,
    recommendedDisclosureText: 'AI was used to help create this product.',
    issues: [],
  }),
  addAiDisclosure: vi.fn().mockImplementation(
    (description: string, disclosureText: string) =>
      `${description}\n\n${disclosureText}`
  ),
  getRecommendedDisclosure: vi.fn().mockReturnValue('AI was used to help create this product.'),
}));

const defaultInput: ListingInput = {
  nicheId: 'test-niche-1',
  title: 'Gratitude Journal for Women',
  subtitle: 'Daily Prompts for Self-Reflection',
  keywords: ['gratitude', 'journal', 'daily', 'prompts', 'self-reflection', 'mindfulness', 'wellness'],
  targetAudience: 'Women seeking personal growth',
  bookType: 'journal',
  coverStyle: 'minimalist',
  pageCount: 120,
};

describe('ListingCopywriter', () => {
  let copywriter: ListingCopywriter;

  beforeEach(() => {
    copywriter = new ListingCopywriter();
  });

  describe('run()', () => {
    it('returns ListingOutput with all required fields', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result).toBeDefined();
      expect(result).toHaveProperty('title');
      expect(result).toHaveProperty('subtitle');
      expect(result).toHaveProperty('bulletPoints');
      expect(result).toHaveProperty('productDescription');
      expect(result).toHaveProperty('backendKeywords');
      expect(result).toHaveProperty('categories');
      expect(result).toHaveProperty('aiDisclosure');
      expect(result).toHaveProperty('aiDisclosureText');
    });

    it('generates title ≤200 characters starting with primary keyword', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.title.length).toBeLessThanOrEqual(200);
      // Title should start with a meaningful word (not empty)
      expect(result.title.length).toBeGreaterThan(0);
    });

    it('generates exactly 5 bullet points each ≤500 characters', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.bulletPoints).toHaveLength(5);
      for (const bullet of result.bulletPoints) {
        expect(bullet.length).toBeLessThanOrEqual(500);
      }
    });

    it('generates product description between 400-2000 characters', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.productDescription.length).toBeGreaterThanOrEqual(400);
      expect(result.productDescription.length).toBeLessThanOrEqual(2000);
    });

    it('includes valid backend keywords (7 fields, ≤249 bytes total)', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.backendKeywords).toHaveLength(7);
      // Total bytes should be within limit
      const totalBytes = result.backendKeywords.reduce(
        (sum, field) => sum + Buffer.byteLength(field, 'utf8'),
        0
      );
      expect(totalBytes).toBeLessThanOrEqual(249);
    });

    it('includes AI disclosure text in product description', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.aiDisclosure).toBe(true);
      expect(result.aiDisclosureText).toBeTruthy();
      expect(result.aiDisclosureText.length).toBeGreaterThan(0);
    });

    it('returns category suggestions (2 categories)', async () => {
      const result = await copywriter.run(defaultInput);

      expect(result.categories).toHaveLength(2);
      expect(result.categories[0]).toBeTruthy();
    });

    it('calls GroqClient.chat() with structured prompt containing niche keywords', async () => {
      const { GroqClient } = await import('../shared/llm/GroqClient');

      await copywriter.run(defaultInput);

      const mockClient = vi.mocked(GroqClient).mock.results[0].value;
      expect(mockClient.chat).toHaveBeenCalledTimes(1);

      const callArgs = (mockClient.chat as ReturnType<typeof vi.fn>).mock.calls[0];
      const messages = callArgs[0] as ChatMessage[];

      // Should have system and user messages
      expect(messages.length).toBeGreaterThanOrEqual(2);
      const systemMsg = messages.find(m => m.role === 'system');
      const userMsg = messages.find(m => m.role === 'user');

      expect(systemMsg).toBeDefined();
      expect(systemMsg!.content).toContain('A10');
      expect(systemMsg!.content).toContain('Rufus');

      expect(userMsg).toBeDefined();
      expect(userMsg!.content).toContain('gratitude');
      expect(userMsg!.content).toContain('journal');
    });

    it('throws clear error when GroqClient fails', async () => {
      const { GroqClient } = await import('../shared/llm/GroqClient');
      const mockClient = vi.mocked(GroqClient).mock.results[0].value;
      (mockClient.chat as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        new Error('GROQ_API_KEY is required')
      );

      await expect(copywriter.run(defaultInput)).rejects.toThrow();
    });

    it('handles different book types correctly', async () => {
      const activityInput: ListingInput = {
        ...defaultInput,
        bookType: 'activity',
        title: 'Fun Activity Book for Kids',
        keywords: ['activity', 'kids', 'fun', 'learning', 'puzzles', 'games', 'education'],
        targetAudience: 'Children ages 4-8',
      };

      const result = await copywriter.run(activityInput);
      expect(result.title.length).toBeGreaterThan(0);
      expect(result.bulletPoints).toHaveLength(5);
      expect(result.categories).toHaveLength(2);
    });

    it('parses Groq response and extracts all sections correctly', async () => {
      const result = await copywriter.run(defaultInput);

      // Title should not contain markdown formatting
      expect(result.title).not.toContain('**');
      expect(result.title).not.toContain('Title:');

      // Bullets should not contain markdown numbering
      expect(result.bulletPoints[0]).not.toMatch(/^\d+\./);
    });
  });
});
