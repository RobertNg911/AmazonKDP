/**
 * Ads Manager bidding tests
 * Phase 6, Wave 2: Ads Manager — TDD tests
 */
import { describe, it, expect } from 'vitest';
import { calculateOptimalBid } from '../../src/ads-manager/bidding.js';

describe('Ads Manager — Bidding', () => {
  describe('calculateOptimalBid', () => {
    it('should return suggestedBid when lower than max (price=9.99, ACoS=0.30)', () => {
      const result = calculateOptimalBid({ suggestedBid: 0.50 }, 9.99, 0.30);
      expect(result).toBe(0.50);
    });

    it('should cap bid at price × ACoS when suggested is higher', () => {
      const result = calculateOptimalBid({ suggestedBid: 5.00 }, 9.99, 0.30);
      // Max bid = 9.99 × 0.30 = 2.997 → rounds to 3.00
      expect(result).toBeLessThanOrEqual(3.00);
      expect(result).toBeGreaterThan(0);
    });

    it('should cap bid correctly at ACoS=0.20 (price=9.99)', () => {
      const result = calculateOptimalBid({ suggestedBid: 5.00 }, 9.99, 0.20);
      // Max bid = 9.99 × 0.20 = 1.998 → rounds to 2.00
      expect(result).toBeLessThanOrEqual(2.00);
    });

    it('should cap bid correctly at ACoS=0.35 (price=9.99)', () => {
      const result = calculateOptimalBid({ suggestedBid: 5.00 }, 9.99, 0.35);
      // Max bid = 9.99 × 0.35 = 3.4965 → rounds to 3.50
      expect(result).toBeLessThanOrEqual(3.50);
    });

    it('should round to cents (2 decimal places)', () => {
      const result = calculateOptimalBid({ suggestedBid: 0.333 }, 9.99, 0.30);
      const decimalPlaces = result.toString().split('.')[1]?.length ?? 0;
      expect(decimalPlaces).toBeLessThanOrEqual(2);
    });
  });

  describe('getBidRecommendations', () => {
    it('should return array of BidRecommendation for keywords', async () => {
      const { getBidRecommendations } = await import('../../src/ads-manager/bidding.js');
      const keywords = ['gratitude journal', 'daily planner', 'women gifts'];
      const result = await getBidRecommendations({}, keywords);
      expect(result).toHaveLength(3);
      expect(result[0]).toHaveProperty('suggestedBid');
      expect(result[0]).toHaveProperty('suggestedKeyword');
      expect(result[0]).toHaveProperty('competitionLevel');
    });
  });
});
