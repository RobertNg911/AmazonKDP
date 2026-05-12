import type { MetadataResult } from '../types/result';

const BACKEND_MAX_BYTES = 249;
const MIN_BULLETS = 5;
const MAX_BULLETS = 5;
const MIN_CATEGORIES = 2;
const MAX_CATEGORIES = 2;
const MIN_READABILITY = 50;

export class MetadataValidator {
  validate(listing: {
    title?: string;
    subtitle?: string;
    bullet1?: string;
    bullet2?: string;
    bullet3?: string;
    bullet4?: string;
    bullet5?: string;
    description?: string;
    backendKeywords?: string[];
    categories?: string[];
  }): MetadataResult {
    const errors: string[] = [];

    let titleReadable = false;
    let titleFleschKincaid = 0;

    if (listing.title) {
      titleFleschKincaid = this.calculateFleschKincaid(listing.title);
      titleReadable = titleFleschKincaid >= MIN_READABILITY;

      if (!titleReadable) {
        errors.push(`Title readability score (${titleFleschKincaid.toFixed(0)}) below minimum (${MIN_READABILITY})`);
      }

      const titleWords = listing.title.toLowerCase().split(/\s+/);
      const uniqueWords = new Set(titleWords);
      if (titleWords.length > 7 && uniqueWords.size < titleWords.length * 0.7) {
        errors.push('Title appears to have keyword stuffing (too many repeated words)');
      }
    } else {
      errors.push('Title is missing');
    }

    const bullets = [
      listing.bullet1,
      listing.bullet2,
      listing.bullet3,
      listing.bullet4,
      listing.bullet5,
    ].filter(Boolean);

    if (bullets.length < MIN_BULLETS) {
      errors.push(`Too few bullet points (${bullets.length}) — minimum ${MIN_BULLETS} required`);
    } else if (bullets.length > MAX_BULLETS) {
      errors.push(`Too many bullet points (${bullets.length}) — recommend ${MAX_BULLETS}`);
    }

    const backendKeywords = listing.backendKeywords || [];
    const backendBytes = backendKeywords
      .join(' ')
      .split('')
      .reduce((acc, char) => {
        const code = char.charCodeAt(0);
        return acc + (code > 127 ? 2 : 1);
      }, 0);

    if (backendBytes > BACKEND_MAX_BYTES) {
      errors.push(`Backend keywords (${backendBytes} bytes) exceed ${BACKEND_MAX_BYTES} byte limit`);
    }

    const categories = listing.categories || [];
    if (categories.length < MIN_CATEGORIES) {
      errors.push(`Too few categories (${categories.length}) — minimum ${MIN_CATEGORIES} required`);
    } else if (categories.length > MAX_CATEGORIES) {
      errors.push(`Too many categories (${categories.length}) — recommend ${MAX_CATEGORIES}`);
    }

    return {
      isValid: errors.length === 0,
      titleReadable,
      titleFleschKincaid,
      bulletCount: bullets.length,
      backendBytes,
      categories,
      errors,
    };
  }

  private calculateFleschKincaid(text: string): number {
    const words = text.split(/\s+/).filter(Boolean).length;
    const sentences = text.split(/[.!?]+/).filter(Boolean).length;
    const syllables = this.countSyllables(text);

    if (words === 0 || sentences === 0) return 0;

    const score = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
    return Math.max(0, Math.min(100, score));
  }

  private countSyllables(text: string): number {
    return text
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .replace(/[^aeiouy]+/g, ' ')
      .split(' ')
      .filter(Boolean).length;
  }
}