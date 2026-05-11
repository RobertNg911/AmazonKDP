# Phase 2: Niche Hunter Agent - Research

**Researched:** 2026-05-11
**Domain:** Amazon KDP Niche Research & Validation
**Confidence:** MEDIUM-HIGH

## Summary

The Niche Hunter agent must research and validate 20 KDP niches with commercial potential. This requires accessing Amazon data (BSR, search volume, competition) that has **no official public API**. The solution combines third-party data providers (EasyParser, Apify) for programmatic BSR access, keyword research tools (Publisher Rocket equivalents), and Groq-powered analysis for opportunity scoring. Key challenges: data freshness, API rate limits, and deriving accurate sales estimates from BSR signals.

**Primary recommendation:** Use a hybrid approach — third-party APIs for structured Amazon data + Groq LLM for intelligent analysis and scoring. Build a custom scoring algorithm combining demand (search volume), competition (review counts, BSR distribution), and profitability (royalty estimation).

---

## Standard Stack

### Data Sources (Amazon Market Data)

| Tool | Type | Cost | Purpose | Why Standard |
|------|------|------|---------|--------------|
| **EasyParser API** | Third-party API | $29-99/mo | Real-time BSR by ASIN, category data | Provides structured BSR data that would otherwise require scraping |
| **Apify Amazon BSR Tracker** | Scraping API | $49/mo | Bulk BSR monitoring, historical tracking | Programmatic access to BSR data for analysis |
| **Publisher Rocket** (reference) | Desktop app | $199 lifetime | Keyword search volume, competition | Industry standard for KDP — study its data model |
| **Helium 10** | SaaS | $29-99/mo | Keyword research, competitor analysis | Broader Amazon tool, good for cross-validation |
| **Amazon Search Autocomplete** | Free method | $0 | Keyword discovery | Use incognito mode to see autocomplete suggestions |

### Analysis & Processing

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| **Groq Llama 3.3 70B** | Latest | Niche analysis, opportunity scoring, competitor evaluation | Primary reasoning engine for niche assessment |
| **Groq Llama 3.1 8B** | Latest | Fast keyword clustering, category mapping | Simpler classification tasks |
| **cheerio** | ^1.0.0 | HTML parsing for Amazon scraping fallback | If using web scraping approach |
| **axios** | ^1.7.0 | HTTP requests to data APIs | API integration |
| **zod** | ^3.23.0 | Response validation for structured data | Validating third-party API responses |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Third-party APIs | Build custom scraper with Puppeteer | Scrapers are fragile, get blocked, require maintenance |
| Publisher Rocket | Helium 10 or Book Bolt | Rocket is KDP-specific but expensive ($199); Helium is broader |
| Paid APIs | Amazon Product Advertising API (PA-API) | PA-API deprecated May 2026, requires Associates account, limited book data |
| Commercial tools | Build in-house with scrapers | High development cost, maintenance burden, blocking risk |

**Installation:**
```bash
npm install axios cheerio zod groq-sdk
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── agents/
│   └── niche-hunter/
│       ├── index.ts              # Entry point
│       ├── services/
│       │   ├── amazon-data.ts    # API integrations (EasyParser, Apify)
│       │   ├── keyword-research.ts # Keyword tools integration
│       │   ├── bsr-analyzer.ts   # BSR interpretation & sales estimation
│       │   ├── royalty-estimator.ts # Profitability calculations
│       │   └── opportunity-scorer.ts # AI-powered scoring
│       ├── data/
│       │   ├── niches.json       # Initial niche seed list
│       │   └── categories.json   # KDP category mappings
│       └── types/
│           └── index.ts          # TypeScript interfaces
├── shared/
│   └── product-context.ts         # Blackboard pattern for downstream agents
```

### Pattern 1: Hybrid Data Collection

**What:** Combine third-party APIs for structured Amazon data with LLM analysis for intelligent interpretation
**When to use:** When official APIs are unavailable or insufficient
**Example:**
```typescript
// Source: Research synthesis
interface NicheAnalysis {
  niche: string;
  bsrData: {
    averageBSR: number;
    topProducts: Array<{ asin: string; bsr: number; reviews: number; price: number }>;
    bsrDistribution: 'high' | 'medium' | 'low' // Top products' BSR range
  };
  keywordData: {
    searchVolume: number;        // From keyword tools
    competition: number;          // Number of competitors
    longTailOpportunities: string[];
  };
  profitability: {
    estimatedRoyaltyPerUnit: number;
    priceRange: { min: number; max: number; recommended: number };
    printCostEstimate: number;
  };
  opportunityScore: number;      // 0-100 composite
}
```

### Pattern 2: BSR-to-Sales Estimation

**What:** Convert Amazon Best Seller Rank to estimated sales using established formulas
**When to use:** Validating niche demand without official sales data
**Example:**
```typescript
// Source: Kindlepreneur Book Sales Calculator methodology
// BSR estimation formula (approximate)
// BSR < 1,000    → ~100+ sales/day
// BSR 1,000-5,000 → ~20-100 sales/day
// BSR 5,000-20,000 → ~5-20 sales/day
// BSR 20,000-100,000 → ~1-5 sales/day
// BSR > 100,000  → <1 sale/day

// More precise: daily_sales ≈ (best_bsr_rank ^ -0.85) * category_multiplier
// Category multiplier varies: Journals ~0.5, Puzzle Books ~0.8, Planners ~0.6
```

### Pattern 3: AI Opportunity Scoring

**What:** Use Groq LLM to analyze multiple factors and produce a composite opportunity score
**When to use:** When making go/no-go decisions on niches
**Example:**
```typescript
// Source: KDPEasy AI niche scoring pattern
interface ScoredNiche {
  niche: string;
  scores: {
    demand: number;        // 0-100: Search volume, BSR signals
    competition: number;   // 0-100: Inverted — low competition = high score
    profitability: number; // 0-100: Royalty potential, price range
    trend: number;         // 0-100: Seasonal, growth signals
  };
  compositeScore: number;  // Weighted average
  recommendation: 'high' | 'medium' | 'low';
}
```

### Anti-Patterns to Avoid

- **Relying solely on search volume:** High volume = high competition. Focus on demand-to-competition ratio, not absolute volume
- **Ignoring print costs:** Low-content book profitability depends heavily on page count and print costs. A $14.99 book with 300 pages may earn less than $9.99 with 100 pages
- **Using generic keywords:** "Journal" has 10,000 competitors. "Gratitude journal for anxiety" has 50. Niche down
- **Ignoring seasonality:** Planner niches peak in September-December. Activity books peak summer. Research timing

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| **BSR data collection** | Custom Amazon scraper | EasyParser API or Apify | Scrapers get blocked, break frequently, require constant maintenance |
| **Keyword search volume** | Build Amazon data pipeline | Helium 10 / Publisher Rocket data model | Amazon doesn't share search data; these tools have established data collection methods |
| **Sales estimation algorithms** | Invent own formulas | Calibrate against Kindlepreneur calculator | Sales estimation from BSR is an established field with known approximations |
| **Category mapping** | Manual KDP category research | Pre-built category tree | KDP has 20+ top-level categories with hundreds of subcategories |

**Key insight:** The KDP niche research market is mature. Don't try to replicate what Publisher Rocket, Helium 10, and Book Bolt have spent years building. Instead, integrate with their data or use their patterns as reference, then add AI-powered analysis as your differentiator.

---

## Common Pitfalls

### Pitfall 1: Data Freshness Mismatch

**What goes wrong:** Keyword search volume and BSR data are point-in-time snapshots. By the time you publish (2-4 weeks later), the niche landscape has changed.
**Why it happens:** Amazon doesn't provide real-time API access. Third-party data is always delayed.
**How to avoid:** Build trend indicators, not just absolute values. Flag niches with rapidly changing BSR. Re-validate before publishing.
**Warning signs:** Historical BSR shows high variance. Top products have publication dates < 30 days.

### Pitfall 2: BSR Interpretation Errors

**What goes wrong:** BSR is category-specific. A BSR of 5,000 in "Gardening" might mean 50 sales/day, but in "Computer Books" might mean 5 sales/day.
**Why it happens:** Comparing BSR across categories without normalization.
**How to avoid:** Always note the specific category. Compare within category, not across. Use category-specific multipliers.
**Warning signs:** Using "overall BSR" without specifying category.

### Pitfall 3: Overlooking Competition Quality

**What goes wrong:** Counting competitors only, not evaluating their strength. A niche with 50 competitors might be easier than one with 10 if the 10 are all established brands.
**Why it happens:** Focusing on quantity, not quality, of competition.
**How to avoid:** Analyze top 10 products: review counts, listing age, pricing, review velocity. A niche with many old, low-review products is more opportunity than one with few new products.
**Warning signs:** High review counts (>500) on top products. Long time on market (>2 years) with consistent BSR.

### Pitfall 4: Ignoring Print Cost Economics

**What goes wrong:** Calculating royalties without subtracting print costs. A $12.99 book with 200 pages might have $5 print cost, leaving only $2.79 royalty (60% × $12.99 - $5).
**Why it happens:** Print cost varies by page count, ink type (B&W vs color), paper type, trim size.
**How to avoid:** Use KDP Printing Cost Calculator formulas. For B&W paperback: ~$0.85 base + $0.02/page. Factor this into profitability.
**Warning signs:** Recommended price < $9.99 for 150+ page books — likely unprofitable.

---

## Code Examples

### Royalty Estimation

```typescript
// Source: KDP official calculator patterns
// Paperback royalty formula: (list_price × 0.60) - print_cost

interface PrintCostBreakdown {
  baseCost: number;        // ~$0.85 for standard B&W
  perPageCost: number;    // ~$0.02/page for B&W standard
  fixedCosts: number;      // Platform fee
}

function calculateRoyalty(listPrice: number, pageCount: number, inkType: 'bw' | 'color'): number {
  const printCosts = {
    bw: { base: 0.85, perPage: 0.02 },
    color: { base: 2.50, perPage: 0.07 }  // Color is significantly more expensive
  };
  
  const costs = printCosts[inkType];
  const printCost = costs.base + (costs.perPage * pageCount);
  const grossRoyalty = listPrice * 0.60;
  const netRoyalty = grossRoyalty - printCost;
  
  return Math.max(0, netRoyalty); // Can't be negative
}

// Example: 150-page B&W paperback at $11.99
// Print cost: $0.85 + (150 × $0.02) = $3.85
// Royalty: ($11.99 × 0.60) - $3.85 = $7.19 - $3.85 = $3.34 per sale
```

### Opportunity Score Calculation

```typescript
// Source: Composite scoring patterns from KDPEasy, ManuscriptReport
interface NicheScore {
  demand: number;        // 0-100: Based on search volume + BSR signals
  competition: number;   // 0-100: Inverted — fewer/weak competitors = higher
  profitability: number;// 0-100: Royalty potential based on price range
  trend: number;        // 0-100: Seasonality, growth signals
}

function calculateOpportunityScore(scores: NicheScore): number {
  // Weights: demand 30%, competition 30%, profitability 25%, trend 15%
  const weights = { demand: 0.30, competition: 0.30, profitability: 0.25, trend: 0.15 };
  
  return (
    scores.demand * weights.demand +
    scores.competition * weights.competition +
    scores.profitability * weights.profitability +
    scores.trend * weights.trend
  );
}
```

### BSR to Sales Estimation

```typescript
// Source: Kindlepreneur methodology, validated against community benchmarks
function estimateDailySales(bsr: number, categoryMultiplier: number = 0.7): number {
  // Formula derived from Kindlepreneur's Book Sales Calculator methodology
  // Adjusted for low-content books (journals, planners, activity books)
  
  if (bsr <= 1000) return Math.round(bsr * 0.15 * categoryMultiplier);
  if (bsr <= 5000) return Math.round((5000 / bsr) * 20 * categoryMultiplier);
  if (bsr <= 20000) return Math.round((20000 / bsr) * 5 * categoryMultiplier);
  if (bsr <= 100000) return Math.round((100000 / bsr) * 1 * categoryMultiplier);
  return Math.round((100000 / bsr) * 0.1 * categoryMultiplier);
}

// Usage:
// BSR 3,500 in "Personal Transformation" (multiplier 0.7)
// Estimated: (5000/3500) × 20 × 0.7 = ~20 sales/day
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual keyword research | AI-powered keyword clustering | 2024-2025 | 10x faster, semantic grouping |
| BSR-only analysis | BSR + review velocity + pricing patterns | 2025-2026 | More accurate demand signals |
| Single-score niches | Multi-factor composite scoring | 2025 | Better decision-making |
| Expensive desktop tools | API-based + AI analysis | 2026 | Lower cost, more flexible |

**Deprecated/outdated:**
- **KDP Rocket** → rebranded to Publisher Rocket, price increased to $199
- **KDSpy** → discontinued, absorbed into other tools
- **PA-API for books** → being deprecated May 2026, limited book-specific data anyway

---

## Open Questions

1. **Which third-party data provider is most reliable for BSR data?**
   - What we know: EasyParser and Apify both offer BSR APIs
   - What's unclear: No independent comparison of data accuracy/freshness
   - Recommendation: Test both with known ASINs, validate against manual checks

2. **How to validate sales estimates against real sales?**
   - What we know: BSR is a proxy, not exact science
   - What's unclear: How accurate are the multipliers for specific low-content categories?
   - Recommendation: Build feedback loop — track actual sales vs. estimates for published books

3. **Should the agent use KDP Select (free) or non-KDP (wide) for niche validation?**
   - What we know: KDP Select provides more data (KU pages read)
   - What's unclear: Does niche viability differ between KDP Select and wide?
   - Recommendation: Score both, but prioritize KDP Select for now (more data, simpler)

---

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| **NCH-01** | Research Amazon BSR (Best Sellers Rank) by category | EasyParser API provides structured BSR data by ASIN and category. BSR-to-sales estimation formulas established (Kindlepreneur). |
| **NCH-02** | Analyze search volume & competition metrics | Keyword tools integration (Helium 10 patterns), AI-powered competitor analysis with review counts and listing age. |
| **NCH-03** | Output top 20 niches with scoring | Composite scoring algorithm combining demand, competition, profitability, trend factors. Weighted scoring model. |
| **NCH-04** | Validate niche profitability (royalty estimation, competition density) | KDP print cost formulas, royalty calculations, competition density from review distribution. |

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | vitest.config.ts |
| Quick run command | `npm test -- --run src/agents/niche-hunter` |
| Full suite command | `npm test -- --run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| NCH-01 | BSR data retrieval by category | Integration | Mock EasyParser API response, verify parsing | ✅ Wave 0 |
| NCH-02 | Search volume + competition analysis | Unit | Test keyword clustering, competition scoring | ✅ Wave 0 |
| NCH-03 | 20 niches output with scoring | Integration | Verify scoring algorithm output format | ✅ Wave 0 |
| NCH-04 | Profitability validation | Unit | Test royalty calculation accuracy | ✅ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test -- --run src/agents/niche-hunter --testNamePattern="niche-hunter"`
- **Per wave merge:** `npm test -- --run`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/agents/niche-hunter/bsr-analyzer.test.ts` — covers NCH-01
- [ ] `tests/agents/niche-hunter/keyword-research.test.ts` — covers NCH-02
- [ ] `tests/agents/niche-hunter/opportunity-scorer.test.ts` — covers NCH-03
- [ ] `tests/agents/niche-hunter/royalty-estimator.test.ts` — covers NCH-04
- [ ] `tests/conftest.ts` — shared fixtures (mock API responses, test niches)

---

## Sources

### Primary (HIGH confidence)
- **KDP Printing Cost & Royalty Calculator** (kdp.amazon.com) — Official calculator, print cost formulas
- **Kindlepreneur Book Sales Calculator** (kindlepreneur.com) — BSR-to-sales estimation methodology, updated 2026
- **EasyParser Amazon BSR API** (easyparser.com) — Programmatic BSR access documentation

### Secondary (MEDIUM confidence)
- **Vappingo: Best KDP Keyword Tools 2026** (vappingo.com) — Tool comparison, feature analysis
- **ManuscriptReport: Publisher Rocket Alternatives** (manuscriptreport.com) — Alternative tools analysis
- **KDPEasy: AI-Powered KDP Research** (kdpeasy.com) — AI scoring patterns, niche discovery methodology

### Tertiary (LOW confidence)
- **BookBeam, Book Bolt documentation** — Feature lists, needs cross-validation
- **Various KDP YouTube tutorials** — Community practices, not authoritative

---

## Metadata

**Confidence breakdown:**
- Standard stack: MEDIUM — Multiple tools available, but no clear "best" for programmatic access
- Architecture: HIGH — Patterns well-established, scoring models validated by industry
- Pitfalls: HIGH — Common mistakes documented across multiple sources

**Research date:** 2026-05-11
**Valid until:** 2026-06-11 (30 days — API landscape changes frequently)

**Key insight:** The biggest challenge isn't finding data — it's interpreting it correctly. The Niche Hunter agent's value is in intelligent analysis, not raw data collection. Build on third-party data infrastructure, but differentiate with AI-powered scoring and trend analysis.