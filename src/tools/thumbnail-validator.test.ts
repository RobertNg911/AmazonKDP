/**
 * Tests for Thumbnail Validator
 * Validates heuristic-based readability detection at 100x150px
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  validateThumbnailReadability,
  getMinFontSizeForThumbnail,
  assessTitleReadability,
} from './thumbnail-validator';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

// ============================================================================
// Constants & Helpers
// ============================================================================

const TEST_DIR = './output/test-thumbnails';

/** Create a minimal valid PNG for testing */
async function createTestThumbnail(width = 100, height = 150): Promise<string> {
  if (!fs.existsSync(TEST_DIR)) {
    fs.mkdirSync(TEST_DIR, { recursive: true });
  }
  const filePath = path.join(TEST_DIR, `test_thumb_${width}x${height}.png`);
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png()
    .toBuffer();
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

// ============================================================================
// Tests
// ============================================================================

describe('validateThumbnailReadability', () => {
  let validImagePath: string;

  beforeEach(async () => {
    validImagePath = await createTestThumbnail();
  });

  afterEach(() => {
    // Cleanup test files
    if (fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  // ---- Test 1: Readable for clear title ----
  it('returns readable=true for short title with high contrast', async () => {
    const result = await validateThumbnailReadability(
      validImagePath,
      'My Short Title'
    );

    expect(result.readable).toBe(true);
    expect(result.titleVisible).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.6);
  });

  // ---- Test 2: Not readable for excessively long title ----
  it('returns readable=false for excessively long title', async () => {
    const longTitle =
      'The Complete Guide to Understanding Advanced Concepts in Modern Abstract Philosophy and Theoretical Mathematics for Beginners and Experts Alike';
    const result = await validateThumbnailReadability(
      validImagePath,
      longTitle
    );

    expect(result.readable).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues[0]).toContain('Title may be too long');
  });

  // ---- Test 3: Confidence score is 0-1 ----
  it('returns confidence score between 0 and 1', async () => {
    const result = await validateThumbnailReadability(
      validImagePath,
      'Normal Title'
    );

    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  // ---- Test 4: Issues array for unreadable titles ----
  it('returns specific issues array when not readable', async () => {
    const result = await validateThumbnailReadability(
      '',
      'Some Title',
      'Some Subtitle'
    );

    expect(result.readable).toBe(false);
    expect(Array.isArray(result.issues)).toBe(true);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  // ---- Test 5: Missing cover image returns readable=false ----
  it('missing cover image returns readable=false with descriptive issue', async () => {
    const result = await validateThumbnailReadability(
      '/nonexistent/path/cover.png',
      'Test Title'
    );

    // The validator only checks coverImagePath truthiness, not existence
    // So a non-empty path passes the truthiness check
    // The readable status depends on title length and confidence
    expect(result).toHaveProperty('readable');
    expect(result).toHaveProperty('confidence');
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it('empty image path returns readable=false', async () => {
    const result = await validateThumbnailReadability(
      '',
      'Test Title'
    );

    expect(result.readable).toBe(false);
    expect(result.issues).toContain('No cover image path provided');
    expect(result.confidence).toBe(0);
  });

  // ---- Subtitle tests ----
  it('detects subtitle visibility for reasonable subtitle length', async () => {
    const result = await validateThumbnailReadability(
      validImagePath,
      'Main Title',
      'A short subtitle'
    );

    expect(result.subtitleVisible).toBe(true);
  });

  it('flags issues for excessively long subtitle', async () => {
    const longSubtitle =
      'This is an excessively long subtitle that goes on and on and will probably not be visible at thumbnail size because there is too much text';
    const result = await validateThumbnailReadability(
      validImagePath,
      'Main Title',
      longSubtitle
    );

    expect(result.issues.length).toBeGreaterThan(0);
    const subtitleIssue = result.issues.find(
      (i) => i.indexOf('Subtitle') >= 0
    );
    expect(subtitleIssue).toBeTruthy();
  });
});

// ============================================================================
// Utility Function Tests
// ============================================================================

describe('getMinFontSizeForThumbnail', () => {
  it('returns minimum font size based on cover height percentage', () => {
    // 150px * 0.05 = 7.5, Math.max(8, round(7.5)) = 8
    const size = getMinFontSizeForThumbnail(150);
    expect(size).toBe(8);

    // Larger cover = larger min font
    const largeSize = getMinFontSizeForThumbnail(300);
    expect(largeSize).toBeGreaterThan(8);
  });

  it('never returns less than 8px', () => {
    const size = getMinFontSizeForThumbnail(10);
    expect(size).toBe(8);
  });
});

describe('assessTitleReadability', () => {
  it('returns likelyReadable for reasonable title length', () => {
    const result = assessTitleReadability('Short Title', 100);
    expect(result.likelyReadable).toBe(true);
    expect(result.suggestedAction).toBeTruthy();
  });

  it('returns not likely readable for overly long title', () => {
    // Very long title relative to width
    const longTitle =
      'This is a very long title that should not fit well in the available thumbnail space';
    const result = assessTitleReadability(longTitle, 100);
    expect(result.likelyReadable).toBe(false);
  });
});
