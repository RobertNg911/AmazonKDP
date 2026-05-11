/**
 * Listing-related types for KDP automation
 */

export interface ListingInput {
  nicheId: string;
  title: string;
  subtitle?: string;
  keywords: string[];
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  coverStyle?: string;
  pageCount?: number;
}

export interface ListingOutput {
  title: string;
  subtitle: string;
  bulletPoints: string[];
  productDescription: string;
  backendKeywords: string[];
  categories: string[];
  aiDisclosure: boolean;
  aiDisclosureText: string;
}

export interface KeywordOptimizationResult {
  fields: string[];
  totalBytes: number;
  valid: boolean;
  warnings: string[];
}

export interface DisclosureResult {
  compliant: boolean;
  disclosureRequired: boolean;
  recommendedDisclosureText: string;
  issues: string[];
}

export interface ConsistencyResult {
  consistent: boolean;
  issues: ConsistencyIssue[];
  score: number;
}

export interface ConsistencyIssue {
  type: 'title' | 'keywords' | 'audience' | 'voice';
  description: string;
  suggestion: string;
}

export interface ListingData {
  title: string;
  subtitle?: string;
  bulletPoints: string[];
  productDescription: string;
  backendKeywords: string[];
  categories: string[];
}

export interface CoverData {
  title: string;
  keywords: string[];
  targetAudience: string;
  designStyle: string;
}