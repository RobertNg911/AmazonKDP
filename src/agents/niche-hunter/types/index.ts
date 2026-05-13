/**
 * Niche Hunter Types
 * Type definitions for all niche-hunter services
 */

// BSR Analyzer types
export type {
  BSRDataInput,
  SalesEstimate,
  CategoryAnalysis,
  ASINBSRData,
} from '../services/bsr-analyzer.js';

// Keyword Research types
export type {
  KeywordAnalysis,
  KeywordCluster,
  CompetitionDensity,
} from '../services/keyword-research.js';

// Opportunity Scorer types
export type {
  NicheScore,
  NicheInput,
  ScoredNiche,
} from '../services/opportunity-scorer.js';

// Royalty Estimator types
export type {
  InkType,
  PrintCostBreakdown,
  ProfitMargin,
  PriceRange,
} from '../services/royalty-estimator.js';

// Combined niche analysis output
export interface NicheAnalysis {
  niche: string;
  category: string;
  bsrData: {
    averageBSR: number;
    estimatedDailySales: number;
    demandLevel: 'high' | 'medium' | 'low';
  };
  keywordData: {
    searchVolume: number;
    competition: number;
    competitionDensity: 'low' | 'medium' | 'high';
    longTailOpportunities: string[];
  };
  profitability: {
    estimatedRoyaltyPerUnit: number;
    printCost: number;
    priceRange: {
      min: number;
      max: number;
      recommended: number;
    };
  };
  opportunityScore: number;
  recommendation: 'high' | 'medium' | 'low';
}

// Niche Hunter agent options
export interface NicheHunterOptions {
  seedNiches?: string[];
  maxResults?: number;
  categoryMultipliers?: Record<string, number>;
}

// Niche Hunter result
export interface NicheHunterResult {
  niches: NicheAnalysis[];
  totalAnalyzed: number;
  executionTime: number;
}