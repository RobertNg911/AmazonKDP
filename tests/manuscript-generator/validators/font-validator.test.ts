/**
 * Font Embedding Validator tests — TDD RED phase
 * Phase 3, Wave 1: MGN-05 — Font embedding validation
 */
import { describe, it, expect } from 'vitest';
import { validateFontEmbedding, validateNonLatinFonts, getFontReport } from '../../../src/manuscript-generator/validators/font-validator.js';
import path from 'path';
import os from 'os';

describe('Font Validator', () => {
  describe('validateFontEmbedding', () => {
    it('should return a FontValidationResult with valid, fonts, errors, warnings properties', async () => {
      const result = await validateFontEmbedding('/nonexistent/test.pdf');
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('fonts');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
      expect(Array.isArray(result.fonts)).toBe(true);
      expect(Array.isArray(result.errors)).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
    });
  });

  describe('validateNonLatinFonts', () => {
    it('should return a FontValidationResult', async () => {
      const result = await validateNonLatinFonts('/nonexistent/test.pdf');
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('fonts');
      expect(result).toHaveProperty('warnings');
    });
  });

  describe('getFontReport', () => {
    it('should generate a readable report string', async () => {
      const result = await validateFontEmbedding('/nonexistent/test.pdf');
      const report = getFontReport(result);
      expect(typeof report).toBe('string');
      expect(report.length).toBeGreaterThan(0);
      expect(report).toContain('Font Embedding Report');
    });
  });
});
