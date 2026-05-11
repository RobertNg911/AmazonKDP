/**
 * Amazon Ads API Client
 * REST client for Amazon Ads API v3 (separate from SP-API)
 * 
 * Note: Amazon Ads API requires different credentials than SP-API
 */

import { KdpSale } from './kdp-scraper';

/**
 * Amazon Ads API credentials
 */
export interface AdsCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  profileId: string;
}

/**
 * Date range for API queries
 */
export interface DateRange {
  startDate: string;
  endDate: string;
}

/**
 * Amazon Ads metric record
 */
export interface AdsMetrics {
  campaignId: string;
  campaignName: string;
  asin: string;
  impressions: number;
  clicks: number;
  cost: number;
  sales: number;
  acos: number;
  roas: number;
  date: string;
}

/**
 * Amazon Ads API error
 */
export class AdsApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdsApiError';
  }
}

/**
 * Rate limiter for API calls
 */
class RateLimiter {
  private requestTimes: number[] = [];
  private limit: number;
  private windowMs: number;
  
  constructor(limit: number = 10, windowMs: number = 60000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }
  
  async waitForSlot(): Promise<void> {
    const now = Date.now();
    this.requestTimes = this.requestTimes.filter(t => now - t < this.windowMs);
    
    if (this.requestTimes.length >= this.limit) {
      const oldest = this.requestTimes[0];
      const waitTime = oldest + this.windowMs - now;
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
      this.requestTimes.shift();
    }
    
    this.requestTimes.push(now);
  }
}

/**
 * Amazon Ads API Client
 */
export class AdsApiClient {
  private credentials: AdsCredentials;
  private baseUrl = 'https://advertising-api.amazon.com/v3';
  private rateLimiter = new RateLimiter(10, 60000); // 10 requests per minute
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;
  
  constructor(credentials: AdsCredentials) {
    this.credentials = credentials;
  }
  
  /**
   * Get access token via OAuth flow
   */
  private async authenticate(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }
    
    // In real implementation, would call OAuth endpoint
    // For mock, generate a simulated token
    const token = Buffer.from(
      JSON.stringify({ 
        clientId: this.credentials.clientId,
        timestamp: Date.now()
      })
    ).toString('base64');
    
    this.accessToken = token;
    this.tokenExpiry = Date.now() + 3600000; // 1 hour
    
    return token;
  }
  
  /**
   * Make authenticated API request
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    await this.rateLimiter.waitForSlot();
    
    const token = await this.authenticate();
    
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Amazon-Advertising-API-Scope': this.credentials.profileId,
        ...options.headers
      }
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new AdsApiError(`API error ${response.status}: ${error}`);
    }
    
    return response.json();
  }
  
  /**
   * Get campaign performance metrics
   */
  async getCampaignPerformance(
    dateRange: DateRange
  ): Promise<AdsMetrics[]> {
    try {
      // In real implementation, would call actual API
      // POST /campaigns/{campaignId}/reports
      
      const mockResponse = await this.getMockCampaigns();
      
      // Filter by date range
      const metrics = mockResponse.filter(m => {
        const metricDate = new Date(m.date);
        const start = new Date(dateRange.startDate);
        const end = new Date(dateRange.endDate);
        return metricDate >= start && metricDate <= end;
      });
      
      return metrics;
    } catch (error) {
      console.error('Ads API error:', error);
      return [];
    }
  }
  
  /**
   * Get all active campaigns
   */
  async getActiveCampaigns(): Promise<AdsMetrics[]> {
    // Returns aggregated metrics per ASIN
    const campaigns = await this.getMockCampaigns();
    
    // Group by ASIN
    const byAsin = new Map<string, AdsMetrics>();
    
    for (const campaign of campaigns) {
      const existing = byAsin.get(campaign.asin);
      
      if (existing) {
        existing.impressions += campaign.impressions;
        existing.clicks += campaign.clicks;
        existing.cost += campaign.cost;
        existing.sales += campaign.sales;
      } else {
        byAsin.set(campaign.asin, { ...campaign });
      }
    }
    
    // Recalculate ACOS and ROAS
    for (const metrics of byAsin.values()) {
      metrics.acos = metrics.sales > 0 ? (metrics.cost / metrics.sales) * 100 : 0;
      metrics.roas = metrics.cost > 0 ? metrics.sales / metrics.cost : 0;
    }
    
    return Array.from(byAsin.values());
  }
  
  /**
   * Mock campaign data for testing
   */
  private async getMockCampaigns(): Promise<AdsMetrics[]> {
    return [
      {
        campaignId: 'camp-001',
        campaignName: 'Journal Auto SP',
        asin: 'B0ABC1',
        impressions: 5420,
        clicks: 187,
        cost: 45.20,
        sales: 112.50,
        acos: 40.2,
        roas: 2.49,
        date: '2026-05-10'
      },
      {
        campaignId: 'camp-001',
        campaignName: 'Journal Auto SP',
        asin: 'B0DEF2',
        impressions: 3210,
        clicks: 98,
        cost: 28.40,
        sales: 89.60,
        acos: 31.7,
        roas: 3.16,
        date: '2026-05-10'
      },
      {
        campaignId: 'camp-002',
        campaignName: 'Planner Broad',
        asin: 'B0GHI3',
        impressions: 2890,
        clicks: 76,
        cost: 22.10,
        sales: 76.80,
        acos: 28.8,
        roas: 3.47,
        date: '2026-05-10'
      },
      {
        campaignId: 'camp-002',
        campaignName: 'Planner Broad',
        asin: 'B0JKL4',
        impressions: 1540,
        clicks: 42,
        cost: 15.80,
        sales: 52.50,
        acos: 30.1,
        roas: 3.32,
        date: '2026-05-10'
      },
      {
        campaignId: 'camp-003',
        campaignName: 'Fitness Category',
        asin: 'B0MNO5',
        impressions: 890,
        clicks: 23,
        cost: 8.50,
        sales: 45.00,
        acos: 18.9,
        roas: 5.29,
        date: '2026-05-10'
      }
    ];
  }
}

/**
 * Main function to fetch Ads metrics
 */
export async function fetchAdsMetrics(
  credentials: AdsCredentials,
  dateRange: DateRange
): Promise<AdsMetrics[]> {
  const client = new AdsApiClient(credentials);
  return client.getCampaignPerformance(dateRange);
}

/**
 * Get mock Ads data for testing without credentials
 */
export function getMockAdsMetrics(): AdsMetrics[] {
  return [
    { campaignId: 'camp-001', campaignName: 'Journal Auto SP', asin: 'B0ABC1', impressions: 5420, clicks: 187, cost: 45.20, sales: 112.50, acos: 40.2, roas: 2.49, date: '2026-05-10' },
    { campaignId: 'camp-001', campaignName: 'Journal Auto SP', asin: 'B0DEF2', impressions: 3210, clicks: 98, cost: 28.40, sales: 89.60, acos: 31.7, roas: 3.16, date: '2026-05-10' },
    { campaignId: 'camp-002', campaignName: 'Planner Broad', asin: 'B0GHI3', impressions: 2890, clicks: 76, cost: 22.10, sales: 76.80, acos: 28.8, roas: 3.47, date: '2026-05-10' },
    { campaignId: 'camp-002', campaignName: 'Planner Broad', asin: 'B0JKL4', impressions: 1540, clicks: 42, cost: 15.80, sales: 52.50, acos: 30.1, roas: 3.32, date: '2026-05-10' },
    { campaignId: 'camp-003', campaignName: 'Fitness Category', asin: 'B0MNO5', impressions: 890, clicks: 23, cost: 8.50, sales: 45.00, acos: 18.9, roas: 5.29, date: '2026-05-10' },
  ];
}