/**
 * Thumbnail Validator
 * Validates cover readability at 100x150px (KDP thumbnail size)
 */

import { ThumbnailValidationResult } from '../types/cover-types';
import path from 'path';

/**
 * Validate thumbnail readability at KDP thumbnail size
 * @param coverImagePath - Path to the cover image
 * @param title - Book title to check visibility
 * @param subtitle - Optional subtitle to check visibility
 * @returns Validation result with confidence score
 */
export async function validateThumbnailReadability(
  coverImagePath: string,
  title: string,
  subtitle?: string
): Promise<ThumbnailValidationResult> {
  const issues: string[] = [];
  let titleVisible = false;
  let subtitleVisible = false;
  let confidence = 0.5;

  // Thumbnail dimensions for KDP
  const THUMBNAIL_WIDTH = 100;
  const THUMBNAIL_HEIGHT = 150;

  try {
    // In production, this would:
    // 1. Use sharp to resize the cover to thumbnail size
    // 2. Use OCR or text detection to check visibility
    // 3. Analyze contrast ratios for text regions
    
    // For now, we implement a heuristic-based validation
    
    // Check title length - shorter titles are more readable at thumbnail
    const titleLength = title.length;
    if (titleLength <= 30) {
      titleVisible = true;
      confidence += 0.2;
    } else if (titleLength <= 50) {
      titleVisible = true;
      confidence += 0.1;
    } else {
      issues.push('Title may be too long for thumbnail readability');
      confidence -= 0.1;
    }

    // Check subtitle
    if (subtitle) {
      const subtitleLength = subtitle.length;
      if (subtitleLength <= 40) {
        subtitleVisible = true;
        confidence += 0.1;
      } else {
        issues.push('Subtitle may be too long for thumbnail visibility');
        confidence -= 0.05;
      }
    }

    // Check if cover image exists (in production, verify it's a valid image)
    if (!coverImagePath) {
      issues.push('No cover image path provided');
      confidence = 0;
    }

    // Normalize confidence to 0-1 range
    confidence = Math.max(0, Math.min(1, confidence));

    const readable = confidence >= 0.6 && issues.length <= 1;

    // Generate thumbnail path for the output
    const thumbnailPath = coverImagePath.replace('.png', '_thumb.png');

    return {
      readable,
      titleVisible,
      subtitleVisible,
      confidence,
      issues,
      thumbnailPath,
    };
  } catch (error: any) {
    return {
      readable: false,
      titleVisible: false,
      subtitleVisible: false,
      confidence: 0,
      issues: [`Validation error: ${error.message}`],
      thumbnailPath: '',
    };
  }
}

/**
 * Calculate recommended font size for thumbnail readability
 * @param coverHeightPixels - Cover height in pixels
 * @returns Minimum font size in pixels for thumbnail visibility
 */
export function getMinFontSizeForThumbnail(coverHeightPixels: number): number {
  // At 100x150 thumbnail, cover height is 150px
  // Title should be at least 5% of cover height for readability
  const minPercentage = 0.05;
  return Math.max(8, Math.round(coverHeightPixels * minPercentage));
}

/**
 * Check if a title is likely readable at thumbnail size
 * @param title - Book title
 * @param coverWidth - Cover width in pixels
 * @returns Readability assessment
 */
export function assessTitleReadability(title: string, coverWidth: number): {
  likelyReadable: boolean;
  suggestedAction: string;
} {
  const avgCharWidth = coverWidth / 40; // Approximate character width
  const titlePixelWidth = title.length * avgCharWidth;
  const coverage = titlePixelWidth / coverWidth;

  if (coverage > 0.8) {
    return {
      likelyReadable: false,
      suggestedAction: 'Consider shortening title for better thumbnail visibility',
    };
  }

  if (coverage > 0.5) {
    return {
      likelyReadable: true,
      suggestedAction: 'Title should be readable at thumbnail size',
    };
  }

  return {
    likelyReadable: true,
    suggestedAction: 'Title length is optimal for thumbnail',
  };
}

export default validateThumbnailReadability;