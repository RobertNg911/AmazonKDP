/**
 * KDP Cover Specifications
 * Handles dimension calculations for all KDP trim sizes and paper types
 */

import { KdpTrimSize, PaperType } from '../shared/types/book-types';
import { CoverDimensions } from '../shared/types/cover-types';

/**
 * Standard KDP trim sizes with their dimensions in inches
 */
export const KDP_TRIM_SIZES: Record<string, KdpTrimSize> = {
  '5x8': { widthInches: 5, heightInches: 8, bleed: 0.125, safeZone: 0.125 },
  '5.5x8.5': { widthInches: 5.5, heightInches: 8.5, bleed: 0.125, safeZone: 0.125 },
  '6x9': { widthInches: 6, heightInches: 9, bleed: 0.125, safeZone: 0.125 },
  '8.5x11': { widthInches: 8.5, heightInches: 11, bleed: 0.125, safeZone: 0.125 },
};

/**
 * Paper type thickness in inches per page
 * Standard KDP values for spine calculation
 */
export const PAPER_THICKNESS: Record<PaperType, number> = {
  white: 0.0025,
  cream: 0.0028,
  premium: 0.0032,
};

/**
 * KDP minimum and maximum spine widths in inches
 */
export const SPINE_LIMITS = {
  min: 0.25,
  max: 2.0,
};

/**
 * KDP required DPI for cover uploads
 */
export const COVER_DPI = 300;

/**
 * Calculate spine width based on page count and paper type
 * @param pageCount - Number of pages in the book
 * @param paperType - Type of paper (white, cream, premium)
 * @returns Spine width in inches, clamped to KDP limits
 */
export function calculateSpineWidth(pageCount: number, paperType: PaperType): number {
  const thickness = PAPER_THICKNESS[paperType];
  const spineWidth = pageCount * thickness;
  
  // Clamp to KDP limits
  return Math.max(SPINE_LIMITS.min, Math.min(SPINE_LIMITS.max, spineWidth));
}

/**
 * Calculate complete cover dimensions for a book
 * @param trimSize - Trim size name (e.g., "6x9")
 * @param pageCount - Number of pages in the book
 * @param paperType - Type of paper used
 * @returns Complete cover dimensions including front, spine, back, and total
 */
export function calculateCoverDimensions(
  trimSize: string,
  pageCount: number,
  paperType: PaperType
): CoverDimensions {
  const trim = KDP_TRIM_SIZES[trimSize];
  
  if (!trim) {
    throw new Error(`Unknown trim size: ${trimSize}. Valid sizes: ${Object.keys(KDP_TRIM_SIZES).join(', ')}`);
  }
  
  const spineWidth = calculateSpineWidth(pageCount, paperType);
  const frontWidth = trim.widthInches;
  const frontHeight = trim.heightInches;
  
  // Total width = front + spine + back (same as front)
  const totalWidth = frontWidth + spineWidth + frontWidth;
  
  return {
    frontWidth,
    frontHeight,
    spineWidth,
    totalWidth,
    bleed: trim.bleed,
    dpi: COVER_DPI,
  };
}

/**
 * Get pixel dimensions for cover generation
 * @param dimensions - Cover dimensions in inches
 * @returns Width and height in pixels at specified DPI
 */
export function getCoverPixelDimensions(dimensions: CoverDimensions): { width: number; height: number } {
  return {
    width: Math.round(dimensions.totalWidth * dimensions.dpi),
    height: Math.round(dimensions.frontHeight * dimensions.dpi),
  };
}

/**
 * Get front cover pixel dimensions (for Stability AI generation)
 * @param dimensions - Cover dimensions in inches
 * @returns Width and height in pixels
 */
export function getFrontCoverPixelDimensions(dimensions: CoverDimensions): { width: number; height: number } {
  return {
    width: Math.round(dimensions.frontWidth * dimensions.dpi),
    height: Math.round(dimensions.frontHeight * dimensions.dpi),
  };
}

/**
 * Validate trim size is supported by KDP
 * @param trimSize - Trim size name to validate
 * @returns true if valid KDP trim size
 */
export function isValidTrimSize(trimSize: string): boolean {
  return trimSize in KDP_TRIM_SIZES;
}

/**
 * Validate paper type is supported by KDP
 * @param paperType - Paper type to validate
 * @returns true if valid KDP paper type
 */
export function isValidPaperType(paperType: string): paperType is PaperType {
  return paperType === 'white' || paperType === 'cream' || paperType === 'premium';
}

/**
 * KdpCoverSpecs class for convenient access to all cover calculations
 */
export class KdpCoverSpecs {
  /**
   * Get dimensions for a specific trim size
   */
  static getTrimSize(trimSize: string): KdpTrimSize | undefined {
    return KDP_TRIM_SIZES[trimSize];
  }

  /**
   * Calculate all cover dimensions
   */
  static calculate(trimSize: string, pageCount: number, paperType: PaperType): CoverDimensions {
    return calculateCoverDimensions(trimSize, pageCount, paperType);
  }

  /**
   * Calculate only spine width
   */
  static calculateSpine(pageCount: number, paperType: PaperType): number {
    return calculateSpineWidth(pageCount, paperType);
  }

  /**
   * Get all supported trim sizes
   */
  static getSupportedTrimSizes(): string[] {
    return Object.keys(KDP_TRIM_SIZES);
  }

  /**
   * Get all supported paper types
   */
  static getSupportedPaperTypes(): PaperType[] {
    return ['white', 'cream', 'premium'];
  }
}

export default KdpCoverSpecs;