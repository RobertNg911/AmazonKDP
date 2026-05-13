/**
 * Book-related types for KDP automation
 */

import { z } from 'zod';

// ============================================================================
// Context Schema (the blackboard)
// ============================================================================

export interface ContextSchema {
  niche?: NicheData;
  manuscript?: ManuscriptData;
  cover?: CoverData;
  listing?: ListingData;
  qualityReview?: QualityReviewData;
  adsCampaign?: AdsCampaignData;
  pipeline: PipelineMetadata;
}

export interface PipelineMetadata {
  status: PipelineStatus;
  currentPhase: number;
  errors: PipelineError[];
  startedAt: string;
  completedAt?: string;
  checkpointPath: string;
}

export interface PipelineError {
  phase: number;
  agent?: string;
  message: string;
  timestamp: string;
  recoverable: boolean;
}

export type PipelineStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

// ============================================================================
// Book Types
// ============================================================================

export type BookType = 'journal' | 'activity' | 'planner' | 'coloring' | 'notebook' | 'logbook' | 'sketchbook';
export type PaperType = 'white' | 'cream' | 'premium';
export type Competition = 'LOW' | 'MEDIUM' | 'HIGH';

// ============================================================================
// Data Structures
// ============================================================================

export interface NicheData {
  id: string;
  topic: string;
  keywords: string[];
  targetAudience: string;
  bookType: BookType;
  pageCount: number;
  trimSize: string;
  categorySuggestions?: string[];
  competition: Competition;
  bsrRange?: string;
  opportunityScore?: number;
  estimatedRoyalty?: number;
}

export interface ManuscriptData {
  id: string;
  title: string;
  type: BookType;
  pageCount: number;
  trimSize: string;
  interiorPath?: string;
  uniqueElements: string[];
  contentHash: string;
}

export interface CoverData {
  id: string;
  title: string;
  subtitle?: string;
  backCoverCopy?: string;
  coverPath?: string;
  spineWidth?: number;
  trimSize: string;
  pageCount: number;
  primaryColor: string;
  style: string;
}

export interface ListingData {
  id: string;
  title: string;
  subtitle?: string;
  bulletPoints: string[];
  description: string;
  backendKeywords: string[];
  categories: string[];
}

export interface QualityReviewData {
  decision: 'GO' | 'NO-GO' | 'REVISION';
  manuscriptCheck: ValidationResult;
  coverCheck: ValidationResult;
  listingCheck: ValidationResult;
  overallScore: number;
  revisionNotes?: string[];
  timestamp: string;
}

export interface ValidationResult {
  passed: boolean;
  score: number;
  issues: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface ValidationIssue {
  code: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  fixRecommendation?: string;
}

export interface AdsCampaignData {
  id: string;
  campaignName: string;
  campaignType: 'sponsored_products' | 'sponsored_brands';
  targetingType: 'automatic' | 'manual';
  keywords?: AdKeyword[];
  bids: Record<string, number>;
  budget: number;
  campaignId?: string;
}

export interface AdKeyword {
  keyword: string;
  matchType: 'exact' | 'phrase' | 'broad';
  suggestedBid?: number;
}

// ============================================================================
// KDP Trim Sizes
// ============================================================================

export interface KdpTrimSize {
  name: string;
  widthInches: number;
  heightInches: number;
  bleed: number;
  safeZone: number;
  minMargin: number;
}

export const KDP_TRIM_SIZES: Record<string, KdpTrimSize> = {
  '5x8': { name: '5" x 8"', widthInches: 5, heightInches: 8, bleed: 0.125, safeZone: 0.25, minMargin: 0.375 },
  '5.5x8.5': { name: '5.5" x 8.5"', widthInches: 5.5, heightInches: 8.5, bleed: 0.125, safeZone: 0.25, minMargin: 0.375 },
  '6x9': { name: '6" x 9"', widthInches: 6, heightInches: 9, bleed: 0.125, safeZone: 0.25, minMargin: 0.5 },
  '7x10': { name: '7" x 10"', widthInches: 7, heightInches: 10, bleed: 0.125, safeZone: 0.25, minMargin: 0.5 },
  '8.5x11': { name: '8.5" x 11"', widthInches: 8.5, heightInches: 11, bleed: 0.125, safeZone: 0.25, minMargin: 0.5 },
  '8.5x8.5': { name: '8.5" x 8.5"', widthInches: 8.5, heightInches: 8.5, bleed: 0.125, safeZone: 0.25, minMargin: 0.375 },
  'A5': { name: 'A5', widthInches: 5.83, heightInches: 8.27, bleed: 0.125, safeZone: 0.25, minMargin: 0.375 },
};

// ============================================================================
// KDP Specs
// ============================================================================

export const KDP_SPECS = {
  minPageCount: 24,
  maxPageCount: 828,
  bleedSize: 0.125,
  minDPI: 300,
  recommendedDPI: 600,
  maxBooksPerDay: 3,
  minGapBetweenUploads: 2, // hours
} as const;