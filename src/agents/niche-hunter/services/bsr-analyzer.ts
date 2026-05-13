/**
 * BSR Analyzer Service
 * Converts Amazon Best Seller Rank to estimated sales using established formulas
 */

export interface BSRDataInput {
  averageBSR: number;
  topBSR?: number;
  worstBSR?: number;
  productCount?: number;
}

export interface SalesEstimate {
  bsr: number;
  dailySales: number;
  monthlySales: number;
  category: string;
}

export interface CategoryAnalysis {
  averageDailySales: number;
  demandLevel: 'high' | 'medium' | 'low';
  categoryMultiplier: number;
}

export interface ASINBSRData {
  asin: string;
  bsr: number;
  category?: string;
}

// Category multipliers for low-content books
const CATEGORY_MULTIPLIERS: Record<string, number> = {
  Journals: 0.5,
  'Puzzle Books': 0.8,
  Planners: 0.6,
  Notebooks: 0.55,
  Coloring: 0.75,
  Activity: 0.7,
  default: 0.7,
};

export class BSRAnalyzer {
  /**
   * Estimate daily sales from BSR using the formula:
   * daily_sales ≈ (best_bsr_rank ^ -0.85) * category_multiplier
   */
  estimateDailySales(bsr: number, categoryMultiplier: number = 0.7): number {
    if (categoryMultiplier <= 0) {
      throw new Error('Category multiplier must be greater than 0');
    }

    if (bsr <= 0) {
      throw new Error('BSR must be greater than 0');
    }

    // Apply the BSR-to-sales estimation formula
    let dailySales: number;

    if (bsr <= 1000) {
      // BSR < 1,000 → ~100+ sales/day
      dailySales = Math.round(bsr * 0.15 * categoryMultiplier);
    } else if (bsr <= 5000) {
      // BSR 1,000-5,000 → ~20-100 sales/day
      dailySales = Math.round((5000 / bsr) * 20 * categoryMultiplier);
    } else if (bsr <= 20000) {
      // BSR 5,000-20,000 → ~5-20 sales/day
      dailySales = Math.round((20000 / bsr) * 5 * categoryMultiplier);
    } else if (bsr <= 100000) {
      // BSR 20,000-100,000 → ~1-5 sales/day
      dailySales = Math.round((100000 / bsr) * 1 * categoryMultiplier);
    } else {
      // BSR > 100,000 → <1 sale/day
      dailySales = Math.round((100000 / bsr) * 0.1 * categoryMultiplier);
    }

    return Math.max(0, dailySales);
  }

  /**
   * Convert BSR to sales estimate for a specific category
   */
  convertBSRToSalesEstimate(bsr: number, category: string): SalesEstimate {
    const multiplier = CATEGORY_MULTIPLIERS[category] ?? CATEGORY_MULTIPLIERS.default;
    const dailySales = this.estimateDailySales(bsr, multiplier);

    return {
      bsr,
      dailySales,
      monthlySales: dailySales * 30,
      category,
    };
  }

  /**
   * Analyze category from BSR data
   */
  analyzeCategory(bsrData: BSRDataInput): CategoryAnalysis {
    const multiplier = CATEGORY_MULTIPLIERS.default;
    const averageDailySales = this.estimateDailySales(bsrData.averageBSR, multiplier);

    let demandLevel: 'high' | 'medium' | 'low';
    if (averageDailySales >= 20) {
      demandLevel = 'high';
    } else if (averageDailySales >= 5) {
      demandLevel = 'medium';
    } else {
      demandLevel = 'low';
    }

    return {
      averageDailySales,
      demandLevel,
      categoryMultiplier: multiplier,
    };
  }

  /**
   * Sort ASINs by estimated sales (descending)
   */
  sortByEstimatedSales(asinData: ASINBSRData[]): ASINBSRData[] {
    return [...asinData].sort((a, b) => {
      const salesA = this.estimateDailySales(a.bsr, CATEGORY_MULTIPLIERS.default);
      const salesB = this.estimateDailySales(b.bsr, CATEGORY_MULTIPLIERS.default);
      return salesB - salesA;
    });
  }

  /**
   * Get category multiplier
   */
  getCategoryMultiplier(category: string): number {
    return CATEGORY_MULTIPLIERS[category] ?? CATEGORY_MULTIPLIERS.default;
  }
}