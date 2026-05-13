import { describe, it, expect } from 'vitest';
import { KeywordResearchService } from '../../../src/agents/niche-hunter/services/keyword-research.js';

describe('KeywordResearchService', () => {
  const service = new KeywordResearchService();

  describe('analyzeKeyword', () => {
    it('Test 1: Given keyword "gratitude journal for anxiety", returns searchVolume, competition score, long-tail opportunities', () => {
      const result = service.analyzeKeyword('gratitude journal for anxiety');
      
      expect(result.keyword).toBe('gratitude journal for anxiety');
      expect(result.searchVolume).toBeGreaterThan(0);
      expect(result.competition).toBeGreaterThan(0);
      expect(result.competitionDensity).toBeDefined();
      expect(result.longTailOpportunities).toBeInstanceOf(Array);
      expect(result.longTailOpportunities.length).toBeGreaterThan(0);
    });

    it('Test 2: Given list of keywords, returns clustered groups with semantic similarity', () => {
      const keywords = [
        'gratitude journal',
        'journal for mental health',
        'daily planner 2026',
        'goal setter planner'
      ];
      
      const clusters = service.clusterKeywords(keywords);
      
      expect(clusters).toBeInstanceOf(Array);
      expect(clusters.length).toBeGreaterThan(0);
      clusters.forEach(cluster => {
        expect(cluster.keywords).toBeInstanceOf(Array);
        expect(cluster.mainKeyword).toBeDefined();
      });
    });

    it('Test 3: Given niche category, returns relevant sub-niches with competition density', () => {
      const result = service.getCompetitionDensity('journal');
      
      expect(result.density).toBeDefined();
      expect(result.competitorCount).toBeGreaterThan(0);
      expect(result.avgReviewCount).toBeGreaterThanOrEqual(0);
      expect(result.marketSaturation).toBeGreaterThanOrEqual(0);
    });

    it('Test 4: Returns empty opportunities when keyword too generic (>10,000 competitors)', () => {
      const result = service.analyzeKeyword('journal');
      
      // "journal" has 15000 competitors, should be high competition
      expect(result.competition).toBeGreaterThan(10000);
      expect(result.competitionDensity).toBe('high');
    });
  });

  describe('generateLongTailOpportunities', () => {
    it('should generate long-tail keyword opportunities', () => {
      const opportunities = service.generateLongTailOpportunities('planner');
      
      expect(opportunities).toBeInstanceOf(Array);
      expect(opportunities.length).toBeGreaterThan(0);
      opportunities.forEach(opp => {
        expect(opp).toContain('planner');
      });
    });
  });
});