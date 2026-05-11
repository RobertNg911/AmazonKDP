# Phase 7: Performance Analyst - Research

**Researched:** 2026-05-11
**Domain:** Amazon KDP sales analytics, performance dashboard, AI-driven optimization recommendations
**Confidence:** MEDIUM-HIGH

## Summary

The Performance Analyst agent analyzes sales data from KDP and provides actionable weekly optimization recommendations. Key finding: **Amazon SP-API does NOT provide KDP-specific data** — KDP sales/royalty data must be accessed via KDP Reports website scraping using Playwright, while advertising data comes from the separate Amazon Ads API. The agent will combine scraped KDP data, Ads API metrics, and AI analysis to generate optimization plans.

**Primary recommendation:** Use Playwright to scrape KDP Reports dashboard for sales/royalty data, use Amazon Ads API for advertising metrics, and leverage Groq AI for generating optimization recommendations.

## Critical Finding: KDP Data Access

> **CRITICAL:** As of October 2025, Amazon officially confirmed that SP-API does NOT return any data related to Kindle Direct Publishing (KDP). Source: [Amazon SP-API GitHub Discussion #4975](https://github.com/amzn/selling-partner-api-models/discussions/4975)

This means:
- KDP-specific reports (Orders, Royalties, KENP Read) are NOT accessible via SP-API
- Must use Playwright scraping to access KDP Reports at kdpreports.amazon.com
- Alternative: KDP Reports can be downloaded as CSV files and parsed

## User Constraints (from CONTEXT.md)

### Locked Decisions
- Tech Stack: Node.js + Groq AI
- One person operation — automation >95%
- Target: <$5K/month side income

### OpenCode's Discretion
- Implementation approach for data retrieval (API vs scraping)
- Dashboard visualization format
- Optimization recommendation logic

### Deferred Ideas (Out of Scope)
- Web UI dashboard — CLI/Agent only for phase 7
- Real-time bidding — weekly optimization sufficient for initial phase
- Mobile app

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PRF-01 | Amazon SP-API integration for sales data | **MEDIUM** — SP-API works for non-KDP sales, but KDP data requires Playwright scraping of KDP Reports |
| PRF-02 | KDP Reports data extraction | **HIGH** — KDP Reports accessible via Playwright scraping of kdpreports.amazon.com |
| PRF-03 | Weekly performance dashboard & optimization plan | **HIGH** — Can build with Node.js + charting libraries + Groq AI |
| PRF-04 | Agent 1-7 data correlation | **HIGH** — Requires ProductContext data from previous agents + sales data |

## Standard Stack

### Core Data Access

| Library/Service | Version | Purpose | Why Standard |
|----------------|---------|---------|--------------|
| Playwright | 1.52+ | KDP Reports scraping | Standard for KDP data extraction — KDP has no API |
| `@amazon-sp-api-release/amazon-sp-api-sdk-js` | 1.7.3+ | SP-API (non-KDP) | Official Amazon SDK for Selling Partner API |
| Amazon Ads API | v3 | Sponsored Products metrics | Separate API from SP-API for advertising data |

### Analytics & Visualization

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `chart.js` / `node-canvas` | 4.x | Chart generation | For dashboard PNG exports |
| `csv-parse` / `papaparse` | 5.x / 5.x | CSV parsing | Parse KDP Report downloads |
| `better-sqlite3` | 11.x | Local analytics DB | Store historical performance data |
| `groq-sdk` | 1.1.2+ | AI optimization generation | Generate weekly recommendations |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Playwright scraping | KDP Reports API (doesn't exist) | No alternative — scraping is the only option |
| SP-API SDK | Manual REST calls | SDK provides auth & rate limiting |
| Amazon Ads API | Amazon Ads console (manual) | API enables automation |
| `better-sqlite3` | JSON file storage | SQLite better for time-series queries |
| chart.js | Terminal ASCII charts | Visual dashboard preferred |

**Installation:**
```bash
# Data access
npm install playwright
npx playwright install chromium

# Amazon APIs (note: SP-API doesn't work for KDP)
npm install @amazon-sp-api-release/amazon-sp-api-sdk-js

# Analytics & storage
npm install better-sqlite3 csv-parse papaparse chart.js

# AI
npm install groq-sdk zod date-fns
```

## Architecture Patterns

### Recommended Project Structure
```
src/agents/performance-analyst/
├── index.ts                 # Agent entry point (extends BaseAgent)
├── data/
│   ├── kdp-scraper.ts      # Playwright KDP Reports scraping
│   ├── ads-api.ts          # Amazon Ads API integration
│   └── report-parser.ts    # KDP CSV report parsing
├── storage/
│   ├── analytics-db.ts     # SQLite for time-series data
│   └── metrics-collector.ts # Aggregate metrics per book
├── analysis/
│   ├── correlator.ts       # Cross-dimension correlation
│   └── optimizer.ts        # AI optimization prompt generation
└── outputs/
    ├── dashboard.ts        # Generate dashboard report
    └── recommendations.ts # Weekly optimization plan
```

### Pattern 1: KDP Reports Scraping with Playwright
**What:** Automated browser automation to extract sales data from KDP Reports dashboard
**When to use:** Need real-time KDP sales/royalty data (no API available)
**Implementation:**
```typescript
// Source: KDP Reports website structure + Playwright best practices
import { chromium } from 'playwright';

async function scrapeKDPDashboard(credentials: KdpCredentials) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  });
  
  const page = await context.newPage();
  
  // Login to KDP
  await page.goto('https://kdp.amazon.com/en_US/reports/summary');
  await page.fill('#ap_email', credentials.email);
  await page.fill('#ap_password', credentials.password);
  await page.click('#signInSubmit');
  
  // Wait for dashboard load
  await page.waitForSelector('.metric-value', { timeout: 30000 });
  
  // Extract metrics
  const metrics = await page.evaluate(() => {
    const values = document.querySelectorAll('.metric-value');
    return {
      estimatedRoyalty: values[0]?.textContent,
      orders: values[1]?.textContent
    };
  });
  
  await browser.close();
  return metrics;
}
```

**Key insight:** KDP has no API — Playwright scraping is the only way to get real-time KDP sales data. Must handle login, 2FA if enabled, and anti-bot detection.

### Pattern 2: Amazon Ads API for Sponsored Products
**What:** Use Amazon Ads API (separate from SP-API) to get advertising performance metrics
**When to use:** Need ACOS, ad spend, impressions, clicks data for optimization
**Implementation:**
```typescript
// Source: Amazon Ads API documentation
import { AdClient } from 'amazon-ads-api'; // or direct REST calls

async function getCampaignPerformance(profileId: string, dateRange: DateRange) {
  const adsClient = new AdClient({
    clientId: process.env.AMAZON_ADS_CLIENT_ID,
    clientSecret: process.env.AMAZON_ADS_CLIENT_SECRET,
    refreshToken: process.env.AMAZON_ADS_REFRESH_TOKEN,
    profileId
  });
  
  // Request campaign performance report
  const report = await adsClient.reports.createReport({
    recordType: 'campaigns',
    dateRange: {
      start: dateRange.startDate,
      end: dateRange.endDate
    },
    metrics: 'impressions,clicks,cost,sales,acos,roas'
  });
  
  return report;
}
```

**Key insight:** Amazon Ads API is separate from SP-API — requires different credentials and authentication flow. Use for ACOS, ROAS, ad spend analysis.

### Pattern 3: AI-Generated Optimization Plan
**What:** Use Groq AI to analyze performance data and generate actionable recommendations
**When to use:** Need automated optimization suggestions based on sales + ads data
**Implementation:**
```typescript
// Source: Based on Groq SDK patterns + optimization logic
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function generateOptimizationPlan(
  salesData: SalesMetrics[],
  adsData: AdsMetrics[],
  productContext: ProductContext
): Promise<OptimizationPlan> {
  const prompt = `
Analyze the following KDP book performance data and generate a weekly optimization plan.

SALES DATA:
${salesData.map(b => `- ${b.title}: ${b.units} units, $${b.royalty} royalty, BSR ${b.bsr}`).join('\n')}

AD DATA:
${adsData.map(c => `- ${c.campaign}: $${c.spend} spend, ${c.acos}% ACOS, ${c.sales} sales`).join('\n')}

CONTEXT (from earlier agents):
- Active niches: ${productContext.niches.map(n => n.name).join(', '')}
- Published books: ${productContext.books.length}
- Ad campaigns: ${productContext.campaigns.length}

Generate a JSON response with:
1. "wins": Top performing books to promote
2. "underperformers": Books with ACoS > 50% or declining sales
3. "keywordOpportunities": Keywords to add to campaigns
4. "budgetRecommendations": Reallocate ad spend suggestions
5. "nextWeekPriorities": 3-5 actionable items

Format: JSON
`;
  
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.3
  });
  
  return JSON.parse(completion.choices[0].message.content);
}
```

### Anti-Patterns to Avoid

- **Using SP-API for KDP data:** SP-API explicitly does not support KDP — will return no data
- **Real-time data scraping:** KDP updates are delayed (24-48 hours) — weekly analysis is appropriate
- **Ignoring KENP for KU books:** Kindle Unlimited royalties depend on pages read, not just sales
- **No historical tracking:** Must store time-series data to detect trends

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| KDP data access | Hope for future API | Playwright scraping | KDP has no API, scraping is only option |
| Ads reporting | Manual console export | Amazon Ads API | API enables automation |
| AI optimization prompts | Rule-based heuristics | Groq LLM analysis | Better recommendations with context |
| Time-series storage | JSON files | better-sqlite3 | Efficient queries for trends |
| BSR tracking | Build from scratch | Apify Amazon BSR Scraper | Pre-built, reliable, cheaper than alternatives |

**Key insight:** KDP data access is the biggest challenge — no official API exists. Building a robust Playwright scraper is essential.

## Common Pitfalls

### Pitfall 1: SP-API Returns No KDP Data
**What goes wrong:** Developer assumes SP-API works for KDP, spends days integrating, gets no data
**Why it happens:** KDP is separate from regular marketplace selling — SP-API documentation doesn't explicitly state this
**How to avoid:** Verify KDP-specific data via official channels (confirmed Oct 2025: no SP-API support)
**Warning signs:** Empty responses, no errors, data missing for KDP ASINs

### Pitfall 2: KDP Reports Anti-Bot Detection
**What goes wrong:** Playwright scraper gets blocked, 403 errors, CAPTCHA challenges
**Why it happens:** Amazon detects automated access patterns
**How to avoid:** Use human-like delays (2-5 seconds), rotate user agents, avoid high-frequency scraping
**Warning signs:** Login failures, redirect to CAPTCHA page, "unusual activity" warnings

### Pitfall 3: Mixed Up Amazon APIs
**What goes wrong:** Confuse SP-API with Amazon Ads API — wrong credentials, no data
**Why it happens:** Multiple Amazon APIs for different purposes (SP-API = selling, Ads API = advertising)
**How to avoid:** Understand the separation — SP-API for orders/listings, Amazon Ads for sponsored products
**Warning signs:** Auth errors, "invalid scope" messages, wrong endpoint responses

### Pitfall 4: Data Update Delays
**What goes wrong:** Making decisions on stale data, expecting real-time updates
**Why it happens:** KDP reports update with 24-48 hour delay; Ads reports have processing time
**How to avoid:** Check report "as of" dates, build in data freshness validation
**Warning signs:** Discrepancy between dashboard and API data

## Code Examples

### Example 1: Complete KDP Sales Data Pipeline
```typescript
// Source: KDP Reports + Playwright patterns
import { chromium } from 'playwright';
import { parse } from 'csv-parse/sync';
import Database from 'better-sqlite3';

interface KdpSale {
  asin: string;
  title: string;
  units: number;
  royalty: number;
  date: string;
}

async function collectWeeklyKdpData(credentials: KdpCredentials): Promise<KdpSale[]> {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Login
  await page.goto('https://kdpreports.amazon.com');
  await page.fill('#username', credentials.email);
  await page.fill('#password', credentials.password);
  await page.click('button[type="submit"]');
  
  // Navigate to Orders report
  await page.click('text=Orders');
  await page.click('text=Download report');
  
  // Wait for download and parse
  const download = await page.waitForEvent('download', { timeout: 60000 });
  const content = await download.path();
  const csv = require('fs').readFileSync(content!, 'utf-8');
  const records = parse(csv, { columns: true, skip_empty_lines: true });
  
  await browser.close();
  
  return records.map((r: any) => ({
    asin: r.ASIN,
    title: r.Title,
    units: parseInt(r['Units Ordered'] || '0'),
    royalty: parseFloat(r.Royalty || '0'),
    date: r['Date']
  }));
}

// Store in SQLite for trend analysis
const db = new Database('analytics.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY,
    asin TEXT,
    title TEXT,
    units INTEGER,
    royalty REAL,
    date TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const stmt = db.prepare('INSERT INTO sales (asin, title, units, royalty, date) VALUES (?, ?, ?, ?, ?)');
for (const sale of weeklyData) {
  stmt.run(sale.asin, sale.title, sale.units, sale.royalty, sale.date);
}
```

### Example 2: Cross-Dimension Performance Correlation
```typescript
// Source: Analytics correlation patterns
interface PerformanceRecord {
  bookId: string;
  niche: string;
  coverStyle: string;
  adSpend: number;
  sales: number;
  royalty: number;
  acos: number;
}

function correlatePerformance(salesData: KdpSale[], adsData: AdsMetrics[]): PerformanceRecord[] {
  const records: PerformanceRecord[] = [];
  
  for (const sale of salesData) {
    const adData = adsData.find(a => a.asin === sale.asin);
    const book = getBookFromContext(sale.asin); // from ProductContext
    
    records.push({
      bookId: sale.asin,
      niche: book?.niche || 'unknown',
      coverStyle: book?.coverStyle || 'unknown',
      adSpend: adData?.spend || 0,
      sales: sale.units,
      royalty: sale.royalty,
      acos: adData ? (adData.spend / adData.sales) * 100 : 0
    });
  }
  
  return records;
}

// Analyze which dimensions perform best
function analyzeDimensions(records: PerformanceRecord[]) {
  const byNiche = groupBy(records, 'niche');
  const byCoverStyle = groupBy(records, 'coverStyle');
  
  console.log('Performance by Niche:');
  for (const [niche, books] of Object.entries(byNiche)) {
    const avgRoyalty = books.reduce((sum, b) => sum + b.royalty, 0) / books.length;
    console.log(`  ${niche}: $${avgRoyalty.toFixed(2)} avg royalty`);
  }
  
  console.log('Performance by Cover Style:');
  for (const [style, books] of Object.entries(byCoverStyle)) {
    const avgRoyalty = books.reduce((sum, b) => sum + b.royalty, 0) / books.length;
    console.log(`  ${style}: $${avgRoyalty.toFixed(2)} avg royalty`);
  }
}
```

### Example 3: Weekly Dashboard Generation
```typescript
// Source: Dashboard generation patterns
import { createCanvas } from 'canvas';
import { ChartJSNodeCanvas } from 'chartjs-node-canvas';

interface DashboardData {
  title: string;
  totalSales: number;
  totalRoyalty: number;
  topBooks: { title: string; units: number }[];
  adSpend: number;
  adSales: number;
  avgAcos: number;
  trends: { date: string; sales: number }[];
}

async function generateDashboard(data: DashboardData): Promise<Buffer> {
  const width = 1200;
  const height = 800;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  
  // Background
  ctx.fillStyle = '#f5f5f5';
  ctx.fillRect(0, 0, width, height);
  
  // Header
  ctx.fillStyle = '#1a1a2e';
  ctx.font = 'bold 32px Arial';
  ctx.fillText(data.title, 40, 50);
  
  // Summary cards
  const cards = [
    { label: 'Total Sales', value: `${data.totalSales} units`, x: 40, y: 100 },
    { label: 'Total Royalty', value: `$${data.totalRoyalty.toFixed(2)}`, x: 320, y: 100 },
    { label: 'Ad Spend', value: `$${data.adSpend.toFixed(2)}`, x: 600, y: 100 },
    { label: 'Avg ACoS', value: `${data.avgAcos.toFixed(1)}%`, x: 880, y: 100 }
  ];
  
  for (const card of cards) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(card.x, card.y, 260, 100);
    ctx.fillStyle = '#666666';
    ctx.font = '16px Arial';
    ctx.fillText(card.label, card.x + 20, card.y + 30);
    ctx.fillStyle = '#1a1a2e';
    ctx.font = 'bold 28px Arial';
    ctx.fillText(card.value, card.x + 20, card.y + 70);
  }
  
  return canvas.toBuffer('image/png');
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual KDP Reports checking | Playwright automation | 2024+ | Enables scheduled weekly analysis |
| Amazon PA-API for BSR | Scraping / Apify actors | PA-API sunset Apr 2026 | Must use alternative |
| Rule-based optimization | AI/LLM analysis | 2023+ | More nuanced recommendations |
| No cross-dimension correlation | ProductContext + sales correlation | Now | Identify which niches/styles work |

**Deprecated/outdated:**
- **PA-API (Product Advertising API):** Sunset as of April 30, 2026 — use Apify scrapers instead
- **Manual KDP dashboard checks:** Not scalable for 20-100 books/month

## Open Questions

1. **KDP scraping reliability**
   - What we know: Playwright can extract KDP data
   - What's unclear: How often does Amazon block automated access? What's the rate limit tolerance?
   - Recommendation: Start with conservative scraping (once/week), monitor for blocks, add proxy rotation if needed

2. **BSR tracking approach**
   - What we know: BSR available via product page scraping
   - What's unclear: How frequently to track? What's the data freshness?
   - Recommendation: Use Apify Amazon BSR Scraper for 100-200 ASINs at scale, or build custom scraper for own books only

3. **Ads API access requirements**
   - What we know: Amazon Ads API requires separate registration from SP-API
   - What's unclear: What are the approval requirements? Is there a waiting period?
   - Recommendation: Apply early in Phase 7, as approval can take weeks

## Validation Architecture

> Skip this section if `workflow.nyquist_validation` is set to false in `.planning/config.json`. If the key is absent, treat as enabled.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.x |
| Config file | vitest.config.ts |
| Quick run command | `npx vitest run --reporter=verbose src/agents/performance-analyst --testNamePattern="unit"` |
| Full suite command | `npx vitest run src/agents/performance-analyst` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PRF-01 | SP-API integration for sales | Integration | Requires SP-API credentials - manual verification | N/A |
| PRF-02 | KDP Reports extraction | Unit | `npx vitest run src/agents/performance-analyst/test/kdp-scraper.test.ts` | Wave 0: create |
| PRF-03 | Weekly dashboard generation | Unit | `npx vitest run src/agents/performance-analyst/test/dashboard.test.ts` | Wave 0: create |
| PRF-04 | Data correlation with ProductContext | Integration | `npx vitest run src/agents/performance-analyst/test/correlation.test.ts` | Wave 0: create |

### Sampling Rate
- **Per task commit:** Unit tests for new data processing logic
- **Per wave merge:** Integration tests for data pipeline
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `src/agents/performance-analyst/test/kdp-scraper.test.ts` — covers PRF-02
- [ ] `src/agents/performance-analyst/test/dashboard.test.ts` — covers PRF-03
- [ ] `src/agents/performance-analyst/test/correlation.test.ts` — covers PRF-04
- [ ] `src/agents/performance-analyst/test/fixtures/mock-kdp-data.csv` — test data for KDP parsing
- [ ] `src/agents/performance-analyst/test/fixtures/mock-ads-data.json` — test data for Ads API

## Sources

### Primary (HIGH confidence)
- [Amazon SP-API GitHub Discussion #4975](https://github.com/amzn/selling-partner-api-models/discussions/4975) — Official confirmation SP-API does NOT return KDP data (Oct 2025)
- [KDP Reports Help](https://kdp.amazon.com/en_US/help/topic/GVTTXHKHVPAPBEDQ) — Official KDP Reports documentation
- [Amazon Selling Partner API - Reports API](https://developer-docs.amazon.com/sp-api/docs/reports-api) — For non-KDP sales reporting

### Secondary (MEDIUM confidence)
- [KDP Scout GitHub](https://github.com/rxpelle/kdp-scout) — Python tool with BSR tracking, competitor analysis patterns
- [Apify Amazon BSR Scraper](https://apify.com/marketplace-scrapers/amazon-bsr-scraper) — Pre-built BSR extraction actor
- [Amazon Ads API Documentation](https://advertising.amazon.com/API/docs/en-us/guides/sponsored-products/overview) — Sponsored Products API reference

### Tertiary (LOW confidence)
- [KDP Reports Scraping with Python](https://truewalk.net/?p=1174) — Japanese blog post describing KDP scraping approach (need to verify current KDP UI)
- [Amazon Invoice Downloader](https://github.com/dcwangmit01/amazon-invoice-downloader) — Example of Amazon login + scraping pattern with Playwright

## Metadata

**Confidence breakdown:**
- Standard Stack: MEDIUM — KDP data access is non-standard (no official API), requires custom scraping solution
- Architecture: HIGH — Clear patterns for Playwright scraping, Ads API integration, AI analysis
- Pitfalls: HIGH — Critical finding about SP-API/KDP separation is verified, other pitfalls well-documented

**Research date:** 2026-05-11
**Valid until:** 2026-12-11 (6 months) — Amazon APIs change frequently, monitor for KDP API developments

---

## RESEARCH COMPLETE

**Phase:** 07 - Performance Analyst
**Confidence:** MEDIUM-HIGH

### Key Findings

1. **CRITICAL:** Amazon SP-API does NOT provide KDP data — must use Playwright scraping of kdpreports.amazon.com
2. Amazon Ads API (separate from SP-API) required for ACOS, ad spend, campaign metrics
3. BSR tracking requires product page scraping or Apify actors (PA-API deprecated April 2026)
4. Groq AI (Llama 3.3 70B) recommended for optimization plan generation with structured prompts
5. SQLite recommended for time-series analytics storage to detect trends

### File Created
`D:\Code\AmazonKDP\.planning\phases\07-performance-analyst\07-performance-analyst-RESEARCH.md`

### Confidence Assessment
| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | MEDIUM | KDP data access requires custom solution (no official API) |
| Architecture | HIGH | Clear patterns for scraping, API integration, AI analysis |
| Pitfalls | HIGH | Critical SP-API finding verified; common pitfalls well-documented |

### Open Questions
1. KDP scraping reliability — need to test rate limits and anti-bot detection
2. BSR tracking frequency — determine appropriate snapshot cadence
3. Amazon Ads API approval timeline — apply early as approval can take weeks

### Ready for Planning
Research complete. Planner can now create PLAN.md files based on these findings.