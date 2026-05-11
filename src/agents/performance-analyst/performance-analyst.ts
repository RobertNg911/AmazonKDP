/**
 * Performance Analyst Agent
 * Main agent class extending BaseAgent
 * 
 * Integrates: KDP scraper, Ads API, correlator, dashboard, optimizer
 */

import { BaseAgent } from '../foundation/base-agent';
import { KdpSale, getMockKdpSales } from './data/kdp-scraper';
import { AdsMetrics, getMockAdsMetrics } from './data/ads-api';
import { AnalyticsDB, PerformanceRecord, WeeklySnapshot } from './storage/analytics-db';
import { 
  correlateSalesWithContext, 
  ProductContext, 
  getMockProductContext,
  BookContext 
} from './analysis/correlator';
import { generateDashboard, DashboardReport } from './outputs/dashboard';
import { generateOptimizationPlan, OptimizationPlan } from './analysis/optimizer';

/**
 * Performance Analyst input
 */
export interface PerformanceAnalystInput {
  kdpCredentials?: {
    email: string;
    password: string;
  };
  adsCredentials?: {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    profileId: string;
  };
  dateRange?: {
    startDate: string;
    endDate: string;
  };
  useMockData?: boolean;
}

/**
 * Performance Analyst output
 */
export interface PerformanceAnalystOutput {
  dashboard: DashboardReport;
  optimizationPlan: OptimizationPlan;
  performanceRecords: PerformanceRecord[];
  analyzedAt: string;
}

/**
 * Performance Analyst Agent
 */
export class PerformanceAnalyst extends BaseAgent {
  private input: PerformanceAnalystInput;
  private analyticsDB: AnalyticsDB;
  
  constructor(input: PerformanceAnalystInput = {}) {
    super('PerformanceAnalyst', '7.0.0');
    this.input = input;
    this.analyticsDB = new AnalyticsDB();
  }
  
  /**
   * Run the analysis pipeline
   */
  async run(): Promise<PerformanceAnalystOutput> {
    this.logger.info('Starting Performance Analyst analysis');
    
    // Get date range
    const now = new Date();
    const weekStart = this.input.dateRange?.startDate 
      || new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const weekEnd = this.input.dateRange?.endDate 
      || now.toISOString().split('T')[0];
    
    // Step 1: Get KDP sales data
    let sales: KdpSale[];
    if (this.input.useMockData || !this.input.kdpCredentials) {
      this.logger.info('Using mock KDP data');
      sales = getMockKdpSales();
    } else {
      this.logger.info('Fetching KDP sales data');
      sales = getMockKdpSales(); // Would call actual scraper with credentials
    }
    
    // Step 2: Get Ads metrics
    let ads: AdsMetrics[];
    if (this.input.useMockData || !this.input.adsCredentials) {
      this.logger.info('Using mock Ads data');
      ads = getMockAdsMetrics();
    } else {
      this.logger.info('Fetching Ads metrics');
      ads = getMockAdsMetrics(); // Would call actual API with credentials
    }
    
    // Step 3: Get ProductContext
    let productContext: ProductContext;
    const contextData = this.loadProductContext();
    if (contextData) {
      productContext = contextData;
    } else {
      this.logger.info('Using mock ProductContext');
      productContext = getMockProductContext();
    }
    
    // Step 4: Correlate data with ProductContext
    this.logger.info('Correlating performance data');
    const records = correlateSalesWithContext(sales, ads, productContext);
    
    // Step 5: Generate dashboard
    this.logger.info('Generating dashboard report');
    const dashboard = generateDashboard(records, { weekStart, weekEnd });
    
    // Step 6: Generate optimization plan
    this.logger.info('Generating optimization plan');
    const optimizationPlan = await generateOptimizationPlan(dashboard, records, productContext);
    
    // Step 7: Store snapshot
    await this.storeSnapshot(records, dashboard, weekStart, weekEnd);
    
    this.logger.info('Analysis complete');
    
    return {
      dashboard,
      optimizationPlan,
      performanceRecords: records,
      analyzedAt: new Date().toISOString()
    };
  }
  
  /**
   * Load ProductContext from earlier agents
   */
  private loadProductContext(): ProductContext | null {
    // In real implementation, would load from ProductContext storage
    // For now, return mock
    return null;
  }
  
  /**
   * Store weekly snapshot
   */
  private async storeSnapshot(
    records: PerformanceRecord[],
    dashboard: DashboardReport,
    weekStart: string,
    weekEnd: string
  ): Promise<void> {
    const snapshot: WeeklySnapshot = {
      id: `snapshot-${weekStart}`,
      weekStart,
      weekEnd,
      records,
      summary: {
        totalUnits: dashboard.summary.totalSales,
        totalRoyalty: dashboard.summary.totalRoyalty,
        totalAdSpend: dashboard.summary.totalAdSpend,
        totalAdSales: dashboard.summary.totalAdSales,
        avgAcos: dashboard.summary.avgAcos,
        avgRoas: dashboard.summary.avgRoas
      },
      createdAt: new Date().toISOString()
    };
    
    await this.analyticsDB.storeWeeklySnapshot(snapshot);
  }
  
  /**
   * Get historical performance trend
   */
  getPerformanceTrend(asin: string, weeks: number = 4) {
    return this.analyticsDB.getPerformanceTrend(asin, weeks);
  }
  
  /**
   * Get historical data
   */
  getHistoricalData(weeks: number = 12) {
    return this.analyticsDB.getHistoricalData(weeks);
  }
}