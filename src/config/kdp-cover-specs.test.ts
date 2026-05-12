/**
 * Tests for KDP Cover Specifications
 * Validates dimension calculations for all KDP trim sizes and paper types
 */

import { describe, it, expect } from 'vitest';
import {
  calculateCoverDimensions,
  calculateSpineWidth,
  getCoverPixelDimensions,
  getFrontCoverPixelDimensions,
  isValidTrimSize,
  isValidPaperType,
  KdpCoverSpecs,
  KDP_TRIM_SIZES,
  PAPER_THICKNESS,
  SPINE_LIMITS,
} from './kdp-cover-specs';
import { CoverDimensions } from '../shared/types/cover-types';

describe('calculateCoverDimensions', () => {
  it('returns correct dimensions for 6x9 with 100 pages white paper', () => {
    const dims = calculateCoverDimensions('6x9', 100, 'white');
    expect(dims.frontWidth).toBe(6);
    expect(dims.frontHeight).toBe(9);
    // 100 * 0.0025 = 0.25 in, clamped to min 0.25
    expect(dims.spineWidth).toBeCloseTo(0.25, 2);
    // total = front + spine + back
    expect(dims.totalWidth).toBeCloseTo(6 + 0.25 + 6, 2);
    expect(dims.bleed).toBe(0.125);
    expect(dims.dpi).toBe(300);
  });

  it('returns correct dimensions for 8.5x11 with 200 pages cream paper', () => {
    const dims = calculateCoverDimensions('8.5x11', 200, 'cream');
    expect(dims.frontWidth).toBe(8.5);
    expect(dims.frontHeight).toBe(11);
    // 200 * 0.0028 = 0.56 in
    expect(dims.spineWidth).toBeCloseTo(0.56, 2);
    // total = front + spine + back
    expect(dims.totalWidth).toBeCloseTo(8.5 + 0.56 + 8.5, 2);
    expect(dims.bleed).toBe(0.125);
    expect(dims.dpi).toBe(300);
  });

  it('throws descriptive error for unknown trim size', () => {
    expect(() => calculateCoverDimensions('3x5', 100, 'white')).toThrow(
      /Unknown trim size/
    );
  });
});

describe('calculateSpineWidth', () => {
  it('returns ~0.25in for 100 pages white (0.0025 × 100 = 0.25in)', () => {
    const spine = calculateSpineWidth(100, 'white');
    expect(spine).toBeCloseTo(0.25, 2);
  });

  it('returns ~0.56in for 200 pages cream (0.0028 × 200 = 0.56in)', () => {
    const spine = calculateSpineWidth(200, 'cream');
    expect(spine).toBeCloseTo(0.56, 2);
  });

  it('clamps to min 0.25in for very low page count', () => {
    const spine = calculateSpineWidth(10, 'white');
    expect(spine).toBe(SPINE_LIMITS.min);
    expect(spine).toBe(0.25);
  });

  it('clamps to max 2.0in for very high page count', () => {
    const spine = calculateSpineWidth(1000, 'white');
    expect(spine).toBe(SPINE_LIMITS.max);
    expect(spine).toBe(2.0);
  });
});

describe('getCoverPixelDimensions', () => {
  it('calculates pixel dimensions at 300 DPI', () => {
    const dims: CoverDimensions = {
      frontWidth: 6,
      frontHeight: 9,
      spineWidth: 0.25,
      totalWidth: 12.25,
      bleed: 0.125,
      dpi: 300,
    };
    const pixels = getCoverPixelDimensions(dims);
    expect(pixels.width).toBe(Math.round(12.25 * 300));
    expect(pixels.height).toBe(Math.round(9 * 300));
  });
});

describe('getFrontCoverPixelDimensions', () => {
  it('calculates front cover pixel dimensions at 300 DPI', () => {
    const dims: CoverDimensions = {
      frontWidth: 6,
      frontHeight: 9,
      spineWidth: 0.25,
      totalWidth: 12.25,
      bleed: 0.125,
      dpi: 300,
    };
    const pixels = getFrontCoverPixelDimensions(dims);
    expect(pixels.width).toBe(Math.round(6 * 300));
    expect(pixels.height).toBe(Math.round(9 * 300));
  });
});

describe('isValidTrimSize', () => {
  it('returns true for valid trim sizes', () => {
    expect(isValidTrimSize('6x9')).toBe(true);
    expect(isValidTrimSize('8.5x11')).toBe(true);
    expect(isValidTrimSize('5x8')).toBe(true);
  });

  it('returns false for invalid trim sizes', () => {
    expect(isValidTrimSize('3x5')).toBe(false);
    expect(isValidTrimSize('')).toBe(false);
  });
});

describe('isValidPaperType', () => {
  it('returns true for valid paper types', () => {
    expect(isValidPaperType('white')).toBe(true);
    expect(isValidPaperType('cream')).toBe(true);
    expect(isValidPaperType('premium')).toBe(true);
  });

  it('returns false for invalid paper types', () => {
    expect(isValidPaperType('cardboard')).toBe(false);
    expect(isValidPaperType('')).toBe(false);
  });
});

describe('KdpCoverSpecs class', () => {
  it('provides static convenience methods', () => {
    const dims = KdpCoverSpecs.calculate('6x9', 100, 'white');
    expect(dims.spineWidth).toBeCloseTo(0.25, 2);

    const spine = KdpCoverSpecs.calculateSpine(200, 'cream');
    expect(spine).toBeCloseTo(0.56, 2);

    const sizes = KdpCoverSpecs.getSupportedTrimSizes();
    expect(sizes).toContain('6x9');

    const papers = KdpCoverSpecs.getSupportedPaperTypes();
    expect(papers).toContain('white');
  });

  it('getTrimSize returns undefined for unknown size', () => {
    const result = KdpCoverSpecs.getTrimSize('3x5');
    expect(result).toBeUndefined();
  });
});

describe('PAPER_THICKNESS constants', () => {
  it('has expected thickness values', () => {
    expect(PAPER_THICKNESS.white).toBe(0.0025);
    expect(PAPER_THICKNESS.cream).toBe(0.0028);
    expect(PAPER_THICKNESS.premium).toBe(0.0032);
  });
});

describe('SPINE_LIMITS constants', () => {
  it('has expected min and max', () => {
    expect(SPINE_LIMITS.min).toBe(0.25);
    expect(SPINE_LIMITS.max).toBe(2.0);
  });
});
