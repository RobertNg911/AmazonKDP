/**
 * Keyword Research Service
 * Provides search volume analysis, competition density, and long-tail opportunities
 */

export interface KeywordAnalysis {
  keyword: string;
  searchVolume: number;
  competition: number;
  competitionDensity: 'low' | 'medium' | 'high';
  longTailOpportunities: string[];
  relatedKeywords: string[];
}

export interface KeywordCluster {
  id: string;
  keywords: string[];
  mainKeyword: string;
  estimatedVolume: number;
}

export interface CompetitionDensity {
  density: 'low' | 'medium' | 'high';
  competitorCount: number;
  avgReviewCount: number;
  marketSaturation: number;
}

// Mock data for search volume (in production, this would come from third-party APIs)
const MOCK_SEARCH_VOLUME: Record<string, number> = {
  'journal': 50000,
  'planner': 45000,
  'gratitude journal': 8000,
  'gratitude journal for anxiety': 500,
  'journal for mental health': 2000,
  'daily planner 2026': 15000,
  'goal setter planner': 3000,
  'fitness tracker planner': 2500,
  'puzzle book': 20000,
  'word search puzzle book': 5000,
  'sudoku puzzle book': 4000,
  'crossword puzzle book': 3500,
  'coloring book': 30000,
  'adult coloring book': 15000,
  'stress relief coloring book': 2500,
  'activity book': 18000,
  'kids activity book': 12000,
  'educational activity book': 8000,
};

const MOCK_COMPETITION: Record<string, number> = {
  'journal': 15000,
  'planner': 12000,
  'gratitude journal': 500,
  'gratitude journal for anxiety': 50,
  'journal for mental health': 300,
  'daily planner 2026': 2000,
  'goal setter planner': 400,
  'fitness tracker planner': 200,
  'puzzle book': 8000,
  'word search puzzle book': 800,
  'sudoku puzzle book': 600,
  'crossword puzzle book': 500,
  'coloring book': 10000,
  'adult coloring book': 3000,
  'stress relief coloring book': 400,
  'activity book': 6000,
  'kids activity book': 2000,
  'educational activity book': 1000,
};

// Generate long-tail opportunities based on seed keyword
function generateLongTailOpportunities(seedKeyword: string): string[] {
  const modifiers = [
    'for women',
    'for men',
    'for kids',
    'for adults',
    'beginner',
    'easy',
    'large print',
    '2026',
    'daily',
    'weekly',
    'monthly',
    'undated',
    'blank',
    'guided',
    'prompts',
    'self-care',
    'mindfulness',
    'anxiety relief',
    'stress relief',
    'productivity',
    'organization',
  ];

  const opportunities: string[] = [];
  
  // Generate combinations
  for (const modifier of modifiers.slice(0, 10)) {
    opportunities.push(`${seedKeyword} ${modifier}`);
  }
  
  return opportunities;
}

export class KeywordResearchService {
  /**
   * Analyze a keyword for search volume, competition, and opportunities
   */
  analyzeKeyword(keyword: string): KeywordAnalysis {
    const normalizedKeyword = keyword.toLowerCase();
    
    // Get mock data (in production, this would call external APIs)
    const searchVolume = MOCK_SEARCH_VOLUME[normalizedKeyword] ?? this.estimateSearchVolume(keyword);
    const competition = MOCK_COMPETITION[normalizedKeyword] ?? this.estimateCompetition(keyword);
    
    let competitionDensity: 'low' | 'medium' | 'high';
    if (competition < 100) {
      competitionDensity = 'low';
    } else if (competition < 1000) {
      competitionDensity = 'medium';
    } else {
      competitionDensity = 'high';
    }

    // Generate long-tail opportunities
    const longTailOpportunities = generateLongTailOpportunities(keyword);
    
    // Get related keywords
    const relatedKeywords = this.getRelatedKeywords(keyword);

    return {
      keyword,
      searchVolume,
      competition,
      competitionDensity,
      longTailOpportunities,
      relatedKeywords,
    };
  }

  /**
   * Estimate search volume for unknown keywords
   */
  private estimateSearchVolume(keyword: string): number {
    // Simple heuristic: longer keywords = lower volume
    const wordCount = keyword.split(' ').length;
    const baseVolume = 1000;
    return Math.max(100, baseVolume / wordCount);
  }

  /**
   * Estimate competition for unknown keywords
   */
  private estimateCompetition(keyword: string): number {
    // Simple heuristic: more generic = more competition
    const wordCount = keyword.split(' ').length;
    const baseCompetition = 5000;
    return Math.max(50, baseCompetition / wordCount);
  }

  /**
   * Get related keywords based on seed keyword
   */
  private getRelatedKeywords(keyword: string): string[] {
    const relatedMap: Record<string, string[]> = {
      'journal': ['gratitude journal', 'journal for mental health', 'reflection journal', 'bullet journal'],
      'planner': ['daily planner', 'weekly planner', 'goal planner', 'planner 2026'],
      'puzzle': ['word search', 'sudoku', 'crossword', 'puzzle book for adults'],
      'coloring': ['adult coloring', 'stress relief coloring', 'mandala coloring'],
      'activity': ['kids activity', 'educational activity', 'learning activity'],
    };

    const keywordLower = keyword.toLowerCase();
    for (const [key, related] of Object.entries(relatedMap)) {
      if (keywordLower.includes(key)) {
        return related;
      }
    }

    return [];
  }

  /**
   * Cluster keywords by semantic similarity (mock implementation)
   */
  clusterKeywords(keywords: string[]): KeywordCluster[] {
    const clusters: Map<string, KeywordCluster> = new Map();
    
    for (const keyword of keywords) {
      const analysis = this.analyzeKeyword(keyword);
      
      // Simple clustering by primary topic
      const clusterId = this.getClusterId(keyword);
      
      if (!clusters.has(clusterId)) {
        clusters.set(clusterId, {
          id: clusterId,
          keywords: [],
          mainKeyword: keyword,
          estimatedVolume: analysis.searchVolume,
        });
      }
      
      const cluster = clusters.get(clusterId)!;
      cluster.keywords.push(keyword);
      cluster.estimatedVolume += analysis.searchVolume;
    }

    return Array.from(clusters.values());
  }

  /**
   * Get cluster ID based on keyword topic
   */
  private getClusterId(keyword: string): string {
    const keywordLower = keyword.toLowerCase();
    
    if (keywordLower.includes('journal')) return 'journal';
    if (keywordLower.includes('planner')) return 'planner';
    if (keywordLower.includes('puzzle') || keywordLower.includes('sudoku') || keywordLower.includes('word search')) return 'puzzle';
    if (keywordLower.includes('color')) return 'coloring';
    if (keywordLower.includes('activity')) return 'activity';
    
    return 'other';
  }

  /**
   * Get competition density for a niche
   */
  getCompetitionDensity(niche: string): CompetitionDensity {
    const analysis = this.analyzeKeyword(niche);
    
    let density: 'low' | 'medium' | 'high';
    if (analysis.competition < 100) {
      density = 'low';
    } else if (analysis.competition < 1000) {
      density = 'medium';
    } else {
      density = 'high';
    }

    // Mock review data
    const avgReviewCount = Math.round(analysis.competition * 0.5);
    const marketSaturation = Math.min(100, Math.round((analysis.competition / 15000) * 100));

    return {
      density,
      competitorCount: analysis.competition,
      avgReviewCount,
      marketSaturation,
    };
  }

  /**
   * Generate long-tail keyword opportunities
   */
  generateLongTailOpportunities(seedKeyword: string): string[] {
    return generateLongTailOpportunities(seedKeyword);
  }
}