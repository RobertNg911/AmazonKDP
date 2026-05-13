/**
 * Royalty Estimator Service
 * Calculates KDP royalties and print costs for paperback books
 */

export type InkType = 'bw' | 'color';

export interface PrintCostBreakdown {
  baseCost: number;
  perPageCost: number;
  totalCost: number;
  pageCount: number;
  inkType: InkType;
}

export interface ProfitMargin {
  listPrice: number;
  printCost: number;
  grossRoyalty: number;
  netRoyalty: number;
  marginPercent: number;
  isProfitable: boolean;
}

export interface PriceRange {
  min: number;
  max: number;
  recommended: number;
  targetMargin: number;
  profitMargin: number;
}

// KDP Print cost constants
const PRINT_COSTS = {
  bw: {
    base: 0.85,
    perPage: 0.02,
    // Minimum print cost
    minimum: 2.50,
  },
  color: {
    base: 2.50,
    perPage: 0.07,
    minimum: 4.00,
  },
};

// Royalty rate for paperback (60% for most price points)
const ROYALTY_RATE = 0.60;

// Minimum prices for 60% royalty tier
const MIN_PRICE_FOR_ROYALTY = {
  bw: {
    108: 9.99,
    722: 14.99,
  },
  color: {
    108: 12.99,
    722: 18.99,
  },
};

export class RoyaltyEstimator {
  /**
   * Calculate net royalty for a paperback
   * Formula: (list_price × 0.60) - print_cost
   */
  calculateNetRoyalty(listPrice: number, pageCount: number, inkType: InkType): number {
    if (pageCount < 1) {
      throw new Error('Page count must be at least 1');
    }
    
    if (listPrice <= 0) {
      throw new Error('List price must be greater than 0');
    }

    const printCost = this.estimatePrintCost(pageCount, inkType).totalCost;
    const grossRoyalty = listPrice * ROYALTY_RATE;
    const netRoyalty = grossRoyalty - printCost;

    // Return 0 if negative (unprofitable), but add warning
    return Math.max(0, Math.round(netRoyalty * 100) / 100);
  }

  /**
   * Estimate print cost breakdown
   */
  estimatePrintCost(pageCount: number, inkType: InkType): PrintCostBreakdown {
    if (pageCount < 1) {
      throw new Error('Page count must be at least 1');
    }

    const costs = PRINT_COSTS[inkType];
    const baseCost = costs.base;
    const perPageCost = costs.perPage * pageCount;
    const totalCost = Math.max(costs.minimum, baseCost + perPageCost);

    return {
      baseCost,
      perPageCost,
      totalCost: Math.round(totalCost * 100) / 100,
      pageCount,
      inkType,
    };
  }

  /**
   * Calculate profit margin for a given price
   */
  calculateProfitMargin(listPrice: number, pageCount: number, inkType: InkType): ProfitMargin {
    const printCost = this.estimatePrintCost(pageCount, inkType).totalCost;
    const grossRoyalty = listPrice * ROYALTY_RATE;
    const netRoyalty = grossRoyalty - printCost;
    const marginPercent = listPrice > 0 ? (netRoyalty / listPrice) * 100 : 0;

    return {
      listPrice,
      printCost: Math.round(printCost * 100) / 100,
      grossRoyalty: Math.round(grossRoyalty * 100) / 100,
      netRoyalty: Math.round(netRoyalty * 100) / 100,
      marginPercent: Math.round(marginPercent * 10) / 10,
      isProfitable: netRoyalty > 0,
    };
  }

  /**
   * Recommend price range for target profit margin
   * 
   * @param pageCount Number of pages in the book
   * @param inkType Black & white or color
   * @param targetMargin Target profit margin percentage (e.g., 25 for 25%)
   */
  recommendPriceRange(pageCount: number, inkType: InkType, targetMargin: number = 25): PriceRange {
    const costs = PRINT_COSTS[inkType];
    const minPrintCost = costs.minimum;
    
    // Calculate minimum price for profitability
    // net_royalty = (price * 0.60) - print_cost
    // target_margin = net_royalty / price
    // price = print_cost / (0.60 - target_margin)
    const minProfitablePrice = minPrintCost / (ROYALTY_RATE - (targetMargin / 100));
    
    // Calculate maximum price (market-based, keeping reasonable)
    // Higher prices reduce conversion but increase per-unit margin
    const maxPrice = minProfitablePrice * 2.5;
    
    // Recommended price (aim for 30-40% margin)
    const recommendedMargin = targetMargin + 10;
    const recommendedPrice = minPrintCost / (ROYALTY_RATE - (recommendedMargin / 100));

    return {
      min: Math.round(minProfitablePrice * 100) / 100,
      max: Math.round(maxPrice * 100) / 100,
      recommended: Math.round(recommendedPrice * 100) / 100,
      targetMargin,
      profitMargin: recommendedMargin,
    };
  }

  /**
   * Validate if price is within profitable range
   */
  isPriceProfitable(listPrice: number, pageCount: number, inkType: InkType): boolean {
    const netRoyalty = this.calculateNetRoyalty(listPrice, pageCount, inkType);
    return netRoyalty > 0;
  }

  /**
   * Get minimum profitable price for given page count and ink type
   */
  getMinimumProfitablePrice(pageCount: number, inkType: InkType): number {
    const printCost = this.estimatePrintCost(pageCount, inkType).totalCost;
    // Minimum price where net royalty > 0
    // 0 = (price * 0.60) - print_cost
    // price = print_cost / 0.60
    return Math.round((printCost / ROYALTY_RATE) * 100) / 100;
  }

  /**
   * Calculate royalties for multiple price points
   */
  calculateMultiplePricePoints(pageCount: number, inkType: InkType, prices: number[]): ProfitMargin[] {
    return prices.map(price => this.calculateProfitMargin(price, pageCount, inkType));
  }
}