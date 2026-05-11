import { describe, it, expect } from 'vitest';
import { BSRAnalyzer } from '../../../src/agents/niche-hunter/services/bsr-analyzer.js';

describe('BSRAnalyzer', () => {
  const analyzer = new BSRAnalyzer();

  describe('estimateDailySales', () => {
    it('Test 1: Given BSR 3500 with category multiplier 0.7, returns estimated daily sales ~20', () => {
      const result = analyzer.estimateDailySales(3500, 0.7);
      // Expected ~20 based on (5000/3500) × 20 × 0.7 = ~20
      expect(result).toBeGreaterThanOrEqual(18);
      expect(result).toBeLessThanOrEqual(22);
    });

    it('Test 2: Given BSR 50000 with category multiplier 0.5, returns estimated daily sales ~1', () => {
      const result = analyzer.estimateDailySales(50000, 0.5);
      // Expected ~1 based on (100000/50000) × 1 × 0.5 = ~1
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThanOrEqual(2);
    });

    it('Test 3: Given BSR < 1000 returns ~100+ sales', () => {
      const result = analyzer.estimateDailySales(500, 0.7);
      expect(result).toBeGreaterThanOrEqual(50);
    });

    it('Test 4: Given category-specific multiplier 0 (invalid), throws validation error', () => {
      expect(() => analyzer.estimateDailySales(5000, 0)).toThrow('Category multiplier must be greater than 0');
    });
  });

  describe('convertBSRToSalesEstimate', () => {
    it('should return sales estimate for given BSR and category', () => {
      const result = analyzer.convertBSRToSalesEstimate(3500, 'Journals');
      expect(result.dailySales).toBeGreaterThan(0);
      expect(result.bsr).toBe(3500);
      expect(result.category).toBe('Journals');
    });
  });

  describe('analyzeCategory', () => {
    it('should analyze category with BSR data', () => {
      const bsrData = {
        averageBSR: 5000,
        topBSR: 2000,
        worstBSR: 15000,
        productCount: 100
      };
      const result = analyzer.analyzeCategory(bsrData);
      expect(result.averageDailySales).toBeGreaterThan(0);
      expect(result.demandLevel).toBeDefined();
    });
  });
});