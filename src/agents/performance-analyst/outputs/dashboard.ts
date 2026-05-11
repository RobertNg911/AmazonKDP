/**
 * Performance Dashboard Generator
 * Weekly performance dashboard with key metrics
 */

import { PerformanceRecord } from '../storage/analytics-db';

/**
 * Dashboard report structure
 */
export interface DashboardReport {
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  summary: {
    totalSales: number;
    totalRoyalty: number;
    totalAdSpend: number;
    totalAdSales: number;
    avgAcos: number;
    avgRoas: number;
    topPerformer: string;
  };
  topBooks: { title: string; asin: string; units: number; royalty: number }[];
  trends: { date: string; units: number }[];
  byNiche: { niche: string; units: number; royalty: number; avgRoyalty: number }[];
  byCoverStyle: { style: string; units: number; royalty: number; avgRoyalty: number }[];
}

/**
 * Generate dashboard report from performance records
 */
export function generateDashboard(
  records: PerformanceRecord[],
  options: { weekStart?: string; weekEnd?: string } = {}
): DashboardReport {
  const now = new Date();
  const weekStart = options.weekStart || getWeekStart(now).toISOString().split('T')[0];
  const weekEnd = options.weekEnd || now.toISOString().split('T')[0];
  
  // Calculate summary metrics
  const totalSales = records.reduce((sum, r) => sum + r.units, 0);
  const totalRoyalty = records.reduce((sum, r) => sum + r.royalty, 0);
  const totalAdSpend = records.reduce((sum, r) => sum + r.adSpend, 0);
  const totalAdSales = records.reduce((sum, r) => sum + r.adSales, 0);
  const avgAcos = records.length > 0 
    ? records.reduce((sum, r) => sum + r.acos, 0) / records.length 
    : 0;
  const avgRoas = records.length > 0 
    ? records.reduce((sum, r) => sum + r.roas, 0) / records.length 
    : 0;
  
  // Get top 5 books by royalty
  const sortedByRoyalty = [...records].sort((a, b) => b.royalty - a.royalty);
  const topBooks = sortedByRoyalty.slice(0, 5).map(r => ({
    title: r.title,
    asin: r.asin,
    units: r.units,
    royalty: r.royalty
  }));
  
  // Top performer name
  const topPerformer = topBooks[0]?.title || 'N/A';
  
  // Get weekly trends (group by date)
  const byDate = new Map<string, number>();
  for (const record of records) {
    const existing = byDate.get(record.date) || 0;
    byDate.set(record.date, existing + record.units);
  }
  const trends = Array.from(byDate.entries())
    .map(([date, units]) => ({ date, units }))
    .sort((a, b) => a.date.localeCompare(b.date));
  
  // Get performance by niche
  const byNicheMap = new Map<string, { units: number; royalty: number; count: number }>();
  for (const record of records) {
    const existing = byNicheMap.get(record.niche) || { units: 0, royalty: 0, count: 0 };
    existing.units += record.units;
    existing.royalty += record.royalty;
    existing.count += 1;
    byNicheMap.set(record.niche, existing);
  }
  const byNiche = Array.from(byNicheMap.entries())
    .map(([niche, data]) => ({
      niche,
      units: data.units,
      royalty: data.royalty,
      avgRoyalty: data.royalty / data.count
    }))
    .sort((a, b) => b.royalty - a.royalty);
  
  // Get performance by cover style
  const byCoverStyleMap = new Map<string, { units: number; royalty: number; count: number }>();
  for (const record of records) {
    const existing = byCoverStyleMap.get(record.coverStyle) || { units: 0, royalty: 0, count: 0 };
    existing.units += record.units;
    existing.royalty += record.royalty;
    existing.count += 1;
    byCoverStyleMap.set(record.coverStyle, existing);
  }
  const byCoverStyle = Array.from(byCoverStyleMap.entries())
    .map(([style, data]) => ({
      style,
      units: data.units,
      royalty: data.royalty,
      avgRoyalty: data.royalty / data.count
    }))
    .sort((a, b) => b.royalty - a.royalty);
  
  return {
    weekStart,
    weekEnd,
    generatedAt: new Date().toISOString(),
    summary: {
      totalSales,
      totalRoyalty,
      totalAdSpend,
      totalAdSales,
      avgAcos,
      avgRoas,
      topPerformer
    },
    topBooks,
    trends,
    byNiche,
    byCoverStyle
  };
}

/**
 * Format dashboard as text report
 */
export function formatDashboardText(report: DashboardReport): string {
  const lines: string[] = [];
  
  lines.push('=' .repeat(50));
  lines.push('=== Weekly Performance Report ===');
  lines.push('=' .repeat(50));
  lines.push(`Period: ${report.weekStart} to ${report.weekEnd}`);
  lines.push('');
  
  // Summary
  lines.push('SUMMARY:');
  lines.push(`  Total Sales: ${report.summary.totalSales} units`);
  lines.push(`  Total Royalty: $${report.summary.totalRoyalty.toFixed(2)}`);
  lines.push(`  Ad Spend: $${report.summary.totalAdSpend.toFixed(2)}`);
  lines.push(`  Ad Sales: $${report.summary.totalAdSales.toFixed(2)}`);
  lines.push(`  Avg ACoS: ${report.summary.avgAcos.toFixed(1)}%`);
  lines.push(`  Avg ROAS: ${report.summary.avgRoas.toFixed(2)}x`);
  lines.push('');
  
  // Top performers
  lines.push('TOP PERFORMERS:');
  for (let i = 0; i < report.topBooks.length; i++) {
    const book = report.topBooks[i];
    lines.push(`  ${i + 1}. ${book.title} - ${book.units} units, $${book.royalty.toFixed(2)}`);
  }
  lines.push('');
  
  // By niche
  lines.push('BY NICHE:');
  for (const n of report.byNiche) {
    lines.push(`  ${n.niche}: ${n.units} units, $${n.royalty.toFixed(2)} avg`);
  }
  lines.push('');
  
  // By cover style
  lines.push('BY COVER STYLE:');
  for (const s of report.byCoverStyle) {
    lines.push(`  ${s.style}: ${s.units} units, $${s.avgRoyalty.toFixed(2)} avg`);
  }
  lines.push('');
  
  // Weekly trend
  lines.push('WEEKLY TREND:');
  for (const t of report.trends) {
    lines.push(`  ${t.date}: ${t.units} units`);
  }
  lines.push('');
  lines.push('=' .repeat(50));
  
  return lines.join('\n');
}

/**
 * Get week start (Monday) for a date
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Helper for string repeat
 */
function repeat(char: string, count: number): string {
  return Array(count + 1).join(char);
}