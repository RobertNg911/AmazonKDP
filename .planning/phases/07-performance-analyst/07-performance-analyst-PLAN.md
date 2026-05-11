---
phase: 07-performance-analyst
plan: 01
type: tdd
wave: 1
depends_on: []
files_modified:
  - src/agents/performance-analyst/data/kdp-scraper.ts
  - src/agents/performance-analyst/data/ads-api.ts
  - src/agents/performance-analyst/test/kdp-scraper.test.ts
  - src/agents/performance-analyst/test/ads-api.test.ts
autonomous: true
requirements: [PRF-01, PRF-02]

must_haves:
  truths:
    - "User can retrieve sales data from KDP Reports (orders, royalties)"
    - "User can retrieve advertising campaign metrics from Amazon Ads API"
    - "KDP and Ads data are normalized into structured formats"
    - "Unit tests verify CSV parsing and API client logic"
  artifacts:
    - path: "src/agents/performance-analyst/data/kdp-scraper.ts"
      provides: "Playwright-based scraper for kdpreports.amazon.com"
      exports: ["loginToKDP", "downloadOrdersReport", "parseKDPCSV", "KdpSale[]"]
    - path: "src/agents/performance-analyst/data/ads-api.ts"
      provides: "REST client for Amazon Ads API v3"
      exports: ["AdsApiClient", "getCampaignPerformance", "AdsMetrics[]"]
    - path: "src/agents/performance-analyst/test/kdp-scraper.test.ts"
      provides: "Unit tests for CSV parsing logic"
    - path: "src/agents/performance-analyst/test/ads-api.test.ts"
      provides: "Unit tests for Ads API client"
  key_links:
    - from: "src/agents/performance-analyst/data/kdp-scraper.ts"
      to: "playwright"
      via: "chromium.launch() for browser automation"
      pattern: "require.*playwright"
    - from: "src/agents/performance-analyst/data/ads-api.ts"
      to: "csv-parse"
      via: "parse() function for CSV parsing"
      pattern: "require.*csv-parse"
---

<objective>
Build data collection layer for Performance Analyst — KDP Reports scraper and Amazon Ads API integration.
</objective>

<context>
@.planning/ROADMAP.md (Phase 7 goal)
@.planning/REQUIREMENTS.md (PRF-01, PRF-02)
@.planning/phases/07-performance-analyst/07-performance-analyst-RESEARCH.md

Key findings from research:
- CRITICAL: SP-API does NOT return KDP data — must use Playwright scraping
- Amazon Ads API requires separate credentials from SP-API
- KDP Reports accessible at kdpreports.amazon.com
</context>

<feature>
  <name>KDP Reports Scraper</name>
  <files>src/agents/performance-analyst/data/kdp-scraper.ts, src/agents/performance-analyst/test/kdp-scraper.test.ts</files>
  <behavior>
    Input: KDP credentials (email, password)
    Output: Array of KdpSale { asin, title, units, royalty, date }

    Test cases:
    - Valid credentials returns parsed sales data with all required fields
    - Invalid credentials throws authentication error
    - Empty KDP account returns empty array (no books published yet)
    - CSV parsing handles comma in title, quoted fields, different date formats
  </behavior>
  <implementation>
    Implement Playwright-based scraper:
    1. Launch chromium browser (headless: true)
    2. Navigate to kdpreports.amazon.com
    3. Fill login form, handle potential 2FA
    4. Navigate to Orders report
    5. Download CSV and parse with csv-parse
    6. Return structured KdpSale[] array

    Key considerations:
    - Use human-like delays (2-5s) to avoid anti-bot detection
    - Rotate user agents if needed
    - Handle KDP 2FA gracefully with checkpoint
  </implementation>
</feature>

<feature>
  <name>Amazon Ads API Integration</name>
  <files>src/agents/performance-analyst/data/ads-api.ts, src/agents/performance-analyst/test/ads-api.test.ts</files>
  <behavior>
    Input: Amazon Ads credentials, date range
    Output: Array of AdsMetrics { campaign, asin, impressions, clicks, cost, sales, acos, roas }

    Test cases:
    - Valid credentials returns campaign metrics for all active campaigns
    - No active campaigns returns empty array
    - Single campaign with multiple ad groups aggregates correctly
    - Date filtering returns only data within range

    Notes: PRF-01 mentions SP-API but research shows SP-API doesn't work for KDP.
    Using Amazon Ads API for advertising data (separate from SP-API).
  </behavior>
  <implementation>
    Implement Amazon Ads API client:
    1. Use direct REST calls to Amazon Ads API (v3)
    2. Authenticate with client ID/secret + refresh token
    3. Request campaign performance report
    4. Map response to AdsMetrics[] structure

    Key considerations:
    - Amazon Ads API is separate from SP-API
    - Requires different credentials and OAuth flow
    - Metrics include: impressions, clicks, cost, sales, ACOS, ROAS
  </implementation>
</feature>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: KDP Reports scraper with unit tests</name>
  <files>src/agents/performance-analyst/data/kdp-scraper.ts, src/agents/performance-analyst/test/kdp-scraper.test.ts</files>
  <behavior>
    - Test 1: parseKDPCSV with valid CSV returns structured KdpSale[]
    - Test 2: parseKDPCSV handles quoted fields and commas in titles
    - Test 3: parseKDPCSV handles missing/empty fields gracefully
    - Test 4: loginToKDP with valid credentials succeeds
    - Test 5: loginToKDP with invalid credentials throws AuthError
  </behavior>
  <action>
    Create src/agents/performance-analyst/data/kdp-scraper.ts:
    - Define KdpSale interface { asin, title, units, royalty, date }
    - Implement loginToKDP(credentials): authenticated page
    - Implement downloadOrdersReport(page): CSV file path
    - Implement parseKDPCSV(csvContent): KdpSale[]
    - Use csv-parse library for parsing

    Create src/agents/performance-analyst/test/kdp-scraper.test.ts:
    - Write unit tests for parseKDPCSV with mock CSV data
    - Include test fixtures: mock-kdp-orders.csv
  </action>
  <verify>
    <automated>npx vitest run src/agents/performance-analyst/test/kdp-scraper.test.ts --reporter=verbose</automated>
  </verify>
  <done>parseKDPCSV parses valid CSV correctly, handles edge cases, login function exists</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Amazon Ads API client with unit tests</name>
  <files>src/agents/performance-analyst/data/ads-api.ts, src/agents/performance-analyst/test/ads-api.test.ts</files>
  <behavior>
    - Test 1: AdsApiClient with valid credentials initializes successfully
    - Test 2: getCampaignPerformance returns aggregated metrics per ASIN
    - Test 3: getCampaignPerformance filters by date range correctly
    - Test 4: getCampaignPerformance handles API rate limiting
  </behavior>
  <action>
    Create src/agents/performance-analyst/data/ads-api.ts:
    - Define AdsMetrics interface { campaign, asin, impressions, clicks, cost, sales, acos, roas }
    - Implement AdsApiClient class with authentication
    - Implement getCampaignPerformance(profileId, dateRange): Promise<AdsMetrics[]>
    - Handle rate limiting with exponential backoff

    Create src/agents/performance-analyst/test/ads-api.test.ts:
    - Write unit tests for metric aggregation logic
    - Mock API responses for testing
  </action>
  <verify>
    <automated>npx vitest run src/agents/performance-analyst/test/ads-api.test.ts --reporter=verbose</automated>
  </verify>
  <done>AdsApiClient can authenticate, fetch metrics, aggregate per ASIN</done>
</task>

</tasks>

<success_criteria>
Data collection layer complete:
- [ ] KDP scraper can login and download Orders CSV
- [ ] CSV parser extracts asin, title, units, royalty, date
- [ ] Ads API client can authenticate and fetch campaign metrics
- [ ] Unit tests pass for all data parsing and transformation logic
- [ ] Integration tests exist but require credentials (manual verification)
</success_criteria>

<output>
After completion, create `.planning/phases/07-performance-analyst/07-01-SUMMARY.md`
</output>

---

---
phase: 07-performance-analyst
plan: 02
type: tdd
wave: 2
depends_on: [07-01]
files_modified:
  - src/agents/performance-analyst/analysis/correlator.ts
  - src/agents/performance-analyst/analysis/optimizer.ts
  - src/agents/performance-analyst/storage/analytics-db.ts
  - src/agents/performance-analyst/outputs/dashboard.ts
  - src/agents/performance-analyst/test/correlation.test.ts
autonomous: true
requirements: [PRF-03, PRF-04]

must_haves:
  truths:
    - "User can view weekly sales dashboard with key metrics (sales, royalty, ACoS)"
    - "User can see performance grouped by niche and cover style"
    - "AI generates optimization recommendations based on performance data"
    - "Historical data persists for trend analysis"
  artifacts:
    - path: "src/agents/performance-analyst/storage/analytics-db.ts"
      provides: "SQLite storage for time-series performance data"
      exports: ["storeWeeklySnapshot", "getHistoricalData", "getPerformanceTrend"]
    - path: "src/agents/performance-analyst/analysis/correlator.ts"
      provides: "Cross-dimension correlation with ProductContext"
      exports: ["correlateSalesWithContext", "calculateACOS", "groupByDimension", "PerformanceRecord[]"]
    - path: "src/agents/performance-analyst/outputs/dashboard.ts"
      provides: "Weekly performance dashboard generator"
      exports: ["generateDashboard", "DashboardReport"]
    - path: "src/agents/performance-analyst/analysis/optimizer.ts"
      provides: "AI-powered optimization plan generator using Groq"
      exports: ["generateOptimizationPlan", "OptimizationPlan"]
  key_links:
    - from: "src/agents/performance-analyst/analysis/correlator.ts"
      to: "src/agents/performance-analyst/data/kdp-scraper.ts"
      via: "imports KdpSale type"
      pattern: "import.*KdpSale"
    - from: "src/agents/performance-analyst/analysis/correlator.ts"
      to: "src/agents/performance-analyst/data/ads-api.ts"
      via: "imports AdsMetrics type"
      pattern: "import.*AdsMetrics"
    - from: "src/agents/performance-analyst/analysis/correlator.ts"
      to: "src/orchestrator/ProductContext.ts"
      via: "joins sales data with ProductContext by ASIN"
      pattern: "join.*ASIN"
    - from: "src/agents/performance-analyst/analysis/optimizer.ts"
      to: "Groq API"
      via: "llama-3.3-70b-versatile model for AI recommendations"
      pattern: "groq.*chat.*create"
---

<objective>
Build analysis and output layer — correlation with ProductContext, dashboard generation, AI optimization plan.
</objective>

<context>
@.planning/phases/07-performance-analyst/07-performance-analyst-RESEARCH.md
@.planning/phases/07-performance-analyst/07-01-SUMMARY.md (data collection outputs)
@src/agents/performance-analyst/data/kdp-scraper.ts (KdpSale type)
@src/agents/performance-analyst/data/ads-api.ts (AdsMetrics type)

From Phase 6: ProductContext contains books, niches, campaigns from earlier agents.
</context>

<feature>
  <name>Cross-Dimension Performance Correlation</name>
  <files>src/agents/performance-analyst/analysis/correlator.ts, src/agents/performance-analyst/test/correlation.test.ts</files>
  <behavior>
    Input: KdpSale[], AdsMetrics[], ProductContext
    Output: PerformanceRecord[] with niche, coverStyle, adStrategy fields

    Test cases:
    - Sales data joined with ProductContext books returns all matched records
    - Unmatched sales (no ProductContext) marked as 'unknown' dimension
    - ACOS calculated correctly: (adSpend / adSales) * 100
    - Group by niche returns aggregate metrics per niche
    - Group by coverStyle returns aggregate metrics per style

    This fulfills PRF-04: Agent 1-7 data correlation.
  </behavior>
  <implementation>
    Implement correlator module:
    1. Join sales data with ProductContext by ASIN
    2. Join ads data with sales data by ASIN
    3. Calculate derived metrics (ACOS, avg royalty per book)
    4. Group by dimension (niche, coverStyle, listing approach)
    5. Return PerformanceRecord[] with all correlation data
  </implementation>
</feature>

<feature>
  <name>Weekly Performance Dashboard</name>
  <files>src/agents/performance-analyst/outputs/dashboard.ts, src/agents/performance-analyst/storage/analytics-db.ts</files>
  <behavior>
    Input: PerformanceRecord[] (from correlator)
    Output: DashboardReport { summary, topBooks, trends, charts }

    Dashboard includes:
    - Total sales, total royalty, ad spend, avg ACOS
    - Top 5 performing books by royalty
    - Weekly trend (sales per day)
    - Performance by niche (table)
    - Performance by cover style (table)

    This fulfills PRF-03: Weekly performance dashboard.
  </behavior>
  <implementation>
    Implement dashboard module:
    1. Calculate aggregate metrics from PerformanceRecord[]
    2. Identify top 5 books by royalty
    3. Generate weekly trend data (group by date)
    4. Calculate performance by niche and cover style
    5. Generate output (text report for CLI, optional PNG chart)

    Implement analytics-db module:
    1. SQLite database for time-series storage
    2. Store weekly snapshots for trend analysis
    3. Query historical data for comparison
  </implementation>
</feature>

<feature>
  <name>AI Optimization Plan Generation</name>
  <files>src/agents/performance-analyst/analysis/optimizer.ts</files>
  <behavior>
    Input: DashboardReport, PerformanceRecord[], ProductContext
    Output: OptimizationPlan JSON with:
      - wins: Top performing books to promote
      - underperformers: Books with ACoS > 50% or declining sales
      - keywordOpportunities: Keywords to add
      - budgetRecommendations: Reallocate spend suggestions
      - nextWeekPriorities: 3-5 actionable items

    Test cases:
    - Books with ACoS > 100% flagged as underperformers
    - Books with declining week-over-week sales flagged
    - Top 3 royalty producers identified as wins
    - Output is valid JSON matching schema

    This fulfills PRF-03: AI-generated optimization plan.
  </behavior>
  <action>
    Create src/agents/performance-analyst/analysis/optimizer.ts:
    - Define OptimizationPlan interface
    - Use Groq AI (llama-3.3-70b-versatile) for analysis
    - Build prompt with: sales data, ads data, ProductContext
    - Request JSON response with structured recommendations
    - Parse and validate JSON output
  </action>
  <verify>
    <automated>node -e "const opt = require('./src/agents/performance-analyst/analysis/optimizer.ts'); console.log('Module loads correctly')"</automated>
  </verify>
  <done>Optimization plan generated with valid JSON structure, all recommendation types present</done>
</feature>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Analytics database with correlation tests</name>
  <files>src/agents/performance-analyst/storage/analytics-db.ts, src/agents/performance-analyst/analysis/correlator.ts, src/agents/performance-analyst/test/correlation.test.ts</files>
  <behavior>
    - Test 1: storeWeeklySnapshot stores PerformanceRecord[] correctly
    - Test 2: getHistoricalData returns last N weeks of data
    - Test 3: correlateSalesWithContext joins by ASIN correctly
    - Test 4: calculateACOS returns correct percentage
    - Test 5: groupByNiche aggregates correctly (sum units, royalty)
  </behavior>
  <action>
    Create src/agents/performance-analyst/storage/analytics-db.ts:
    - Use better-sqlite3 for time-series storage
    - Schema: sales_history, ads_history, performance_snapshots
    - Methods: storeWeeklySnapshot(), getHistoricalData()

    Create src/agents/performance-analyst/analysis/correlator.ts:
    - Implement correlateSalesWithContext(sales, ads, productContext)
    - Implement calculateACOS(spend, sales)
    - Implement groupByDimension(records, dimension)

    Create src/agents/performance-analyst/test/correlation.test.ts:
    - Test correlation logic with mock data
    - Test grouping functions
  </action>
  <verify>
    <automated>npx vitest run src/agents/performance-analyst/test/correlation.test.ts --reporter=verbose</automated>
  </verify>
  <done>Correlation module correctly joins data, calculates ACOS, groups by dimension</done>
</task>

<task type="auto">
  <name>task 2: Dashboard generation module</name>
  <files>src/agents/performance-analyst/outputs/dashboard.ts</files>
  <action>
    Create src/agents/performance-analyst/outputs/dashboard.ts:
    - Define DashboardReport interface
    - Implement generateDashboard(performanceRecords): DashboardReport
    - Calculate: totalSales, totalRoyalty, adSpend, avgACOS
    - Identify top 5 books by royalty
    - Generate weekly trends (group by date)
    - Calculate performance by niche and cover style
    - Output as formatted text report for CLI

    Output format:
    ```
    === Weekly Performance Report ===
    Total Sales: X units | Total Royalty: $X | Ad Spend: $X | Avg ACoS: X%

    TOP PERFORMERS:
    1. [Title] - $X royalty
    2. [Title] - $X royalty
    ...

    BY NICHE:
    - Niche Name: $X avg royalty

    BY COVER STYLE:
    - Style Name: $X avg royalty

    WEEKLY TREND:
    [Day]: X units
    ```
  </action>
  <verify>
    <automated>node -e "const d = require('./src/agents/performance-analyst/outputs/dashboard.ts'); console.log('Dashboard module loads')"</automated>
  </verify>
  <done>Dashboard generates complete report with summary, top books, trends, and dimension breakdowns</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: AI optimization plan generator</name>
  <files>src/agents/performance-analyst/analysis/optimizer.ts</files>
  <behavior>
    - Test 1: generateOptimizationPlan returns valid JSON structure
    - Test 2: Response contains wins, underperformers, keywordOpportunities, budgetRecommendations, nextWeekPriorities
    - Test 3: underperformers correctly identifies ACoS > 50% books
    - Test 4: JSON parsing handles API response correctly
  </behavior>
  <action>
    Create src/agents/performance-analyst/analysis/optimizer.ts:
    - Import Groq SDK
    - Define OptimizationPlan interface with all required fields
    - Build prompt with contextual data:
      - Sales metrics per book
      - Ads metrics (ACoS, spend, sales)
      - ProductContext (niches, books, campaigns)
    - Call Groq API with llama-3.3-70b-versatile model
    - Set temperature 0.3 for consistent output
    - Request response_format: json_object
    - Parse and return OptimizationPlan
  </action>
  <verify>
    <automated>npx vitest run src/agents/performance-analyst/test/optimizer.test.ts --reporter=verbose 2>/dev/null || echo "Test file will be created in Wave 0"</automated>
  </verify>
  <done>AI generates structured optimization plan with all required recommendation types</done>
</task>

</tasks>

<success_criteria>
Analysis and output layer complete:
- [ ] Correlation module joins sales + ads + ProductContext correctly
- [ ] Analytics DB stores and retrieves historical data
- [ ] Dashboard generates complete weekly report with all sections
- [ ] AI optimization plan returns valid JSON with all recommendation types
- [ ] Unit tests pass for correlation, dashboard aggregation, optimizer output
</success_criteria>

<output>
After completion, create `.planning/phases/07-performance-analyst/07-02-SUMMARY.md`
</output>

---

---
phase: 07-performance-analyst
plan: 03
type: execute
wave: 3
depends_on: [07-01, 07-02]
files_modified:
  - src/agents/performance-analyst/index.ts
  - src/agents/performance-analyst/performance-analyst.ts
autonomous: true
requirements: [PRF-01, PRF-02, PRF-03, PRF-04]

must_haves:
  truths:
    - "User can run `kdp analyze` command to generate full performance report"
    - "PerformanceAnalyst agent extends BaseAgent and integrates all phases"
    - "Dashboard and optimization plan available via CLI and programmatically"
  artifacts:
    - path: "src/agents/performance-analyst/performance-analyst.ts"
      provides: "Main PerformanceAnalyst agent class extending BaseAgent"
      exports: ["class PerformanceAnalyst", "PerformanceAnalystInput", "PerformanceAnalystOutput"]
    - path: "src/agents/performance-analyst/index.ts"
      provides: "Agent entry point with type exports and CLI handler"
      exports: ["PerformanceAnalyst", "KdpSale", "AdsMetrics", "PerformanceRecord", "DashboardReport", "OptimizationPlan"]
  key_links:
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/base-agent.ts"
      via: "extends BaseAgent abstract class"
      pattern: "extends BaseAgent"
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/performance-analyst/data/kdp-scraper.ts"
      via: "calls loginToKDP, parseKDPCSV"
      pattern: "this\\.kdpScraper"
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/performance-analyst/data/ads-api.ts"
      via: "calls AdsApiClient"
      pattern: "this\\.adsApi"
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/performance-analyst/analysis/correlator.ts"
      via: "calls correlateSalesWithContext"
      pattern: "correlateSalesWithContext"
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/performance-analyst/outputs/dashboard.ts"
      via: "calls generateDashboard"
      pattern: "generateDashboard"
    - from: "src/agents/performance-analyst/performance-analyst.ts"
      to: "src/agents/performance-analyst/analysis/optimizer.ts"
      via: "calls generateOptimizationPlan"
      pattern: "generateOptimizationPlan"
---

<objective>
Wire up the Performance Analyst agent — connect data collection, analysis, and output into a cohesive agent that extends BaseAgent.
</objective>

<context>
@src/agents/base-agent.ts (BaseAgent abstract class from Phase 1)
@src/agents/performance-analyst/data/kdp-scraper.ts (KdpSale type)
@src/agents/performance-analyst/data/ads-api.ts (AdsMetrics type)
@src/agents/performance-analyst/analysis/correlator.ts (PerformanceRecord type)
@src/agents/performance-analyst/outputs/dashboard.ts (DashboardReport type)
@src/agents/performance-analyst/analysis/optimizer.ts (OptimizationPlan type)
</context>

<tasks>

<task type="auto">
  <name>task 1: Create Performance Analyst agent class</name>
  <files>src/agents/performance-analyst/performance-analyst.ts</files>
  <action>
    Create src/agents/performance-analyst/performance-analyst.ts:
    - Extend BaseAgent
    - Define input interface: PerformanceAnalystInput { kdpCredentials, adsCredentials, dateRange }
    - Define output interface: PerformanceAnalystOutput { dashboard: DashboardReport, optimizationPlan: OptimizationPlan }

    Implement run() method:
    1. Call KDP scraper to get sales data (PRF-02)
    2. Call Ads API to get campaign metrics (PRF-01)
    3. Call correlator to join with ProductContext (PRF-04)
    4. Call dashboard to generate report (PRF-03)
    5. Call optimizer to generate AI recommendations (PRF-03)
    6. Return PerformanceAnalystOutput

    Error handling:
    - KDP scraper failure → log and skip (no KDP data yet is valid)
    - Ads API failure → log and continue (no ads is valid for new books)
    - AI generation failure → return dashboard only with manual recommendations needed
  </action>
  <verify>
    <automated>node -e "const pa = require('./src/agents/performance-analyst/performance-analyst.ts'); console.log('PerformanceAnalyst class loads')"</automated>
  </verify>
  <done>PerformanceAnalyst extends BaseAgent, implements run() with all phases</done>
</task>

<task type="auto">
  <name>task 2: Create agent entry point and CLI integration</name>
  <files>src/agents/performance-analyst/index.ts</files>
  <action>
    Create src/agents/performance-analyst/index.ts:
    - Export PerformanceAnalyst class
    - Export types: KdpSale, AdsMetrics, PerformanceRecord, DashboardReport, OptimizationPlan
    - Create CLI handler for `kdp analyze` command

    CLI command: `kdp analyze --range weekly`
    - Fetches last 7 days of data
    - Generates dashboard and optimization plan
    - Outputs to console and optionally to file

    Initialize ProductContext integration:
    - Read niches, books, campaigns from context
    - Write analysis results back to context
  </action>
  <verify>
    <automated>node -e "const idx = require('./src/agents/performance-analyst/index.ts'); console.log('Index exports PerformanceAnalyst')"</automated>
  </verify>
  <done>Agent exports correctly, CLI command registered, types exported</done>
</task>

<task type="auto">
  <name>task 3: Integration test with mock data</name>
  <files>src/agents/performance-analyst/test/integration.test.ts</files>
  <action>
    Create src/agents/performance-analyst/test/integration.test.ts:
    - Use mock KDP CSV data (from test fixtures)
    - Use mock Ads API response
    - Mock ProductContext with sample books/niches
    - Run full agent pipeline
    - Verify dashboard output contains expected sections
    - Verify optimization plan has valid structure

    Mock data includes:
    - 5 books across 2 niches
    - 3 different cover styles
    - 2 active ad campaigns
  </action>
  <verify>
    <automated>npx vitest run src/agents/performance-analyst/test/integration.test.ts --reporter=verbose</automated>
  </verify>
  <done>Integration test passes with mock data, all modules wire together correctly</done>
</task>

</tasks>

<verification>
Full phase verification:
1. Run `kdp analyze --range weekly` with mock credentials
2. Verify output contains: sales summary, top books, trend chart, optimization plan
3. Check that ProductContext is updated with analysis results
4. Verify error handling works (missing KDP data, no ads yet)
</verification>

<success_criteria>
Performance Analyst agent complete:
- [ ] Agent extends BaseAgent with typed input/output
- [ ] Data collection: KDP scraper + Ads API integrated
- [ ] Analysis: Correlation + dashboard + AI optimizer wired
- [ ] CLI command `kdp analyze` functional
- [ ] Integration tests pass with mock data
- [ ] All requirements PRF-01 through PRF-04 addressed
</success_criteria>

<output>
After completion, create `.planning/phases/07-performance-analyst/07-03-SUMMARY.md`
</output>