/**
 * KDP Spec Validator — Enforces KDP print specifications
 * Phase 3, Wave 1: MGN-03 — KDP spec validation (trim size, margins, bleed, DPI, page count)
 */

export interface KDPSpecResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface KDPValidationOptions {
  trimSize: string;
  pageCount: number;
  bleed: number;      // in points (9pt = 0.125")
  hasImages: boolean;
  imageDpi?: number;
}

const KDP_TRIM_SIZES = [
  '5.5x8.5',
  '6x9',
  '7x10',
  '8.5x11',
  '8x10',
  '5x8',
];

const KDP_PAGE_LIMITS = { MIN: 24, MAX: 828 };
const KDP_BLEED_REQUIRED = 9; // 9pt = 0.125"

/**
 * Validate a book configuration against KDP print specifications.
 * Checks trim size, page count (even, within limits), bleed, and image DPI.
 */
export function validateKDPSpecs(options: KDPValidationOptions): KDPSpecResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Validate trim size
  if (!KDP_TRIM_SIZES.includes(options.trimSize)) {
    errors.push(`Invalid trim size: ${options.trimSize}`);
  }

  // 2. Validate page count (must be even, within limits)
  if (options.pageCount % 2 !== 0) {
    errors.push(`Page count must be even (got ${options.pageCount})`);
  }
  if (options.pageCount < KDP_PAGE_LIMITS.MIN || options.pageCount > KDP_PAGE_LIMITS.MAX) {
    errors.push(`Page count must be between ${KDP_PAGE_LIMITS.MIN}-${KDP_PAGE_LIMITS.MAX}`);
  }

  // 3. Validate bleed
  if (options.bleed < KDP_BLEED_REQUIRED) {
    warnings.push(`Bleed should be 0.125" (${KDP_BLEED_REQUIRED}pt) for edge-to-edge content, got ${options.bleed}pt`);
  }

  // 4. Validate DPI for images
  if (options.hasImages && options.imageDpi !== undefined && options.imageDpi < 300) {
    warnings.push(`Image DPI (${options.imageDpi}) is below KDP minimum of 300 DPI`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
