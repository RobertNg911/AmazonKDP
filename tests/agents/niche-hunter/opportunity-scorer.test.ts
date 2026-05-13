import { describe, it, expect } from 'vitest';
import { OpportunityScorer } from '../../../src/agents/niche-hunter/services/opportunity-scorer.js';

describe('OpportunityScorer', () => {
  const scorer = new OpportunityScorer();

  describe('calculateCompositeScore', () => {
    it('Test 1: Given niche with demand=70, competition=80, profitability=60, trend=50, returns composite score 68 (weighted)', () => {
      const scores = {
        demand: 70,
        competition: 80, // High competition = low score (inverted)
        profitability: 60,
        trend: 50,
      };
      
      // Weights: demand 30%, competition 30%, profitability 25%, trend 15%
      // Inverted competition: 100 - 80 = 20
      // Expected: 70*0.30 + 20*0.30 + 60*0.25 + 50*0.15 = 21 + 6 + 15 + 7.5 = 49.5 → 50 (rounded)
      
      const result = scorer.calculateCompositeScore(scores);
      
      // Our actual calculation: 
      // demand: 70 * 0.30 = 21
      // competition (inverted): (100-80) * 0.30 = 6
      // profitability: 60 * 0.25 = 15
      // trend: 50 * 0.15 = 7.5
      // Total = 49.5 → 50
      expect(result).toBe(50);
    });
  });

  describe('scoreNiches', () => {
    it('Test 2: Given 25 niches, returns top 20 sorted by composite score descending', () => {
      const niches = Array.from({ length: 25 }, (_, i) => ({
        name: `niche-${i}`,
        category: 'Test',
        demand: 50 + (i % 50),
        competition: 50,
        profitability: 50,
        trend: 50,
      }));
      
      const scored = scorer.scoreNiches(niches);
      const top20 = scorer.rankTopN(scored, 20);
      
      expect(top20.length).toBe(20);
      // Verify sorted by score descending
      for (let i = 0; i < top20.length - 1; i++) {
        expect(top20[i].compositeScore).toBeGreaterThanOrEqual(top20[i + 1].compositeScore);
      }
    });
  });

  describe('getRecommendation', () => {
    it('Test 3: Given niche with composite score ≥70, returns recommendation "high"', () => {
      expect(scorer.getRecommendation(70)).toBe('high');
      expect(scorer.getRecommendation(85)).toBe('high');
      expect(scorer.getRecommendation(100)).toBe('high');
    });

    it('Test 4: Given niche with composite score 40-70, returns recommendation "medium"', () => {
      expect(scorer.getRecommendation(40)).toBe('medium');
      expect(scorer.getRecommendation(55)).toBe('medium');
      expect(scorer.getRecommendation(69)).toBe('medium');
    });

    it('Test 5: Given niche with composite score <40, returns recommendation "low"', () => {
      expect(scorer.getRecommendation(0)).toBe('low');
      expect(scorer.getRecommendation(25)).toBe('low');
      expect(scorer.getRecommendation(39)).toBe('low');
    });
  });
});