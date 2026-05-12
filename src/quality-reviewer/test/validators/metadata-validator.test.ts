import { describe, it, expect } from 'vitest';
import { MetadataValidator } from '../../validators/metadata-validator';

describe('MetadataValidator', () => {
  let validator = new MetadataValidator();

  it('should pass title with readability >= 60', () => {
    const result = validator.validate({
      title: 'Simple guide to cooking',
      subtitle: 'Easy recipes for beginners',
      bullet1: 'Learn basic cooking',
      bullet2: 'Quick and easy recipes',
      bullet3: 'Step by step instructions',
      bullet4: 'Tips and tricks',
      bullet5: 'Family approved meals',
      description: 'A simple guide to cooking for beginners.',
      backendKeywords: ['cooking', 'recipes', 'easy meals'],
      categories: ['Cooking', 'Food & Drink'],
    });
    expect(result.isValid).toBe(true);
    expect(result.titleReadable).toBe(true);
  });

  it('should fail title with keyword stuffing', () => {
    const result = validator.validate({
      title: 'cooking recipes cooking recipes cooking recipes easy meals',
      bullet1: 'Learn basic cooking',
      bullet2: 'Quick recipes',
      bullet3: 'Step by step',
      bullet4: 'Tips and tricks',
      bullet5: 'Family meals',
      backendKeywords: ['cooking'],
      categories: ['Cooking'],
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('keyword'))).toBe(true);
  });

  it('should fail backend keywords > 249 bytes', () => {
    const result = validator.validate({
      title: 'Test Book',
      bullet1: 'Point 1',
      bullet2: 'Point 2',
      bullet3: 'Point 3',
      bullet4: 'Point 4',
      bullet5: 'Point 5',
      backendKeywords: Array(50).fill('keyword'),
      categories: ['Cooking', 'Food'],
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('bytes'))).toBe(true);
  });

    it('should pass with exactly 5 bullets', () => {
    const result = validator.validate({
      title: 'Test Book',
      bullet1: 'Learn cooking',
      bullet2: 'Quick recipes',
      bullet3: 'Easy steps',
      bullet4: 'Helpful tips',
      bullet5: 'Family meals',
      backendKeywords: ['cooking'],
      categories: ['Cooking', 'Food & Drink'],
    });
    expect(result.isValid).toBe(true);
    expect(result.bulletCount).toBe(5);
  });

  it('should fail with less than 5 bullets', () => {
    const result = validator.validate({
      title: 'Test Book',
      bullet1: 'Learn cooking',
      bullet2: 'Quick recipes',
      bullet3: 'Easy steps',
      backendKeywords: ['cooking'],
      categories: ['Cooking'],
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('bullet'))).toBe(true);
  });

  it('should pass with 2 categories', () => {
    const result = validator.validate({
      title: 'Test Book',
      bullet1: 'Learn cooking',
      bullet2: 'Quick recipes',
      bullet3: 'Easy steps',
      bullet4: 'Helpful tips',
      bullet5: 'Family meals',
      backendKeywords: ['cooking'],
      categories: ['Cooking', 'Food'],
    });
    expect(result.isValid).toBe(true);
  });

  it('should fail with missing title', () => {
    const result = validator.validate({
      bullet1: 'Point 1',
      bullet2: 'Point 2',
      bullet3: 'Point 3',
      bullet4: 'Point 4',
      bullet5: 'Point 5',
      backendKeywords: ['cooking'],
      categories: ['Cooking', 'Food'],
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('Title'))).toBe(true);
  });
});