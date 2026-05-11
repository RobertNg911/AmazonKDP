/**
 * Integration test for Performance Analyst Agent
 * Tests full pipeline with mock data
 */

import { describe, it, expect } from 'vitest';
import { PerformanceAnalyst } from '../performance-analyst';
import { getMockKdpSales } from '../data/kdp-scraper';
import { getMockAdsMetrics } from '../data/ads-api';
import { getMockProductContext } from '../analysis/correlator';
import { generateDashboard } from '../outputs/dashboard';
import { generateOptimizationPlan } from '../analysis/optimizer';

describe('Performance Analyst Integration', () => {
  it('should run full agent pipeline with mock data', async () => {
    const agent = new PerformanceAnalyst({ useMockData: true });
    const result = await agent.run();
    
    expect(result.dashboard).toBeDefined();
    expect(result.optimizationPlan).toBeDefined();
    expect(result.performanceRecords.length).toBeGreaterThan(0);
  });
  
  it('should generate dashboard with all required sections', async () => {
    const sales = getMockKdpSales();
    const ads = getMockAdsMetrics();
    const productContext = getMockProductContext();
    
    // Correlate
    const { correlateSalesWithContext } = await import('../analysis/correlator');
    const records = correlateSalesWithContext(sales, ads, productContext);
    
    // Generate dashboard
    const dashboard = generateDashboard(records);
    
    expect(dashboard.summary.totalSales).toBeGreaterThan(0);
    expect(dashboard.summary.totalRoyalty).toBeGreaterThan(0);
    expect(dashboard.topBooks.length).toBeGreaterThan(0);
    expect(dashboard.byNiche.length).toBeGreaterThan(0);
    expect(dashboard.byCoverStyle.length).toBeGreaterThan(0);
  });
  
  it('should generate optimization plan with rule-based fallback', async () => {
    const sales = getMockKdpSales();
    const ads = getMockAdsMetrics();
    const productContext = getMockProductContext();
    
    // Correlate
    const { correlateSalesWithContext } = await import('../analysis/correlator');
    const records = correlateSalesWithContext(sales, ads, productContext);
    
    // Generate dashboard
    const dashboard = generateDashboard(records);
    
    // Generate optimization plan (fallback - no API key)
    const plan = await generateOptimizationPlan(dashboard, records, productContext);
    
    expect(plan.wins.length).toBeGreaterThan(0);
    expect(plan.nextWeekPriorities.length).toBeGreaterThan(0);
    expect(plan.generatedAt).toBeDefined();
  });
  
  it('should correctly identify underperformers by ACOS > 50%', async () => {
    const sales = getMockKdpSales();
    const ads = getMockAdsMetrics();
    const productContext = getMockProductContext();
    
    // Add a high-ACOS record
    const highAcosAds = [
      ...ads,
      { 
        campaignId: 'high', 
        campaignName: 'High ACoS', 
        asin: 'B0HIGH', 
        impressions: 100, 
        clicks: 10, 
        cost: 80, 
        sales: 100, // ACOS 80% - exceeds 50% threshold
        acos: 80, 
        roas: 1.25, 
        date: '2026-05-10' 
      }
    ];
    const moreSales = [
      ...sales,
      { asin: 'B0HIGH', title: 'High ACoS Book', units: 5, royalty: 12.50, date: '2026-05-10', marketplace: 'amazon.com' }
    ];
    
    const { correlateSalesWithContext } = await import('../analysis/correlator');
    const records = correlateSalesWithContext(moreSales, highAcosAds, productContext);
    
    const { generateOptimizationPlan } = await import('../analysis/optimizer');
    const dashboard = generateDashboard(records);
    const plan = await generateOptimizationPlan(dashboard, records, productContext);
    
    // Should identify high ACOS book as underperformer
    const hasUnderperformer = plan.underperformers.some(u => u.asin === 'B0HIGH');
    expect(hasUnderperformer).toBe(true);
  });
});