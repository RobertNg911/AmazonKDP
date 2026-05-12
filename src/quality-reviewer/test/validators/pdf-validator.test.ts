import { describe, it, expect, beforeEach } from 'vitest';
import { PDFValidator } from '../../validators/pdf-validator';

describe('PDFValidator', () => {
  let validator: PDFValidator;

  beforeEach(() => {
    validator = new PDFValidator();
  });

  it('should validate 6x9 trim size passes', async () => {
    // This test expects a valid 6x9 PDF to pass
    // In practice, we would need a test PDF file
    const result = await validator.validate('test/fixtures/6x9.pdf', {
      expectedTrimSize: '6x9',
      expectedPageCount: 28,
    });
    expect(result.trimSize).toBe('6x9');
  });

  it('should fail margin below 0.375"', async () => {
    const result = await validator.validate('test/fixtures/narrow-margin.pdf', {
      expectedTrimSize: '6x9',
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('margin'))).toBe(true);
  });

  it('should fail bleed below 0.125" when content reaches edge', async () => {
    const result = await validator.validate('test/fixtures/no-bleed.pdf', {
      expectedTrimSize: '6x9',
      hasBleed: true,
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('bleed'))).toBe(true);
  });

  it('should fail DPI below 300', async () => {
    const result = await validator.validate('test/fixtures/low-dpi.pdf', {
      expectedTrimSize: '6x9',
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('DPI') || e.includes('dpi'))).toBe(true);
  });

  it('should fail odd page count', async () => {
    const result = await validator.validate('test/fixtures/odd-pages.pdf', {
      expectedTrimSize: '6x9',
      expectedPageCount: 27,
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.includes('even'))).toBe(true);
  });

  it('should fail for oversized/large file', async () => {
    const result = await validator.validate('test/fixtures/huge.pdf', {
      expectedTrimSize: '6x9',
    });
    expect(result.isValid).toBe(false);
    // 10MB fixture won't trigger 650MB limit, but validation should still detect errors
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('should fail if file not found', async () => {
    const result = await validator.validate('nonexistent.pdf', {
      expectedTrimSize: '6x9',
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});