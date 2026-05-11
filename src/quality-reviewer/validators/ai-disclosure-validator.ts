import type { AIDisclosureResult } from '../types/result';

export class AIDisclosureValidator {
  validate(metadata: {
    aiGeneratedText?: boolean;
    aiGeneratedImages?: boolean;
    aiGeneratedTranslation?: boolean;
  }): AIDisclosureResult {
    const errors: string[] = [];

    const isDisclosed =
      metadata.aiGeneratedText === true ||
      metadata.aiGeneratedImages === true ||
      metadata.aiGeneratedTranslation === true;

    if (!isDisclosed) {
      errors.push('AI disclosure not set to YES — Amazon 2025+ policy requires disclosure');
    }

    return {
      isValid: isDisclosed,
      isDisclosed,
      disclosureSource: 'metadata',
      errors,
    };
  }

  validateListingDisclosure(listing: {
    title?: string;
    description?: string;
  }): AIDisclosureResult {
    const errors: string[] = [];

    const disclosurePhrases = [
      'ai-generated',
      'created with ai',
      'artificial intelligence',
      'ai-assisted',
    ];

    const hasDisclosure = disclosurePhrases.some((phrase) =>
      listing.title?.toLowerCase().includes(phrase) ||
      listing.description?.toLowerCase().includes(phrase)
    );

    if (!hasDisclosure) {
      errors.push('Listing does not contain AI disclosure language');
    }

    return {
      isValid: hasDisclosure,
      isDisclosed: hasDisclosure,
      disclosureSource: 'listing',
      errors,
    };
  }
}