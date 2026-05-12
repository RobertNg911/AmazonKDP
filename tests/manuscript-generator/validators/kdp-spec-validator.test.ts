/**
 * KDP Spec Validator tests — TDD RED phase
 * Phase 3, Wave 1: MGN-03 — KDP spec validation
 */
import { describe, it, expect } from 'vitest';
import { validateKDPSpecs, KDPSpecResult, KDPValidationOptions } from '../../../src/manuscript-generator/validators/kdp-spec-validator.js';
import { KDPTrimSize } from '../../../src/manuscript-generator/types/config.js';

describe('KDP Spec Validator', () => {
  describe('validateTrimSize', () => {
    it('should accept all KDP trim sizes (5.5x8.5, 6x9, 7x10, 8.5x11, 8x10, 5x8)', () => {
      const sizes = Object.values(KDPTrimSize);
      for (const size of sizes) {
        const result = validateKDPSpecs({
          trimSize: size,
          pageCount: 100,
          bleed: 9,
          hasImages: false,
        });
        // Trim size alone shouldn't cause errors
        expect(result.errors.filter(e => e.includes('trim size'))).toHaveLength(0);
      }
    });
  });

  describe('validatePageCount', () => {
    it('should ensure even number between 24-828 pages for B&W paperback', () => {
      const valid = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 100,
        bleed: 9,
        hasImages: false,
      });
      expect(valid.valid).toBe(true);

      const odd = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 101,
        bleed: 9,
        hasImages: false,
      });
      expect(odd.valid).toBe(false);
      expect(odd.errors.some(e => e.includes('even'))).toBe(true);

      const tooLow = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 10,
        bleed: 9,
        hasImages: false,
      });
      expect(tooLow.valid).toBe(false);
      expect(tooLow.errors.some(e => e.includes('between'))).toBe(true);
    });
  });

  describe('validateBleed', () => {
    it('should warn when bleed is below 0.125" (9pt) for edge-to-edge content', () => {
      const result = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 100,
        bleed: 0, // No bleed
        hasImages: true,
      });
      expect(result.warnings.some(w => w.includes('Bleed'))).toBe(true);
    });
  });

  describe('validateDpi', () => {
    it('should warn when image DPI is below 300', () => {
      const result = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 100,
        bleed: 9,
        hasImages: true,
        imageDpi: 150,
      });
      expect(result.warnings.some(w => w.includes('DPI'))).toBe(true);
    });

    it('should not warn when image DPI is 300 or above', () => {
      const result = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 100,
        bleed: 9,
        hasImages: true,
        imageDpi: 300,
      });
      expect(result.warnings.some(w => w.includes('DPI'))).toBe(false);
    });
  });

  describe('validate', () => {
    it('should return detailed report with pass/fail for each spec item', () => {
      const result = validateKDPSpecs({
        trimSize: KDPTrimSize['6x9'],
        pageCount: 100,
        bleed: 9,
        hasImages: false,
      });
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
      expect(Array.isArray(result.errors)).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
    });
  });
});
