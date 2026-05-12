/**
 * Tests for AI Disclosure Checker tool
 * Validates Amazon 2025+ AI disclosure policy compliance
 */

import { describe, it, expect } from 'vitest';
import {
  checkAiDisclosureCompliance,
  addAiDisclosure,
  getRecommendedDisclosure,
  validateDisclosurePlacement,
  RECOMMENDED_DISCLOSURES,
} from './ai-disclosure-checker';

import type { ListingData } from '../types/listing-types';

const createBaseListing = (overrides: Partial<ListingData> = {}): ListingData => ({
  title: 'Gratitude Journal for Women',
  subtitle: 'Daily Prompts for Self-Reflection',
  bulletPoints: [
    'Premium quality journal with 120 pages',
    'Beautiful matte cover design',
    'Perfect size for travel and daily use',
    'Makes an ideal gift for loved ones',
    'High-quality paper for all pen types',
  ],
  productDescription: 'Discover the power of daily gratitude with this beautifully designed journal.',
  backendKeywords: ['gratitude', 'journal', 'daily', 'prompts', 'self-care', 'reflection', 'wellness'],
  categories: ['Self-Help > Journals & Goal Setting'],
  ...overrides,
});

describe('checkAiDisclosureCompliance', () => {
  it('returns compliant=true when disclosure text is present in description', () => {
    const listing = createBaseListing({
      productDescription: `This journal helps you build a daily gratitude habit.\n\n${RECOMMENDED_DISCLOSURES[0]}`,
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(true);
  });

  it('returns compliant=false when no disclosure text present', () => {
    const listing = createBaseListing({
      productDescription: 'This is a simple product description without any AI disclosure.',
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(false);
    expect(result.issues.some(i => i.includes('AI disclosure'))).toBe(true);
  });

  it('returns compliant=false when description is empty', () => {
    const listing = createBaseListing({
      productDescription: '',
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(false);
    expect(result.issues.some(i => i.includes('empty'))).toBe(true);
  });

  it('returns compliant with disclosure text containing "AI-assisted" terminology', () => {
    const listing = createBaseListing({
      productDescription: `Beautiful journal for daily reflection.\n\nThis book was created using AI-assisted technology.`,
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(true);
  });

  it('returns compliant with disclosure text containing "created using AI"', () => {
    const listing = createBaseListing({
      productDescription: `Daily prompts for mindfulness.\n\nCreated using AI technology.`,
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(true);
  });

  it('detects AI disclosure in bullet points but missing in description', () => {
    const listing = createBaseListing({
      bulletPoints: [
        'AI-generated content for unique prompts',
        'Premium quality journal with 120 pages',
      ],
      productDescription: 'Simple description without disclosure.',
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.compliant).toBe(false);
  });

  it('always requires disclosure (disclosureRequired is true)', () => {
    const listing = createBaseListing();
    const result = checkAiDisclosureCompliance(listing);
    expect(result.disclosureRequired).toBe(true);
  });

  it('returns recommended disclosure text', () => {
    const listing = createBaseListing({
      productDescription: `Description.\n\n${RECOMMENDED_DISCLOSURES[1]}`,
    });
    const result = checkAiDisclosureCompliance(listing);
    expect(result.recommendedDisclosureText).toBeTruthy();
    expect(typeof result.recommendedDisclosureText).toBe('string');
  });
});

describe('addAiDisclosure', () => {
  it('prepends disclosure text when none present', () => {
    const description = 'This is a product description.';
    const result = addAiDisclosure(description, 'AI disclosure text.');
    expect(result).toContain(description);
    expect(result).toContain('AI disclosure text.');
    // Should be appended after description on new line
    expect(result).toContain('\n\nAI disclosure text.');
  });

  it('returns original description unchanged when disclosure already present', () => {
    const description = `Original text.\n\n${RECOMMENDED_DISCLOSURES[0]}`;
    const result = addAiDisclosure(description);
    expect(result).toBe(description);
  });

  it('uses default disclosure text when none provided', () => {
    const description = 'Product description here.';
    const result = addAiDisclosure(description);
    expect(result).toContain(RECOMMENDED_DISCLOSURES[0]);
  });

  it('handles empty description by returning just the disclosure', () => {
    const result = addAiDisclosure('', 'Disclosure text.');
    expect(result).toContain('Disclosure text.');
  });
});

describe('getRecommendedDisclosure', () => {
  it('returns cover-only disclosure when only hasAiCover is true', () => {
    const result = getRecommendedDisclosure({ hasAiCover: true });
    expect(result.toLowerCase()).toContain('cover');
    expect(result.toLowerCase()).toContain('artificial intelligence');
  });

  it('returns content disclosure when only hasAiContent is true', () => {
    const result = getRecommendedDisclosure({ hasAiContent: true });
    expect(result.toLowerCase()).toContain('ai-assisted');
  });

  it('returns combined disclosure when both cover and content use AI', () => {
    const result = getRecommendedDisclosure({ hasAiCover: true, hasAiContent: true });
    expect(result.toLowerCase()).toContain('cover');
    expect(result.toLowerCase()).toContain('ai-assisted');
  });

  it('returns default disclosure when no AI usage context provided', () => {
    const result = getRecommendedDisclosure({});
    expect(result).toBe(RECOMMENDED_DISCLOSURES[0]);
  });

  it('includes AI title disclosure when hasAiTitle is true', () => {
    const result = getRecommendedDisclosure({ hasAiTitle: true });
    expect(result.toLowerCase()).toContain('ai-assisted');
  });

  it('produces different text for cover-only vs content+cover', () => {
    const coverOnly = getRecommendedDisclosure({ hasAiCover: true });
    const coverAndContent = getRecommendedDisclosure({ hasAiCover: true, hasAiContent: true });
    expect(coverOnly).not.toBe(coverAndContent);
  });
});

describe('validateDisclosurePlacement', () => {
  it('returns valid when disclosure is properly placed', () => {
    const description = `Product description with details.\n\n${RECOMMENDED_DISCLOSURES[0]}`;
    const result = validateDisclosurePlacement(description);
    expect(result.valid).toBe(true);
  });

  it('returns invalid when description is empty', () => {
    const result = validateDisclosurePlacement('');
    expect(result.valid).toBe(false);
    expect(result.message).toContain('empty');
  });

  it('returns invalid when no AI disclosure found', () => {
    const result = validateDisclosurePlacement('No disclosure here.');
    expect(result.valid).toBe(false);
    expect(result.message).toContain('No AI disclosure found');
  });
});
