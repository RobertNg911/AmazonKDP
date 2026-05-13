/**
 * Ads Manager keywords tests
 * Phase 6, Wave 2: Ads Manager — TDD tests
 */
import { describe, it, expect } from 'vitest';
import { extractKeywords } from '../../src/ads-manager/keywords.js';

describe('Ads Manager — Keywords', () => {
  describe('extractKeywords', () => {
    it('should parse BookData keywords + title + subtitle into ranked list', () => {
      const book = {
        title: 'Gratitude Journal for Women',
        subtitle: '365 Daily Prompts',
        description: 'A gratitude journal',
        manuscriptPath: '/a.pdf',
        coverPath: '/b.jpg',
        price: 9.99,
        categories: [],
        keywords: ['gratitude', 'journal', 'women'],
        aiDisclosure: true,
      };

      const result = extractKeywords(book);
      expect(result.length).toBeGreaterThanOrEqual(3);
    });

    it('should remove duplicates', () => {
      const book = {
        title: 'Gratitude Journal for Women',
        subtitle: '365 Daily Prompts',
        description: '',
        manuscriptPath: '/a.pdf',
        coverPath: '/b.jpg',
        price: 9.99,
        categories: [],
        keywords: ['gratitude', 'gratitude', 'journal'],
        aiDisclosure: true,
      };

      const result = extractKeywords(book);
      const hasDuplicates = new Set(result).size !== result.length;
      expect(hasDuplicates).toBe(false);
    });

    it('should byte-limit each keyword to 249 bytes', () => {
      const book = {
        title: 'Test Book',
        subtitle: '',
        description: '',
        manuscriptPath: '/a.pdf',
        coverPath: '/b.jpg',
        price: 9.99,
        categories: [],
        keywords: ['a'.repeat(500)],
        aiDisclosure: true,
      };

      const result = extractKeywords(book);
      const encoder = new TextEncoder();
      for (const kw of result) {
        expect(encoder.encode(kw).length).toBeLessThanOrEqual(249);
      }
    });
  });
});
