/**
 * Analytics Database
 * JSON-based time-series storage for performance data
 * 
 * Note: Using JSON files instead of SQLite due to native module issues
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { KdpSale } from '../data/kdp-scraper';
import { AdsMetrics } from '../data/ads-api';

/**
 * Performance record with dimension data
 */
export interface PerformanceRecord {
  asin: string;
  title: string;
  niche: string;
  coverStyle: string;
  units: number;
  royalty: number;
  adImpressions: number;
  adClicks: number;
  adSpend: number;
  adSales: number;
  acos: number;
  roas: number;
  date: string;
}

/**
 * Weekly snapshot for trend analysis
 */
export interface WeeklySnapshot {
  id: string;
  weekStart: string;
  weekEnd: string;
  records: PerformanceRecord[];
  summary: {
    totalUnits: number;
    totalRoyalty: number;
    totalAdSpend: number;
    totalAdSales: number;
    avgAcos: number;
    avgRoas: number;
  };
  createdAt: string;
}

/**
 * Analytics DB configuration
 */
interface AnalyticsConfig {
  dataDir: string;
}

/**
 * Analytics Database class
 */
export class AnalyticsDB {
  private dataDir: string;
  
  constructor(config?: Partial<AnalyticsConfig>) {
    this.dataDir = config?.dataDir || join(process.cwd(), '.kdp-data');
    this.ensureDataDir();
  }
  
  private ensureDataDir(): void {
    if (!existsSync(this.dataDir)) {
      mkdirSync(this.dataDir, { recursive: true });
    }
  }
  
  private getSnapshotPath(weekStart: string): string {
    return join(this.dataDir, `snapshot-${weekStart}.json`);
  }
  
  private getHistoryPath(): string {
    return join(this.dataDir, 'history.json');
  }
  
  /**
   * Store weekly snapshot
   */
  async storeWeeklySnapshot(snapshot: WeeklySnapshot): Promise<void> {
    const path = this.getSnapshotPath(snapshot.weekStart);
    writeFileSync(path, JSON.stringify(snapshot, null, 2));
    
    // Also append to history
    const history = this.getHistoricalData(52);
    history.push(snapshot);
    writeFileSync(this.getHistoryPath(), JSON.stringify(history, null, 2));
  }
  
  /**
   * Get historical data for last N weeks
   */
  getHistoricalData(weeks: number = 12): WeeklySnapshot[] {
    const path = this.getHistoryPath();
    
    if (!existsSync(path)) {
      return [];
    }
    
    try {
      const data = readFileSync(path, 'utf-8');
      const history: WeeklySnapshot[] = JSON.parse(data);
      return history.slice(-weeks);
    } catch {
      return [];
    }
  }
  
  /**
   * Get performance trend for a specific ASIN
   */
  getPerformanceTrend(asin: string, weeks: number = 4): { date: string; units: number; royalty: number }[] {
    const history = this.getHistoricalData(weeks);
    const trend: { date: string; units: number; royalty: number }[] = [];
    
    for (const snapshot of history) {
      const record = snapshot.records.find(r => r.asin === asin);
      if (record) {
        trend.push({
          date: snapshot.weekStart,
          units: record.units,
          royalty: record.royalty
        });
      }
    }
    
    return trend;
  }
  
  /**
   * Get recent snapshot
   */
  getLatestSnapshot(): WeeklySnapshot | null {
    const history = this.getHistoricalData(1);
    return history[0] || null;
  }
}

/**
 * Create analytics DB instance
 */
export function createAnalyticsDB(config?: Partial<AnalyticsConfig>): AnalyticsDB {
  return new AnalyticsDB(config);
}