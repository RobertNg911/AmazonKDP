/**
 * NicheHunterAgent — Type definitions
 * Phase 1 (Foundation), Plan 2: Reference agent implementation
 */

export interface NicheHunterInput {
  topic?: string;
  count?: number; // default 20
}

export interface NicheResult {
  niche: string;
  category: string;
  keywords: string[];
  competition: 'LOW' | 'MEDIUM' | 'HIGH';
  bsrRange: string;
  opportunityScore: number; // 0-100
  estimatedRoyalty: number;
}
