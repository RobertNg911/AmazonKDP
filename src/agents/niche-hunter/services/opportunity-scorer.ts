/**
 * Opportunity Scorer Service
 * Provides composite scoring with weighted factors for niche evaluation
 */

export interface NicheScore {
  demand: number;        // 0-100: Based on search volume + BSR signals
  competition: number;   // 0-100: Inverted — fewer/weak competitors = higher score
  profitability: number; // 0-100: Royalty potential based on price range
  trend: number;         // 0-100: Seasonality, growth signals
}

export interface NicheInput {
  name: string;
  category: string;
  demand?: number;
  competition?: number;
  profitability?: number;
  trend?: number;
}

export interface ScoredNiche {
  niche: string;
  category: string;
  scores: NicheScore;
  compositeScore: number;
  recommendation: 'high' | 'medium' | 'low';
}

// Weights for composite scoring
const SCORE_WEIGHTS = {
  demand: 0.30,
  competition: 0.30,
  profitability: 0.25,
  trend: 0.15,
};

export class OpportunityScorer {
  /**
   * Calculate composite score from individual scores
   * 
   * Note: competition score is INVERTED - low competition = high score
   * So if competition input is high (lots of competitors), we need to invert it
   */
  calculateCompositeScore(scores: NicheScore): number {
    // Invert competition score (high competition input = low score output)
    const invertedCompetition = 100 - scores.competition;
    
    const composite = (
      scores.demand * SCORE_WEIGHTS.demand +
      invertedCompetition * SCORE_WEIGHTS.competition +
      scores.profitability * SCORE_WEIGHTS.profitability +
      scores.trend * SCORE_WEIGHTS.trend
    );

    // Round to nearest integer and clamp to 0-100
    return Math.max(0, Math.min(100, Math.round(composite)));
  }

  /**
   * Score multiple niches
   */
  scoreNiches(niches: NicheInput[]): ScoredNiche[] {
    const scoredNiches: ScoredNiche[] = [];

    for (const niche of niches) {
      // Use provided scores or default to 50 (neutral)
      const scores: NicheScore = {
        demand: niche.demand ?? 50,
        competition: niche.competition ?? 50,
        profitability: niche.profitability ?? 50,
        trend: niche.trend ?? 50,
      };

      const compositeScore = this.calculateCompositeScore(scores);
      const recommendation = this.getRecommendation(compositeScore);

      scoredNiches.push({
        niche: niche.name,
        category: niche.category,
        scores,
        compositeScore,
        recommendation,
      });
    }

    return scoredNiches;
  }

  /**
   * Rank top N niches by composite score
   */
  rankTopN(scoredNiches: ScoredNiche[], count: number): ScoredNiche[] {
    // Sort by composite score descending
    const sorted = [...scoredNiches].sort((a, b) => b.compositeScore - a.compositeScore);
    
    // Return top N
    return sorted.slice(0, count);
  }

  /**
   * Get recommendation based on composite score
   */
  getRecommendation(score: number): 'high' | 'medium' | 'low' {
    if (score >= 70) {
      return 'high';
    } else if (score >= 40) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * Score a single niche and return detailed results
   */
  scoreSingleNiche(
    nicheName: string,
    category: string,
    demand: number,
    competition: number,
    profitability: number,
    trend: number
  ): ScoredNiche {
    const scores: NicheScore = {
      demand: Math.max(0, Math.min(100, demand)),
      competition: Math.max(0, Math.min(100, competition)),
      profitability: Math.max(0, Math.min(100, profitability)),
      trend: Math.max(0, Math.min(100, trend)),
    };

    const compositeScore = this.calculateCompositeScore(scores);
    const recommendation = this.getRecommendation(compositeScore);

    return {
      niche: nicheName,
      category,
      scores,
      compositeScore,
      recommendation,
    };
  }

  /**
   * Get score breakdown for display
   */
  getScoreBreakdown(scores: NicheScore): {
    demand: { value: number; weight: number; weighted: number };
    competition: { value: number; weight: number; weighted: number };
    profitability: { value: number; weight: number; weighted: number };
    trend: { value: number; weight: number; weighted: number };
  } {
    const invertedCompetition = 100 - scores.competition;

    return {
      demand: {
        value: scores.demand,
        weight: SCORE_WEIGHTS.demand * 100,
        weighted: Math.round(scores.demand * SCORE_WEIGHTS.demand),
      },
      competition: {
        value: scores.competition,
        weight: SCORE_WEIGHTS.competition * 100,
        weighted: Math.round(invertedCompetition * SCORE_WEIGHTS.competition),
      },
      profitability: {
        value: scores.profitability,
        weight: SCORE_WEIGHTS.profitability * 100,
        weighted: Math.round(scores.profitability * SCORE_WEIGHTS.profitability),
      },
      trend: {
        value: scores.trend,
        weight: SCORE_WEIGHTS.trend * 100,
        weighted: Math.round(scores.trend * SCORE_WEIGHTS.trend),
      },
    };
  }
}