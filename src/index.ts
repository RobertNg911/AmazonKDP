/**
 * Amazon KDP Automation - Phase 5: Cover & Listing
 * Main exports for Cover Designer and Listing Copywriter
 */

// Types
export * from './shared/types/book-types';
export * from './shared/types/cover-types';
export * from './shared/types/listing-types';

// Cover Designer
export { CoverDesigner, createCoverDesigner } from './agents/CoverDesigner';
export { StabilityAIClient, StabilityError, createStabilityClient } from './shared/llm/StabilityAIClient';
export { validateThumbnailReadability, assessTitleReadability } from './tools/thumbnail-validator';

// Cover Specs
export { 
  KdpCoverSpecs, 
  calculateCoverDimensions, 
  calculateSpineWidth,
  KDP_TRIM_SIZES,
  PAPER_THICKNESS,
  COVER_DPI,
} from './config/kdp-cover-specs';

// Listing Copywriter
export { ListingCopywriter, createListingCopywriter } from './agents/ListingCopywriter';
export { optimizeBackendKeywords, validateKeywordFields } from './tools/keyword-optimizer';
export { checkAiDisclosureCompliance, addAiDisclosure } from './tools/ai-disclosure-checker';
export { checkListingConsistency, getConsistencySummary } from './tools/listing-consistency-checker';

// Quality Reviewer (Phase 4)
export { QualityReviewer } from './quality-reviewer/index';
export type { BookPackage, ReviewResult } from './quality-reviewer/types/result';