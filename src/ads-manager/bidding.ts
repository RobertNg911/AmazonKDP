/**
 * Bid calculation for Amazon Sponsored Products
 * Phase 6, Wave 2: Ads Manager — bidding module
 */
import pino from 'pino';
import type { BidRecommendation } from './types.js';

const logger = pino.default({ name: 'ads:bidding' });

/**
 * Calculate optimal bid based on book price and target ACoS.
 * Optimal bid = min(suggestedBid, bookPrice × targetACoS), then round to cents
 */
export function calculateOptimalBid(
  recommendation: { suggestedBid: number },
  bookPrice: number,
  targetACoS = 0.30
): number {
  const maxBid = bookPrice * targetACoS;
  const optimal = Math.min(recommendation.suggestedBid, maxBid);
  logger.info(
    { suggested: recommendation.suggestedBid, maxBid, optimal, bookPrice, targetACoS },
    'Bid calculated'
  );
  return Math.round(optimal * 100) / 100; // Round to cents
}

/**
 * Get bid recommendations for keywords
 * (Simulated — in production calls SP-API bidRecommendations endpoint)
 */
export async function getBidRecommendations(
  _client: unknown,
  keywords: string[]
): Promise<BidRecommendation[]> {
  return keywords.map(keyword => ({
    suggestedBid: 0.50 + Math.random() * 1.00, // $0.50-$1.50 range
    suggestedKeyword: keyword,
    competitionLevel: 'MEDIUM' as const,
  }));
}
