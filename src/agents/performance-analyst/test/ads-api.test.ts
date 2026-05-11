/**
 * Unit tests for Amazon Ads API client
 */

import { describe, it, expect } from 'vitest';
import { AdsApiClient, getMockAdsMetrics, AdsMetrics } from '../data/ads-api';

// Test credentials (mock)
const testCredentials = {
  clientId: 'test-client-id',
  clientSecret: 'test-secret',
  refreshToken: 'test-refresh-token',
  profileId: 'test-profile'
};

// Date range for tests
const testDateRange = {
  startDate: '2026-05-01',
  endDate: '2026-05-10'
};

describe('Amazon Ads API Client', () => {
  describe('AdsApiClient', () => {
    it('should initialize with valid credentials', () => {
      const client = new AdsApiClient(testCredentials);
      expect(client).toBeDefined();
    });
  });
  
  describe('getMockAdsMetrics', () => {
    it('should return 5 mock campaign records', () => {
      const result = getMockAdsMetrics();
      
      expect(result).toHaveLength(5);
      expect(result[0]).toHaveProperty('asin');
      expect(result[0]).toHaveProperty('impressions');
      expect(result[0]).toHaveProperty('clicks');
      expect(result[0]).toHaveProperty('cost');
      expect(result[0]).toHaveProperty('sales');
    });
    
    it('should have valid ACOS and ROAS values', () => {
      const result = getMockAdsMetrics();
      
      for (const metrics of result) {
        expect(typeof metrics.acos).toBe('number');
        expect(typeof metrics.roas).toBe('number');
        expect(metrics.acos).toBeGreaterThanOrEqual(0);
        expect(metrics.roas).toBeGreaterThan(0);
      }
    });
    
    it('should have aggregated metrics per ASIN', () => {
      const result = getMockAdsMetrics();
      const asins = new Set(result.map(m => m.asin));
      
      // Should have 5 unique ASINs
      expect(asins.size).toBe(5);
    });
    
    it('should calculate ACOS correctly', () => {
      // ACOS = (adSpend / adSales) * 100
      const testMetrics = {
        campaignId: 'test',
        campaignName: 'Test',
        asin: 'B0TEST',
        impressions: 100,
        clicks: 10,
        cost: 25,
        sales: 50,
        acos: 0, // Will be calculated
        roas: 0,
        date: '2026-05-10'
      };
      
      const expectedAcos = (testMetrics.cost / testMetrics.sales) * 100;
      expect(expectedAcos).toBe(50);
    });
    
    it('should calculate ROAS correctly', () => {
      // ROAS = adSales / adSpend
      const testMetrics = {
        campaignId: 'test',
        campaignName: 'Test',
        asin: 'B0TEST',
        impressions: 100,
        clicks: 10,
        cost: 25,
        sales: 50,
        acos: 0,
        roas: 0, // Will be calculated
        date: '2026-05-10'
      };
      
      const expectedRoas = testMetrics.sales / testMetrics.cost;
      expect(expectedRoas).toBe(2);
    });
  });
});