/**
 * Unit tests for correlation logic
 */

import { describe, it, expect } from 'vitest';
import { 
  correlateSalesWithContext, 
  calculateACOS, 
  groupByDimension, 
  aggregateByDimension,
  getMockProductContext 
} from '../analysis/correlator';
import { getMockKdpSales } from '../data/kdp-scraper';
import { getMockAdsMetrics } from '../data/ads-api';

describe('Correlator', () => {
  const sales = getMockKdpSales();
  const ads = getMockAdsMetrics();
  const productContext = getMockProductContext();
  
  describe('correlateSalesWithContext', () => {
    it('should join sales with ProductContext by ASIN', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      
      expect(result).toHaveLength(5);
      
      // Check first record has dimension data
      const record = result.find(r => r.asin === 'B0ABC1');
      expect(record).toBeDefined();
      expect(record?.niche).toBe('Self Improvement');
      expect(record?.coverStyle).toBe('Minimalist');
    });
    
    it('should handle unmatched sales with unknown dimension', () => {
      const unmatchedSales = [
        ...sales,
        { asin: 'B0UNMATCHED', title: 'New Book', units: 5, royalty: 12.50, date: '2026-05-10', marketplace: 'amazon.com' }
      ];
      
      const result = correlateSalesWithContext(unmatchedSales, ads, productContext);
      
      const record = result.find(r => r.asin === 'B0UNMATCHED');
      expect(record?.niche).toBe('unknown');
    });
    
    it('should join ad data with sales by ASIN', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      
      const record = result.find(r => r.asin === 'B0ABC1');
      expect(record?.adSpend).toBeGreaterThan(0);
      expect(record?.acos).toBeGreaterThan(0);
    });
  });
  
  describe('calculateACOS', () => {
    it('should return correct percentage', () => {
      const acos = calculateACOS(45.20, 112.50);
      expect(acos).toBeCloseTo(40.18, 1);
    });
    
    it('should return 0 when sales is 0', () => {
      const acos = calculateACOS(10, 0);
      expect(acos).toBe(0);
    });
    
    it('should return 0 when spend is 0', () => {
      const acos = calculateACOS(0, 100);
      expect(acos).toBe(0);
    });
  });
  
  describe('groupByDimension', () => {
    it('should group records by niche', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      const grouped = groupByDimension(result, 'niche');
      
      expect(grouped.size).toBeGreaterThan(0);
      expect(grouped.has('Self Improvement')).toBe(true);
    });
    
    it('should group records by coverStyle', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      const grouped = groupByDimension(result, 'coverStyle');
      
      expect(grouped.size).toBeGreaterThan(0);
    });
  });
  
  describe('aggregateByDimension', () => {
    it('should aggregate correctly by niche', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      const aggregated = aggregateByDimension(result, 'niche');
      
      expect(aggregated).toHaveLength(2);
      expect(aggregated[0].dimension).toBe('Self Improvement');
      expect(aggregated[0].totalRoyalty).toBeGreaterThan(0);
    });
    
    it('should sort by total royalty descending', () => {
      const result = correlateSalesWithContext(sales, ads, productContext);
      const aggregated = aggregateByDimension(result, 'niche');
      
      for (let i = 1; i < aggregated.length; i++) {
        expect(aggregated[i-1].totalRoyalty).toBeGreaterThanOrEqual(aggregated[i].totalRoyalty);
      }
    });
  });
});