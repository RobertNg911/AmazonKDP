/**
 * Cover-related types for KDP automation
 */

export interface CoverDimensions {
  frontWidth: number;
  frontHeight: number;
  spineWidth: number;
  totalWidth: number;
  bleed: number;
  dpi: number;
}

export interface CoverInput {
  nicheId: string;
  title: string;
  subtitle?: string;
  keywords: string[];
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  pageCount: number;
  trimSize: string;
  paperType: 'white' | 'cream' | 'premium';
  colorScheme?: string;
}

export interface CoverOutput {
  imagePath: string;
  thumbnailPath: string;
  dimensions: CoverDimensions;
  spineWidth: number;
  prompt: string;
  designStyle: string;
}

export interface ThumbnailValidationResult {
  readable: boolean;
  titleVisible: boolean;
  subtitleVisible: boolean;
  confidence: number;
  issues: string[];
  thumbnailPath: string;
}