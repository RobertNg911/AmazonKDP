import { describe, it, expect } from 'vitest';
import { AIDisclosureValidator } from '../../validators/ai-disclosure-validator';

describe('AIDisclosureValidator', () => {
  let validator = new AIDisclosureValidator();

  it('should return valid when AI disclosure YES in metadata', () => {
    const result = validator.validate({
      aiGeneratedText: true,
      aiGeneratedImages: true,
      aiGeneratedTranslation: false,
    });
    expect(result.isValid).toBe(true);
    expect(result.isDisclosed).toBe(true);
  });

  it('should return invalid when AI disclosure not set', () => {
    const result = validator.validate({
      aiGeneratedText: false,
      aiGeneratedImages: false,
      aiGeneratedTranslation: false,
    });
    expect(result.isValid).toBe(false);
    expect(result.isDisclosed).toBe(false);
  });

  it('should validate listing disclosure when present', () => {
    const result = validator.validateListingDisclosure({
      title: 'AI-Generated Cookbook',
      description: 'This book was created with artificial intelligence.',
    });
    expect(result.isValid).toBe(true);
    expect(result.disclosureSource).toBe('listing');
  });

  it('should fail listing disclosure when not present', () => {
    const result = validator.validateListingDisclosure({
      title: 'My Cookbook',
      description: 'A great cookbook for beginners.',
    });
    expect(result.isValid).toBe(false);
  });
});