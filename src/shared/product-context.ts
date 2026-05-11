/**
 * Shared types — ProductContext (Blackboard pattern)
 * Extends Phase 1 FND-05 design
 */

import type { BookData } from '../kdp-connector/types.js';

export interface UploadResult {
  success: boolean;
  bookUrl?: string;
  asin?: string;
  error?: string;
  uploadAttempts: number;
}

export interface CampaignResult {
  campaignId: string;
  adGroupId: string;
  keywords: string[];
  bids: Record<string, number>;
}

export interface ProductContext {
  // Input from pipeline
  bookData: BookData;
  uploadResult?: UploadResult;
  campaignResult?: CampaignResult;

  // Pipeline metadata
  niche: string;
  productId: string;
  createdAt: Date;
  updatedAt: Date;

  // Errors
  errors: string[];
}

export interface AgentResult {
  success: boolean;
  data?: unknown;
  error?: string;
  durationMs: number;
}
