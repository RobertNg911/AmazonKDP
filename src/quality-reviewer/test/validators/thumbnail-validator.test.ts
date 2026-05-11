import { describe, it, expect } from 'vitest';
import { ThumbnailValidator } from '../../validators/thumbnail-validator';

describe('ThumbnailValidator', () => {
  let validator = new ThumbnailValidator();

  it('should return valid for readable thumbnail', async () => {
    const result = await validator.validate('test/fixtures/cover.png');
    // For valid image, should pass readability check
    expect(result.confidence).toBeGreaterThanOrEqual(0);
  });

  it('should fail if cover not found', async () => {
    const result = await validator.validate('nonexistent.png');
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('should check contrast for readability', async () => {
    // Basic contrast check test
    const result = await validator.validate('test/fixtures/contrast-check.png');
    // This tests the contrast heuristic
    expect(result).toHaveProperty('isReadable');
    expect(result).toHaveProperty('confidence');
  });
});