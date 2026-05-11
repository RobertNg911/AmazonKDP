/**
 * Performance Correlator
 * Cross-dimension correlation with ProductContext
 */

import { KdpSale } from '../data/kdp-scraper';
import { AdsMetrics } from '../data/ads-api';
import { PerformanceRecord } from '../storage/analytics-db';

/**
 * Book context from earlier agents
 */
export interface BookContext {
  asin: string;
  title: string;
  niche: string;
  coverStyle: string;
  listingApproach: string;
  keywords: string[];
}

/**
 * Product context containing all books from earlier phases
 */
export interface ProductContext {
  books: BookContext[];
  niches: { name: string; score: number }[];
  campaigns: { name: string; keywords: string[] }[];
}

/**
 * Correlate sales data with ProductContext to create PerformanceRecord[]
 */
export function correlateSalesWithContext(
  sales: KdpSale[],
  ads: AdsMetrics[],
  productContext: ProductContext
): PerformanceRecord[] {
  const records: PerformanceRecord[] = [];
  
  for (const sale of sales) {
    // Find matching book in ProductContext
    const book = productContext.books.find(b => b.asin === sale.asin);
    
    // Find matching ad data
    const adMetrics = ads.find(a => a.asin === sale.asin);
    
    // Create performance record
    const record: PerformanceRecord = {
      asin: sale.asin,
      title: sale.title,
      niche: book?.niche || 'unknown',
      coverStyle: book?.coverStyle || 'unknown',
      units: sale.units,
      royalty: sale.royalty,
      adImpressions: adMetrics?.impressions || 0,
      adClicks: adMetrics?.clicks || 0,
      adSpend: adMetrics?.cost || 0,
      adSales: adMetrics?.sales || 0,
      acos: adMetrics?.acos || 0,
      roas: adMetrics?.roas || 0,
      date: sale.date
    };
    
    records.push(record);
  }
  
  return records;
}

/**
 * Calculate ACOS (Advertising Cost of Sales)
 * ACOS = (adSpend / adSales) * 100
 */
export function calculateACOS(spend: number, sales: number): number {
  if (sales === 0) return 0;
  return (spend / sales) * 100;
}

/**
 * Group performance records by dimension
 */
export function groupByDimension(
  records: PerformanceRecord[],
  dimension: 'niche' | 'coverStyle' | 'listingApproach'
): Map<string, PerformanceRecord[]> {
  const grouped = new Map<string, PerformanceRecord[]>();
  
  for (const record of records) {
    let key = 'unknown';
    
    switch (dimension) {
      case 'niche':
        key = record.niche;
        break;
      case 'coverStyle':
        key = record.coverStyle;
        break;
      case 'listingApproach':
        key = record.listingApproach || 'standard';
        break;
    }
    
    const existing = grouped.get(key) || [];
    existing.push(record);
    grouped.set(key, existing);
  }
  
  return grouped;
}

/**
 * Aggregate metrics by dimension
 */
export function aggregateByDimension(
  records: PerformanceRecord[],
  dimension: 'niche' | 'coverStyle'
): { dimension: string; totalUnits: number; totalRoyalty: number; avgRoyalty: number }[] {
  const grouped = groupByDimension(records, dimension);
  const aggregated: { dimension: string; totalUnits: number; totalRoyalty: number; avgRoyalty: number }[] = [];
  
  for (const [key, recs] of grouped.entries()) {
    const totalUnits = recs.reduce((sum, r) => sum + r.units, 0);
    const totalRoyalty = recs.reduce((sum, r) => sum + r.royalty, 0);
    const avgRoyalty = recs.length > 0 ? totalRoyalty / recs.length : 0;
    
    aggregated.push({
      dimension: key,
      totalUnits,
      totalRoyalty,
      avgRoyalty
    });
  }
  
  return aggregated.sort((a, b) => b.totalRoyalty - a.totalRoyalty);
}

/**
 * Get mock ProductContext for testing
 */
export function getMockProductContext(): ProductContext {
  return {
    books: [
      { asin: 'B0ABC1', title: 'Ultimate Journal', niche: 'Self Improvement', coverStyle: 'Minimalist', listingApproach: 'keyword_rich', keywords: ['journal', 'self improvement'] },
      { asin: 'B0DEF2', title: 'Gratitude Planner', niche: 'Self Improvement', coverStyle: 'Floral', listingApproach: 'keyword_rich', keywords: ['planner', 'gratitude'] },
      { asin: 'B0GHI3', title: 'Bible Study Journal', niche: 'Christian Living', coverStyle: 'Classic', listingApproach: 'category_focused', keywords: ['bible study', 'journal'] },
      { asin: 'B0JKL4', title: 'Fitness Tracker', niche: 'Health & Fitness', coverStyle: 'Bold', listingApproach: 'benefit_driven', keywords: ['fitness', 'tracker'] },
      { asin: 'B0MNO5', title: 'Goal Setter', niche: 'Self Improvement', coverStyle: 'Minimalist', listingApproach: 'keyword_rich', keywords: ['goals', 'productivity'] },
    ],
    niches: [
      { name: 'Self Improvement', score: 85 },
      { name: 'Christian Living', score: 78 },
      { name: 'Health & Fitness', score: 72 },
    ],
    campaigns: [
      { name: 'Journal Auto SP', keywords: ['journal', 'planner'] },
      { name: 'Planner Broad', keywords: ['planner', 'organizer'] },
      { name: 'Fitness Category', keywords: ['fitness', 'workout'] },
    ]
  };
}