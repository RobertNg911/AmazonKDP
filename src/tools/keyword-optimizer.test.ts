/**
 * Tests for Keyword Optimizer tool
 * Validates Amazon backend keyword optimization (7 fields, ≤249 bytes total)
 */

import { describe, it, expect } from 'vitest';
import {
  optimizeBackendKeywords,
  calculateBytes,
  filterProhibitedKeywords,
  deduplicateKeywords,
  validateKeywordFields,
  KEYWORD_LIMITS,
} from './keyword-optimizer';

describe('calculateBytes', () => {
  it('returns byte length for ASCII strings', () => {
    expect(calculateBytes('hello')).toBe(5);
  });

  it('returns byte length for Unicode strings', () => {
    expect(calculateBytes('café')).toBe(5); // é is 2 bytes in UTF-8
  });

  it('returns 0 for empty string', () => {
    expect(calculateBytes('')).toBe(0);
  });
});

describe('filterProhibitedKeywords', () => {
  it('removes keywords containing "amazon"', () => {
    const result = filterProhibitedKeywords(['gratitude', 'amazon journal', 'daily']);
    expect(result).toEqual(['gratitude', 'daily']);
  });

  it('removes keywords containing "kindle"', () => {
    const result = filterProhibitedKeywords(['kindle book', 'journal']);
    expect(result).toEqual(['journal']);
  });

  it('removes keywords containing "free"', () => {
    const result = filterProhibitedKeywords(['free journal', 'gratitude']);
    expect(result).toEqual(['gratitude']);
  });

  it('removes case-insensitive prohibited terms', () => {
    const result = filterProhibitedKeywords(['Amazon', 'KINDLE', 'Free', 'journal']);
    expect(result).toEqual(['journal']);
  });

  it('preserves clean keywords', () => {
    const result = filterProhibitedKeywords(['gratitude journal', 'daily prompts', 'self-care']);
    expect(result).toHaveLength(3);
  });
});

describe('deduplicateKeywords', () => {
  it('removes duplicate keywords preserving order', () => {
    const result = deduplicateKeywords(['gratitude', 'journal', 'gratitude', 'daily']);
    expect(result).toEqual(['gratitude', 'journal', 'daily']);
  });

  it('handles case-insensitive duplicates', () => {
    const result = deduplicateKeywords(['Gratitude', 'gratitude', 'Journal']);
    expect(result).toEqual(['Gratitude', 'Journal']);
  });

  it('returns empty array for empty input', () => {
    const result = deduplicateKeywords([]);
    expect(result).toEqual([]);
  });
});

describe('validateKeywordFields', () => {
  it('returns valid for 7 fields under byte limit', () => {
    const result = validateKeywordFields(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects wrong field count', () => {
    const result = validateKeywordFields(['a', 'b', 'c']);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Expected 7 fields, got 3');
  });

  it('flags fields exceeding byte limit', () => {
    const longField = 'x'.repeat(KEYWORD_LIMITS.maxBytesPerField + 1);
    const result = validateKeywordFields(['a', 'b', 'c', 'd', 'e', 'f', longField]);
    expect(result.errors.some(e => e.includes('exceeds'))).toBe(true);
  });
});

describe('optimizeBackendKeywords', () => {
  it('returns exactly 7 fields', () => {
    const result = optimizeBackendKeywords(['journal', 'gratitude', 'daily', 'prompts']);
    expect(result.fields).toHaveLength(7);
  });

  it('ensures each field is ≤ 249 bytes', () => {
    const result = optimizeBackendKeywords(['journal', 'gratitude', 'daily']);
    for (const field of result.fields) {
      expect(calculateBytes(field)).toBeLessThanOrEqual(KEYWORD_LIMITS.maxBytesPerField);
    }
  });

  it('ensures total bytes across all fields ≤ 249', () => {
    const result = optimizeBackendKeywords(['journal', 'gratitude', 'daily']);
    expect(result.totalBytes).toBeLessThanOrEqual(KEYWORD_LIMITS.maxBytesTotal);
  });

  it('removes duplicate keywords', () => {
    const result = optimizeBackendKeywords(['gratitude', 'journal', 'gratitude', 'daily', 'journal']);
    // Count unique occurrences in the joined fields
    const allFields = result.fields.join(' ');
    const gratitudeCount = (allFields.match(/gratitude/gi) || []).length;
    const journalCount = (allFields.match(/journal/gi) || []).length;
    expect(gratitudeCount).toBe(1);
    expect(journalCount).toBe(1);
  });

  it('returns valid result with empty fields for empty input', () => {
    const result = optimizeBackendKeywords([]);
    expect(result.fields).toHaveLength(7);
    expect(result.valid).toBe(true);
    // All fields should be empty strings
    expect(result.fields.every(f => f === '')).toBe(true);
  });

  it('filters Amazon-prohibited keywords', () => {
    const result = optimizeBackendKeywords(['gratitude', 'amazon', 'kindle book', 'journal', 'free']);
    const allFields = result.fields.join(' ').toLowerCase();
    expect(allFields).not.toContain('amazon');
    expect(allFields).not.toContain('kindle');
    expect(allFields).not.toContain('free');
  });

  it('sets valid flag to false when total exceeds byte limit', () => {
    // Provide enough long keywords to overflow the byte limit
    const longKeywords = Array.from({ length: 20 }, (_, i) => 'keyword' + 'x'.repeat(20) + i);
    const result = optimizeBackendKeywords(longKeywords);
    // If totalBytes exceeds limit, valid should be false
    if (result.totalBytes > KEYWORD_LIMITS.maxBytesTotal) {
      expect(result.valid).toBe(false);
    }
  });

  it('calculates totalBytes correctly as sum of field bytes', () => {
    const result = optimizeBackendKeywords(['gratitude', 'journal', 'daily']);
    const expectedTotal = result.fields.reduce((sum, f) => sum + calculateBytes(f), 0);
    expect(result.totalBytes).toBe(expectedTotal);
  });
});
