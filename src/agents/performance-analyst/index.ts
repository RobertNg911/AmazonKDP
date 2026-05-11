/**
 * Performance Analyst Agent
 * Entry point and CLI handler
 */

import { Command } from 'commander';
import { PerformanceAnalyst, PerformanceAnalystInput, PerformanceAnalystOutput } from './performance-analyst';
import { KdpSale } from './data/kdp-scraper';
import { AdsMetrics } from './data/ads-api';
import { PerformanceRecord, WeeklySnapshot } from './storage/analytics-db';
import { DashboardReport } from './outputs/dashboard';
import { OptimizationPlan } from './analysis/optimizer';
import { ProductContext } from './analysis/correlator';

/**
 * Main function to run analysis via CLI or programmatic API
 */
export async function runAnalysis(input?: PerformanceAnalystInput): Promise<PerformanceAnalystOutput> {
  const agent = new PerformanceAnalyst(input);
  return agent.run();
}

/**
 * CLI handler
 */
export function createCLI() {
  const program = new Command();
  
  program
    .name('kdp analyze')
    .description('Run Performance Analyst to generate dashboard and optimization plan')
    .option('--range <range>', 'Date range (weekly, monthly, custom)', 'weekly')
    .option('--start-date <date>', 'Start date (YYYY-MM-DD)')
    .option('--end-date <date>', 'End date (YYYY-MM-DD)')
    .option('--output <file>', 'Output file path')
    .option('--mock', 'Use mock data (no credentials required)')
    .action(async (options) => {
      try {
        const input: PerformanceAnalystInput = {
          useMockData: options.mock,
          dateRange: options.startDate && options.endDate ? {
            startDate: options.startDate,
            endDate: options.endDate
          } : {
            startDate: getDateRange(options.range).startDate,
            endDate: getDateRange(options.range).endDate
          }
        };
        
        const result = await runAnalysis(input);
        
        // Output to console or file
        if (options.output) {
          // Write to file
          const { writeFileSync } = await import('fs');
          writeFileSync(options.output, JSON.stringify(result, null, 2));
          console.log(`Results written to ${options.output}`);
        } else {
          // Print summary
          console.log('\n=== Weekly Performance Report ===');
          console.log(`Total Sales: ${result.dashboard.summary.totalSales} units`);
          console.log(`Total Royalty: $${result.dashboard.summary.totalRoyalty.toFixed(2)}`);
          console.log(`Ad Spend: $${result.dashboard.summary.totalAdSpend.toFixed(2)}`);
          console.log(`Avg ACoS: ${result.dashboard.summary.avgAcos.toFixed(1)}%`);
          console.log('\nTop Performers:');
          result.dashboard.topBooks.forEach((book, i) => {
            console.log(`  ${i + 1}. ${book.title} - ${book.units} units, $${book.royalty.toFixed(2)}`);
          });
          console.log('\nOptimization Priorities:');
          result.optimizationPlan.nextWeekPriorities.slice(0, 3).forEach(p => {
            console.log(`  ${p.priority}. ${p.action}`);
          });
        }
        
        console.log('\nAnalysis complete!');
      } catch (error) {
        console.error('Analysis failed:', error);
        process.exit(1);
      }
    });
  
  return program;
}

/**
 * Get date range from string
 */
function getDateRange(range: string): { startDate: string; endDate: string } {
  const now = new Date();
  const endDate = now.toISOString().split('T')[0];
  
  let startDate: string;
  const days = range === 'weekly' ? 7 : range === 'monthly' ? 30 : 7;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  startDate = start.toISOString().split('T')[0];
  
  return { startDate, endDate };
}

// Export types
export type { 
  PerformanceAnalystInput, 
  PerformanceAnalystOutput,
  KdpSale,
  AdsMetrics,
  PerformanceRecord,
  WeeklySnapshot,
  DashboardReport,
  OptimizationPlan,
  ProductContext,
  BookContext,
  DateRange,
  AdsCredentials,
  KdpCredentials,
  AdsApiError,
  KdpAuthError
} from './data/kdp-scraper';

export {
  PerformanceAnalyst,
  runAnalysis,
  createCLI
};

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  createCLI().parse(process.argv);
}