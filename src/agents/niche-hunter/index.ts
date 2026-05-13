/**
 * Niche Hunter Agent
 * Researches and validates KDP niches with commercial potential
 * Outputs top 20 scored niches for downstream agents
 */

import { BSRAnalyzer } from './services/bsr-analyzer.js';
import { KeywordResearchService } from './services/keyword-research.js';
import { OpportunityScorer } from './services/opportunity-scorer.js';
import { RoyaltyEstimator } from './services/royalty-estimator.js';
import type {
  NicheAnalysis,
  NicheHunterOptions,
  NicheHunterResult,
} from './types/index.js';

// Default seed niches for initial research
const DEFAULT_SEED_NICHES = [
  'gratitude journal for anxiety',
  'daily planner 2026',
  'word search puzzle book',
  'adult coloring book stress relief',
  'kids activity book',
  'journal for mental health',
  'goal setter planner',
  'sudoku puzzle book',
  'educational activity book',
  'self-care journal',
  'fitness tracker planner',
  'crossword puzzle book',
  'reflection journal',
  'undated planner',
  'budget planner',
  'habit tracker journal',
  'recipe journal',
  'travel planner journal',
  'plant care journal',
  'reading log book',
];

export class NicheHunterAgent {
  private bsrAnalyzer: BSRAnalyzer;
  private keywordResearch: KeywordResearchService;
  private opportunityScorer: OpportunityScorer;
  private royaltyEstimator: RoyaltyEstimator;

  constructor(options: NicheHunterOptions = {}) {
    this.bsrAnalyzer = new BSRAnalyzer();
    this.keywordResearch = new KeywordResearchService();
    this.opportunityScorer = new OpportunityScorer();
    this.royaltyEstimator = new RoyaltyEstimator();
  }

  /**
   * Run the Niche Hunter agent
   * Returns top N scored niches
   */
  async run(options: NicheHunterOptions = {}): Promise<NicheHunterResult> {
    const startTime = Date.now();
    
    const seedNiches = options.seedNiches ?? DEFAULT_SEED_NICHES;
    const maxResults = options.maxResults ?? 20;

    // Analyze each seed niche
    const analyzedNiches: NicheAnalysis[] = [];

    for (const niche of seedNiches) {
      try {
        const analysis = await this.analyzeNiche(niche);
        analyzedNiches.push(analysis);
      } catch (error) {
        console.warn(`Failed to analyze niche "${niche}":`, error);
      }
    }

    // Score all niches
    const scoredNiches = this.scoreAndRankNiches(analyzedNiches);

    // Take top N
    const topNiches = scoredNiches.slice(0, maxResults);

    const executionTime = Date.now() - startTime;

    return {
      niches: topNiches,
      totalAnalyzed: analyzedNiches.length,
      executionTime,
    };
  }

  /**
   * Analyze a single niche
   */
  private async analyzeNiche(nicheName: string): Promise<NicheAnalysis> {
    // Get keyword data
    const keywordData = this.keywordResearch.analyzeKeyword(nicheName);
    
    // Get competition density
    const competitionDensity = this.keywordResearch.getCompetitionDensity(nicheName);
    
    // Estimate BSR data (in production, this would come from API)
    const estimatedBSR = this.estimateBSRFromVolume(keywordData.searchVolume);
    const bsrAnalysis = this.bsrAnalyzer.analyzeCategory({
      averageBSR: estimatedBSR,
    });

    // Estimate profitability (assume typical B&W 100 pages)
    const typicalPageCount = 100;
    const priceRange = this.royaltyEstimator.recommendPriceRange(typicalPageCount, 'bw', 25);
    const estimatedRoyalty = this.royaltyEstimator.calculateNetRoyalty(
      priceRange.recommended,
      typicalPageCount,
      'bw'
    );
    const printCost = this.royaltyEstimator.estimatePrintCost(typicalPageCount, 'bw').totalCost;

    // Calculate demand score (0-100)
    const demandScore = this.calculateDemandScore(keywordData.searchVolume, bsrAnalysis.demandLevel);
    
    // Calculate competition score (0-100) - inverted in final calculation
    const competitionScore = this.calculateCompetitionScore(
      competitionDensity.competitorCount,
      competitionDensity.avgReviewCount
    );
    
    // Calculate profitability score (0-100)
    const profitabilityScore = this.calculateProfitabilityScore(
      estimatedRoyalty,
      priceRange.recommended
    );
    
    // Calculate trend score (simplified - could be enhanced with historical data)
    const trendScore = this.calculateTrendScore(nicheName);

    // Get composite score
    const opportunityScore = this.opportunityScorer.calculateCompositeScore({
      demand: demandScore,
      competition: competitionScore,
      profitability: profitabilityScore,
      trend: trendScore,
    });

    const recommendation = this.opportunityScorer.getRecommendation(opportunityScore);

    return {
      niche: nicheName,
      category: this.detectCategory(nicheName),
      bsrData: {
        averageBSR: estimatedBSR,
        estimatedDailySales: bsrAnalysis.averageDailySales,
        demandLevel: bsrAnalysis.demandLevel,
      },
      keywordData: {
        searchVolume: keywordData.searchVolume,
        competition: keywordData.competition,
        competitionDensity: keywordData.competitionDensity,
        longTailOpportunities: keywordData.longTailOpportunities.slice(0, 5),
      },
      profitability: {
        estimatedRoyaltyPerUnit: estimatedRoyalty,
        printCost,
        priceRange: {
          min: priceRange.min,
          max: priceRange.max,
          recommended: priceRange.recommended,
        },
      },
      opportunityScore,
      recommendation,
    };
  }

  /**
   * Estimate BSR from search volume (rough approximation)
   */
  private estimateBSRFromVolume(searchVolume: number): number {
    // Higher search volume typically means lower (better) BSR
    if (searchVolume > 30000) return 2000;
    if (searchVolume > 10000) return 5000;
    if (searchVolume > 5000) return 10000;
    if (searchVolume > 2000) return 20000;
    if (searchVolume > 500) return 50000;
    return 100000;
  }

  /**
   * Detect category from niche name
   */
  private detectCategory(nicheName: string): string {
    const name = nicheName.toLowerCase();
    
    if (name.includes('journal')) return 'Journals';
    if (name.includes('planner')) return 'Planners';
    if (name.includes('puzzle') || name.includes('sudoku') || name.includes('word search') || name.includes('crossword')) return 'Puzzle Books';
    if (name.includes('color')) return 'Coloring';
    if (name.includes('activity')) return 'Activity Books';
    
    return 'Other';
  }

  /**
   * Calculate demand score (0-100)
   */
  private calculateDemandScore(searchVolume: number, demandLevel: 'high' | 'medium' | 'low'): number {
    // Normalize search volume to 0-100
    const volumeScore = Math.min(100, Math.round((searchVolume / 50000) * 100));
    
    // Combine with demand level
    const levelScore = demandLevel === 'high' ? 100 : demandLevel === 'medium' ? 70 : 40;
    
    return Math.round((volumeScore + levelScore) / 2);
  }

  /**
   * Calculate competition score (0-100)
   * Higher score = less competition (better)
   */
  private calculateCompetitionScore(competitorCount: number, avgReviewCount: number): number {
    // Fewer competitors = higher score
    let competitorScore: number;
    if (competitorCount < 100) competitorScore = 100;
    else if (competitorCount < 500) competitorScore = 80;
    else if (competitorCount < 1000) competitorScore = 60;
    else if (competitorCount < 5000) competitorScore = 40;
    else competitorScore = 20;

    // Lower avg review count = weaker competition = higher score
    let reviewScore: number;
    if (avgReviewCount < 50) reviewScore = 100;
    else if (avgReviewCount < 200) reviewScore = 80;
    else if (avgReviewCount < 500) reviewScore = 60;
    else reviewScore = 40;

    return Math.round((competitorScore + reviewScore) / 2);
  }

  /**
   * Calculate profitability score (0-100)
   */
  private calculateProfitabilityScore(royalty: number, price: number): number {
    // Higher royalty = higher score
    if (royalty >= 4) return 100;
    if (royalty >= 3) return 80;
    if (royalty >= 2) return 60;
    if (royalty >= 1) return 40;
    return 20;
  }

  /**
   * Calculate trend score (0-100)
   */
  private calculateTrendScore(nicheName: string): number {
    const name = nicheName.toLowerCase();
    
    // Check for trend indicators
    if (name.includes('2026')) return 90;
    if (name.includes('daily')) return 70;
    if (name.includes('new')) return 80;
    if (name.includes('trending') || name.includes('popular')) return 85;
    
    // Default to moderate trend
    return 50;
  }

  /**
   * Score and rank niches
   */
  private scoreAndRankNiches(niches: NicheAnalysis[]): NicheAnalysis[] {
    return [...niches].sort((a, b) => b.opportunityScore - a.opportunityScore);
  }
}

// Export convenience function
export async function findNiches(options: NicheHunterOptions = {}): Promise<NicheHunterResult> {
  const agent = new NicheHunterAgent(options);
  return agent.run(options);
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const maxResults = args.includes('--help') 
    ? undefined 
    : parseInt(args.find(a => a.startsWith('--max='))?.split('=')[1] ?? '20', 10);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Niche Hunter Agent - Find KDP niches with commercial potential

Usage:
  node dist/agents/niche-hunter/index.js [--max=20]

Options:
  --max=<number>  Maximum number of niches to return (default: 20)
  --help, -h      Show this help message
`);
    process.exit(0);
  }

  const result = await findNiches({ maxResults });
  
  console.log('\n=== Niche Hunter Results ===\n');
  console.log(`Analyzed ${result.totalAnalyzed} niches in ${result.executionTime}ms\n`);
  
  result.niches.forEach((niche, index) => {
    console.log(`${index + 1}. ${niche.niche}`);
    console.log(`   Score: ${niche.opportunityScore}/100 (${niche.recommendation})`);
    console.log(`   Search Volume: ${niche.keywordData.searchVolume.toLocaleString()}`);
    console.log(`   Competition: ${niche.keywordData.competitionDensity}`);
    console.log(`   Est. Royalty: $${niche.profitability.estimatedRoyaltyPerUnit.toFixed(2)}/unit`);
    console.log(`   Price Range: $${niche.profitability.priceRange.min.toFixed(2)} - $${niche.profitability.priceRange.max.toFixed(2)}`);
    console.log('');
  });
}