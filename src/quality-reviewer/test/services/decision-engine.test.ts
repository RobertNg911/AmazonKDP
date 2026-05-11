import { describe, it, expect } from 'vitest';
import { DecisionEngine } from '../../services/decision-engine';

describe('DecisionEngine', () => {
  let engine = new DecisionEngine();

  it('should return GO when all validators pass', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('GO');
    expect(result.recommendations).toHaveLength(0);
  });

  it('should return NO-GO when PDF validation fails', () => {
    const results = {
      pdf: { isValid: false, errors: ['Margin too small'] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('NO-GO');
    expect(result.recommendations.length).toBeGreaterThan(0);
    expect(result.recommendations[0]).toContain('PDF');
  });

  it('should return NO-GO when uniqueness below 30%', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: false, uniquenessScore: 20, comparedBooks: ['book-0'], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('NO-GO');
    expect(result.recommendations.some(r => r.includes('Uniqueness'))).toBe(true);
  });

  it('should return NO-GO when AI disclosure not set', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: false, isDisclosed: false, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('NO-GO');
    expect(result.recommendations.some(r => r.includes('AI'))).toBe(true);
  });

  it('should return NO-GO when thumbnail not readable', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: false, isReadable: false, confidence: 0, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('NO-GO');
    expect(result.recommendations.some(r => r.includes('Thumbnail'))).toBe(true);
  });

  it('should return NO-GO when metadata fails', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: false, titleReadable: false, bulletCount: 3, backendBytes: 300, categories: ['Cooking'], errors: ['Too few bullets', 'Backend keywords exceed limit'] },
    };

    const result = engine.decide('book-1', results);
    expect(result.decision).toBe('NO-GO');
    expect(result.recommendations.some(r => r.includes('Metadata'))).toBe(true);
  });

  it('should generate readable report', () => {
    const results = {
      pdf: { isValid: true, errors: [] },
      uniqueness: { isValid: true, uniquenessScore: 70, comparedBooks: [], errors: [] },
      aiDisclosure: { isValid: true, isDisclosed: true, disclosureSource: 'metadata' as const, errors: [] },
      thumbnail: { isValid: true, isReadable: true, confidence: 0.8, errors: [] },
      metadata: { isValid: true, titleReadable: true, bulletCount: 5, backendBytes: 100, categories: ['Cooking'], errors: [] },
    };

    const reviewResult = engine.decide('book-1', results);
    const report = engine.generateReport(reviewResult);

    expect(report).toContain('Quality Review Report');
    expect(report).toContain('book-1');
    expect(report).toContain('GO');
  });
});