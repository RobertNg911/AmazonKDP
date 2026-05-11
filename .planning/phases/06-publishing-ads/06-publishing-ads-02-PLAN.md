---
phase: 06-publishing-ads
plan: '02'
type: tdd
wave: 2
depends_on:
  - 06-publishing-ads-01
files_modified:
  - src/ads-manager/index.ts
  - src/ads-manager/client.ts
  - src/ads-manager/campaigns.ts
  - src/ads-manager/keywords.ts
  - src/ads-manager/bidding.ts
  - src/ads-manager/types.ts
  - src/agents/ads-manager-agent.ts
  - tests/ads-manager/client.test.ts
  - tests/ads-manager/campaigns.test.ts
  - tests/ads-manager/keywords.test.ts
  - tests/ads-manager/bidding.test.ts
autonomous: false
requirements:
  - ADS-01
  - ADS-02
  - ADS-03
  - ADS-04
user_setup:
  - service: Amazon Ads SP-API
    why: Campaign management requires SP-API credentials
    env_vars:
      - name: SP_API_CLIENT_ID
        source: "Amazon Developer Console -> SP-API -> LWA Client ID"
      - name: SP_API_CLIENT_SECRET
        source: "Amazon Developer Console -> SP-API -> LWA Client Secret"
      - name: SP_API_REFRESH_TOKEN
        source: "Amazon Developer Console -> SP-API -> Refresh Token"
      - name: AWS_ACCESS_KEY_ID
        source: "AWS IAM -> Security Credentials"
      - name: AWS_SECRET_ACCESS_KEY
        source: "AWS IAM -> Security Credentials"
      - name: SP_API_ROLE_ARN
        source: "AWS IAM -> Roles -> ARN for SP-API role"
    dashboard_config:
      - task: "Register Amazon Ads API application"
        location: "Amazon Developer Console -> Apps & Services -> Register"
      - task: "Link SP-API to seller account"
        location: "Seller Central -> Partner Network"

must_haves:
  truths:
    - "SP-API client connects and auto-refreshes expired tokens"
    - "Campaigns created with correct structure (campaign → ad group → keywords)"
    - "Keywords extracted from listing content and retrieved from Amazon"
    - "Bids calculated based on book price and target ACoS (30%)"
    - "Campaigns start PAUSED for verification before going live"
  artifacts:
    - path: src/ads-manager/types.ts
      provides: TypeScript types (CampaignParams, AdGroup, BidRecommendation)
      exports: CampaignParams, AdGroup, BidRecommendation
    - path: src/ads-manager/client.ts
      provides: SP-API client initialization with auto-token refresh
      exports: createAdsClient, AdsClient
    - path: src/ads-manager/campaigns.ts
      provides: Campaign CRUD (create, read, update, delete campaigns)
      exports: createCampaign, createAdGroup, createKeywords, enableCampaign
    - path: src/ads-manager/keywords.ts
      provides: Keyword extraction from listing + Amazon keyword suggestions
      exports: extractKeywords, getKeywordSuggestions
    - path: src/ads-manager/bidding.ts
      provides: Bid calculations (optimal bid = price × targetACoS)
      exports: calculateOptimalBid, getBidRecommendations
    - path: src/ads-manager/index.ts
      provides: Main entry point, orchestrates full ad setup
      exports: launchCampaign
    - path: src/agents/ads-manager-agent.ts
      provides: AdsManagerAgent extending BaseAgent
      exports: AdsManagerAgent
  key_links:
    - from: src/ads-manager/index.ts
      to: src/ads-manager/client.ts
      via: SellingPartnerAPI client passed as argument
      pattern: createAdsClient\\(config\\)
    - from: src/ads-manager/index.ts
      to: src/ads-manager/campaigns.ts
      via: campaign creation calls
      pattern: createCampaign\\(client
    - from: src/ads-manager/keywords.ts
      to: src/ads-manager/bidding.ts
      via: keyword list passed to bid calculation
      pattern: calculateOptimalBid\\(.*keywords
    - from: src/agents/ads-manager-agent.ts
      to: src/kdp-connector/index.ts
      via: reads UploadResult.bookUrl from ProductContext
      pattern: ProductContext.*bookUrl
---

<objective>
Automate Amazon Sponsored Products ad campaign creation and management via SP-API. Integrate with SP-API SDK, research keywords from listing content, create campaign structures (auto + manual targeting), and calculate optimal bids based on book price and target ACoS.
Purpose: Enables books to start generating sales immediately after publish. Without ads, new books have zero visibility.
Output: Working Ads Manager that accepts a book + keywords and launches a verified, paused campaign ready to enable.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/REQUIREMENTS.md (ADS-01..ADS-04)
@.planning/phases/06-publishing-ads/06-publishing-ads-RESEARCH.md (Patterns 6-7)
@.planning/phases/06-publishing-ads/06-publishing-ads-01-PLAN.md
@package.json
</context>

<interfaces>
<!-- Key types and contracts the executor needs. -->

From src/kdp-connector/types.ts (from Plan 01):
```typescript
// BookData from KDP Connector — Ads Manager reads this from ProductContext
export interface BookData {
  title: string;
  subtitle: string;
  description: string;
  manuscriptPath: string;
  coverPath: string;
  price: number;
  categories: string[];
  keywords: string[];  // Backend keywords from listing
  aiDisclosure: boolean;
}
```

From RESEARCH.md Pattern 6 (SP-API Client):
```typescript
interface SPAPIConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  awsAccessKey: string;
  awsSecretKey: string;
  roleArn: string;
  region: 'na' | 'eu' | 'fe';
}
```

From RESEARCH.md Pattern 7 (Campaign):
```typescript
interface CampaignParams {
  name: string;
  bookAsin: string;
  keywords: string[];
  bookPrice: number;
  dailyBudget: number;
}

function calculateOptimalBid(
  recommendation: { suggestedBid: number },
  bookPrice: number,
  minACoS: number = 0.30 // Target 30% ACoS
): number {
  const maxBid = bookPrice * minACoS;
  return Math.min(recommendation.suggestedBid, maxBid);
}
```
</interfaces>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Ads Manager — types + client + bidding (TDD)</name>
  <files>src/ads-manager/types.ts, src/ads-manager/client.ts, src/ads-manager/bidding.ts</files>
  <behavior>
    - Test 1 (types): CampaignParams has required fields — name, bookAsin, keywords, bookPrice, dailyBudget
    - Test 2 (types): BidRecommendation has suggestedBid, suggestedKeyword, competitionLevel
    - Test 3 (client): createAdsClient() accepts SPAPIConfig, returns client with auth
    - Test 4 (client): client.autoRefreshToken() called on token expiry (mock SDK behavior)
    - Test 5 (bidding): calculateOptimalBid(recommendation, price=9.99, ACoS=0.30) returns min(suggested, 2.997)
    - Test 6 (bidding): calculateOptimalBid(highBid, price=9.99, ACoS=0.30) caps at price × ACoS
    - Test 7 (bidding): getBidRecommendations() returns array of BidRecommendation for keywords
  </behavior>
  <action>
    **Wave 0 — Create test scaffold:**

    ```bash
    mkdir -p tests/ads-manager
    ```

    Create `tests/ads-manager/types.test.ts` (inline in bidding.test.ts):
    - Verify CampaignParams interface has correct required fields

    Create `tests/ads-manager/client.test.ts`:
    - Mock SellingPartnerAPI from @amazon-sp-api-release/amazon-sp-api-sdk-js
    - Test createAdsClient() returns client with correct auth config
    - Test token refresh triggered on expiry

    Create `tests/ads-manager/bidding.test.ts`:
    - Test calculateOptimalBid() with low bid ($0.50) — returns $0.50
    - Test calculateOptimalBid() with high bid ($5.00) — caps at price × ACoS ($2.997)
    - Test with different ACoS targets (0.20 → $1.998, 0.35 → $3.497)
    - Test getBidRecommendations() returns structured bid data

    Create `src/ads-manager/types.ts`:
    - Export `CampaignParams`, `AdGroup`, `BidRecommendation`, `CampaignCreateResult`, `SPAPIConfig`
    - Export `KeywordMatchType` enum ('EXACT' | 'PHRASE' | 'BROAD')
    - Export `TargetingType` enum ('MANUAL' | 'AUTO')

    Create `src/ads-manager/client.ts`:
    - `createAdsClient(config: SPAPIConfig)` — initialize SellingPartnerAPI with all credentials
    - Use `@amazon-sp-api-release/amazon-sp-api-sdk-js` v1.7.3+ (NOT community SDK)
    - Export `AdsClient` interface wrapping the SDK

    Create `src/ads-manager/bidding.ts`:
    - `calculateOptimalBid(recommendation, bookPrice, targetACoS=0.30)` — return min(suggested, price × ACoS)
    - `getBidRecommendations(client, keywords)` — call SP-API bidRecommendations endpoint
    - Use pino logger for bid calculations

    Run tests: `npx vitest run tests/ads-manager/bidding.test.ts tests/ads-manager/client.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/ads-manager/bidding.test.ts tests/ads-manager/client.test.ts --bail 1</automated>
  </verify>
  <done>Types, client, and bidding modules pass all tests</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Ads Manager — keywords + campaigns (TDD)</name>
  <files>src/ads-manager/keywords.ts, src/ads-manager/campaigns.ts</files>
  <behavior>
    - Test 1 (keywords): extractKeywords() parses BookData.keywords + title + subtitle into ranked list
    - Test 2 (keywords): extractKeywords() removes duplicates and byte-limits to 249 bytes per field
    - Test 3 (keywords): getKeywordSuggestions() calls SP-API and returns suggested keywords
    - Test 4 (campaigns): createCampaign() creates campaign with PAUSED status and correct budget
    - Test 5 (campaigns): createAdGroup() creates ad group with default bid = price × 0.30
    - Test 6 (campaigns): createKeywords() adds keywords with EXACT/PHRASE/BROAD match types
    - Test 7 (campaigns): createCampaign() returns { campaignId, adGroupId }
    - Test 8 (campaigns): enableCampaign() updates status to ENABLED
  </behavior>
  <action>
    **Wave 0 — Create test scaffold:**

    Create `tests/ads-manager/keywords.test.ts`:
    - Mock BookData with title "Gratitude Journal for Women", subtitle "365 Daily Prompts"
    - Test extractKeywords() returns keywords sorted by relevance score
    - Test duplicate removal works
    - Test byte limiting per field (≤249 bytes)
    - Mock SP-API response for getKeywordSuggestions()

    Create `tests/ads-manager/campaigns.test.ts`:
    - Mock SellingPartnerAPI client
    - Test createCampaign() POSTs to /sp/campaigns with correct body, returns campaignId
    - Test createAdGroup() POSTs to /sp/adGroups with campaignId + defaultBid
    - Test createKeywords() POSTs to /sp/keywords with adGroupId + keywords array
    - Test createCampaign() returns { campaignId: string, adGroupId: string }
    - Test enableCampaign() PUTs to /sp/campaigns/${id} with status ENABLED

    Create `src/ads-manager/keywords.ts`:
    - `extractKeywords(book: BookData)` — combine backend keywords + title words + subtitle words, score by relevance, dedupe, byte-limit
    - `getKeywordSuggestions(client, asins)` — call SP-API keywordSuggestions endpoint

    Create `src/ads-manager/campaigns.ts`:
    - `createCampaign(client, params: CampaignParams)` — POST to /sp/campaigns, return campaignId
    - `createAdGroup(client, campaignId, params)` — POST to /sp/adGroups, return adGroupId
    - `createKeywords(client, adGroupId, keywords, bookPrice)` — POST to /sp/keywords with calculated bids
    - `createProductAd(client, adGroupId, asin)` — POST to /sp/productAds
    - `enableCampaign(client, campaignId)` — PUT to /sp/campaigns/${campaignId} with status ENABLED

    Run tests: `npx vitest run tests/ads-manager/keywords.test.ts tests/ads-manager/campaigns.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/ads-manager/keywords.test.ts tests/ads-manager/campaigns.test.ts --bail 1</automated>
  </verify>
  <done>Keywords and campaigns modules pass all tests</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Ads Manager — main entry + agent (TDD)</name>
  <files>src/ads-manager/index.ts, src/agents/ads-manager-agent.ts</files>
  <behavior>
    - Test 1 (main): launchCampaign() orchestrates full flow: create client → extract keywords → create campaign → create ad group → add keywords → create product ad → enable
    - Test 2 (main): launchCampaign() starts campaign PAUSED, waits for user confirmation before enable
    - Test 3 (main): launchCampaign() reads BookData from ProductContext and ASIN from UploadResult
    - Test 4 (agent): AdsManagerAgent extends BaseAgent with init → run → cleanup lifecycle
    - Test 5 (agent): AdsManagerAgent reads from ProductContext.bookUrl (ASIN) and ProductContext.listingData (keywords)
    - Test 6 (agent): AdsManagerAgent writes campaignId to ProductContext for Performance Analyst
  </behavior>
  <action>
    **Wave 0 — Create test scaffold:**

    Create `tests/ads-manager/index.test.ts`:
    - Mock ProductContext with BookData and UploadResult
    - Mock SP-API client with all method mocks
    - Test launchCampaign() calls all steps in order
    - Test campaign starts PAUSED
    - Test ASIN extracted from bookUrl

    Create `src/ads-manager/index.ts`:
    - `launchCampaign(book: BookData, asin: string, config: SPAPIConfig): Promise<CampaignCreateResult>`
    - Orchestrates: createAdsClient → extractKeywords → createCampaign → createAdGroup → createKeywords → createProductAd
    - Campaign starts PAUSED (enableCampaign called separately after user confirmation)
    - Returns { campaignId, adGroupId, keywords, bids }

    Create `src/agents/ads-manager-agent.ts`:
    - Extends `BaseAgent` (from Phase 1 FND-01)
    - Input: ProductContext with BookData + UploadResult.bookUrl/asin
    - Output: CampaignCreateResult written to ProductContext
    - Lifecycle: init (load SP-API credentials) → run (call launchCampaign) → cleanup (close client)
    - Reads ProductContext for book data and ASIN
    - Writes campaign info to ProductContext for PRF-01..04 (Phase 7 Performance Analyst)

    Run tests: `npx vitest run tests/ads-manager/index.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/ads-manager --bail 1</automated>
  </verify>
  <done>Ads Manager complete: agent launches verified, paused campaigns from book data</done>
</task>

</tasks>

<verification>
- All ADS tests pass: client.test.ts, bidding.test.ts, keywords.test.ts, campaigns.test.ts, index.test.ts
- Full suite: `npx vitest run tests/ads-manager --bail 1`
- Type exports verified: CampaignParams, AdsClient, BidRecommendation
- Agent extends BaseAgent (import verified)
- Campaign starts PAUSED (verify enableCampaign not called in launchCampaign)
- ASIN extracted from KDP URL format: amazon.com/dp/{ASIN}
</verification>

<success_criteria>
1. `npx vitest run tests/ads-manager --bail 1` — all tests pass
2. AdsManagerAgent extends BaseAgent with init → run → cleanup lifecycle
3. Campaign structure: campaign → ad group → keywords → product ad
4. Default bid = bookPrice × 0.30 (target 30% ACoS)
5. Campaigns start PAUSED for manual verification before enabling
6. Keywords extracted from BookData.keywords + title + subtitle
7. Bid recommendations from SP-API with price-based cap
8. Campaign data written to ProductContext for Phase 7 Performance Analyst
</success_criteria>

<output>
After completion, create `.planning/phases/06-publishing-ads/06-publishing-ads-02-SUMMARY.md`
</output>
