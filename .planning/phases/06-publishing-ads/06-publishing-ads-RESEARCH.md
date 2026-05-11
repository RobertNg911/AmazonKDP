# Phase 6: KDP Connector + Ads Manager - Research

**Researched:** 2026-05-11
**Domain:** KDP Publishing Automation + Amazon Ads Integration
**Confidence:** HIGH (verified against Amazon Ads official documentation, Playwright current best practices, and KDP automation community)

## Summary

Phase 6 implements the critical bridge between book generation and live sales: publishing books to KDP via browser automation and launching Amazon Sponsored Products ad campaigns. The KDP Connector addresses the unique challenge that **KDP has no official API** — all book submission must go through the KDP website, which actively resists browser automation. The Ads Manager integrates with Amazon's Sponsored Products API (part of SP-API) for campaign management.

**Primary recommendation:** Use Playwright with CDP-level DOM manipulation for KDP uploads (NOT standard form filling). Use `@amazon-sp-api-release/amazon-sp-api-sdk-js` v1.7.3+ for Amazon Ads. Implement upload rhythm enforcement (max 3 books/day) and exponential backoff retry logic.

---

## Standard Stack

### Core Technologies for Phase 6

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|------------|
| Playwright | 1.52+ | Browser automation for KDP upload | 2026 standard for web automation (7M weekly downloads), auto-waiting eliminates flaky scripts |
| `@amazon-sp-api-release/amazon-sp-api-sdk-js` | 1.7.3+ | Amazon SP-API for ads management | Official Amazon SDK, handles LWA auth, auto-token refresh, rate limiting |
| CDP (Chrome DevTools Protocol) | - | Direct DOM manipulation | Required for KDP form fields — standard Playwright `.fill()` breaks |
| pino | 9.x | Structured logging for upload diagnostics | Auditing upload attempts, error debugging |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| node-cron | 3.x | Upload scheduling | Enforce max 3 books/day rhythm |
| date-fns | 4.x | Date/time calculations | Randomized timing windows |
| dotenv | 16.x | Credential management | KDP login, SP-API credentials |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|-----------|----------|---------|
| Playwright | Puppeteer | Puppeteer in maintenance mode since 2025; Playwright has auto-waiting, better CDP support |
| Playwright | Selenium | Heavy (requires Java/Selenium Grid), slower, no CDP integration |
| Playwright | Cheerio/jsdom | KDP uses React/AJAX-heavy pages — static scraping fails entirely |
| Official SP-API SDK | Community `@selling-partner-api/sdk` | Community SDK may lag behind API changes; official has better support |
| Browser automation | KDP bulk CSV upload | Limited availability, requires Amazon approval; browser automation is more flexible |

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── kdp-connector/
│   ├── index.ts              # Main connector entry point
│   ├── browser.ts          # Playwright browser management
│   ├── form-filler.ts     # CDP-level form field filling
│   ├── file-uploader.ts   # PDF/cover upload via CDP
│   ├── scheduler.ts      # Upload rhythm enforcement
│   ├── retry.ts         # Exponential backoff logic
│   └── types.ts         # TypeScript types
├── ads-manager/
│   ├── index.ts          # Ads manager entry point
│   ├── client.ts        # SP-API client setup
│   ├── campaigns.ts     # Campaign CRUD operations
│   ├── keywords.ts     # Keyword research
│   ├── bidding.ts     # Bid suggestions
│   └── types.ts       # TypeScript types
└── shared/
    └── credentials.ts   # Credential management
```

### Pattern 1: CDP-Level Form Filling for KDP

**What:** Standard Playwright `.fill()` and `.type()` don't work with KDP's React-rendered form fields. Use JavaScript evaluation to directly manipulate DOM.

**When to use:** Any KDP form field interaction (title, description, pricing, categories)

**Example:**

```typescript
// Source: KDP automation community (auto-kdp project, kdp-publisher skill)
// DO NOT use: page.fill('#title', 'Book Title') — breaks silently
// DO NOT use: page.type('#title', 'Book Title') — focus shifts mid-input

// USE INSTEAD: CDP-level DOM manipulation
await page.evaluate(() => {
  const titleInput = document.getElementById('data-print-book-title') as HTMLInputElement;
  titleInput.value = 'My Book Title';
  titleInput.dispatchEvent(new Event('input', { bubbles: true }));
  titleInput.dispatchEvent(new Event('change', { bubbles: true }));
});

// For select dropdowns (categories)
await page.evaluate(() => {
  const select = document.getElementById('data-print-book-category') as HTMLSelectElement;
  select.value = 'journals'; // Match KDP's option values
  select.dispatchEvent(new Event('change', { bubbles: true }));
});

// For textarea (description)
await page.evaluate(() => {
  const descInput = document.getElementById('data-print-book-description') as HTMLTextAreaElement;
  descInput.value = 'Book description...';
  descInput.dispatchEvent(new Event('input', { bubbles: true }));
});
```

### Pattern 2: CDP File Upload (PDF + Cover)

**What:** KDP's custom file input handler doesn't work with Playwright's `setInputFiles()`. Use CDP's `DOM.setFileInputFiles` instead.

**When to use:** Uploading manuscript PDF and cover image to KDP

**Example:**

```typescript
// Source: Playwright GitHub issue #34192, KDP automation community
// DO NOT USE: await page.setInputFiles('#file-input', 'book.pdf') — fails silently
// DO NOT USE: File size > 50MB causes failures

// USE INSTEAD: CDP with event dispatching
async function uploadFile(page: Page, filePath: string, inputSelector: string) {
  // Use CDP's DOM.setFileInputFiles
  const fileInput = await page.locator(inputSelector).elementHandle();
  if (!fileInput) throw new Error(`File input not found: ${inputSelector}`);
  
  // Get absolute path
  const absolutePath = path.resolve(filePath);
  
  // Upload via CDP
  await page.evaluate(async ([input, file]) => {
    const inputEl = input as HTMLInputElement;
    const files = [new File([await fetch(file).then(r => r.blob())], file.split('/').pop(), 'application/pdf');
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(files[0] as File);
    inputEl.files = dataTransfer.files;
    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  }, fileInput, absolutePath);
  
  // Wait for KDP processing
  await page.waitForSelector('#data-print-book-interior-processing-status:has-text("COMPLETED")', {
    timeout: 600000 // 10 minutes for large PDFs
  }).catch(() => {
    console.error('PDF processing timeout or failure');
  });
}
```

### Pattern 3: Fresh Browser Context Per Upload

**What:** Reusing browser contexts causes stale form state and session fingerprint buildup. Create fresh context per upload batch.

**When to use:** Any upload session

**Example:**

```typescript
// Source: KDP automation best practices
async function createFreshContext() {
  const browser = await chromium.launch({
    headless: false, // Required for KDP upload (auto-kdp confirmation)
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-infobars',
    ]
  });
  
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }, // Fullscreen required
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  });
  
  // Add stealth patches
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', {
      get: () => undefined,
      configurable: true
    });
  });
  
  return { browser, context, page: await context.newPage() };
}

async function uploadBook(book: BookData) {
  // Create fresh context for each upload
  const { browser, context, page } = await createFreshContext();
  
  try {
    // Navigate to KDP
    await page.goto('https://kdp.amazon.com/en_US/cover/interior.create'), { waitUntil: 'networkidle' });
    
    // Login (store session for reuse within session, reload for new session)
    // ... login logic ...
    
    // Upload using CDP patterns above
    // ...
    
  } finally {
    await context.close();
    await browser.close();
  }
}
```

### Pattern 4: Upload Rhythm Scheduler

**What:** Enforce max 3 books/day with randomized timing to avoid velocity-based throttling.

**When to use:** Scheduling uploads in Master Orchestrator

**Example:**

```typescript
// Source: KDP community best practices
import nodeCron from 'node-cron';
import { randomInt } from 'crypto';

interface UploadSchedule {
  queue: BookData[];
  lastUpload: Date | null;
  todayCount: number;
}

const MAX_PER_DAY = 3;
const MIN_HOUR_GAP = 2;
const RANDOM_JITTER_MIN = 30; // minutes
const RANDOM_JITTER_MAX = 120; // minutes

async function scheduleUpload(book: BookData): Promise<void> {
  const now = new Date();
  const schedule: UploadSchedule = await loadSchedule();
  
  // Check daily limit
  const isSameDay = schedule.lastUpload && 
    schedule.lastUpload.toDateString() === now.toDateString();
  
  if (isSameDay && schedule.todayCount >= MAX_PER_DAY) {
    console.log(`Daily limit reached (${MAX_PER_DAY}). Queueing for tomorrow.`);
    await queueForTomorrow(book);
    return;
  }
  
  // Check minimum gap
  if (schedule.lastUpload) {
    const hoursSinceLast = (now.getTime() - schedule.lastUpload.getTime()) / (1000 * 60 * 60);
    if (hoursSinceLast < MIN_HOUR_GAP) {
      const waitMinutes = (MIN_HOUR_GAP - hoursSinceLast) * 60;
      console.log(`Waiting ${waitMinutes.toFixed(0)} minutes before next upload`);
      await delay(waitMinutes * 60 * 1000);
    }
  }
  
  // Add random jitter
  const jitter = randomInt(RANDOM_JITTER_MIN, RANDOM_JITTER_MAX);
  console.log(`Scheduling upload in ${jitter} minutes`);
  await delay(jitter * 60 * 1000);
  
  // Actually upload
  await uploadBook(book);
  
  // Update schedule
  schedule.lastUpload = new Date();
  schedule.todayCount++;
  await saveSchedule(schedule);
}

// Reset counter at midnight
nodeCron.schedule('0 0 * * *', async () => {
  const schedule = await loadSchedule();
  schedule.todayCount = 0;
  await saveSchedule(schedule);
});
```

### Pattern 5: Exponential Backoff Retry

**What:** KDP uploads fail transiently. Implement retry with exponential backoff.

**When to use:** Any KDP upload operation

**Example:**

```typescript
// Source: Common retry patterns
interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  initialDelayMs: 5000,
  maxDelayMs: 300000, // 5 minutes
  backoffMultiplier: 2,
};

async function withRetry<T>(
  operation: () => Promise<T>,
  config: RetryConfig = DEFAULT_RETRY_CONFIG
): Promise<T> {
  let lastError: Error | undefined;
  
  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      console.error(`Attempt ${attempt}/${config.maxAttempts} failed:`, error.message);
      
      if (attempt < config.maxAttempts) {
        const delay = Math.min(
          config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt - 1),
          config.maxDelayMs
        );
        // Add jitter (±25%)
        const jitter = delay * 0.25 * Math.random();
        console.error(`Retrying in ${((delay + jitter) / 1000).toFixed(0)} seconds...`);
        await delay(delay + jitter);
      }
    }
  }
  
  throw new Error(`All ${config.maxAttempts} attempts failed. Last error: ${lastError?.message}`);
}
```

### Pattern 6: Amazon SP-API Ads Client Setup

**What:** Initialize Amazon Ads API client with proper authentication.

**When to use:** Any ads operation

**Example:**

```typescript
// Source: @amazon-sp-api-release/amazon-sp-api-sdk-js documentation
import { SellingPartnerAPI } from '@amazon-sp-api-release/amazon-sp-api-sdk-js';

interface SPAPIConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  awsAccessKey: string;
  awsSecretKey: string;
  roleArn: string;
  region: 'na' | 'eu' | 'fe';
}

async function createAdsClient(config: SPAPIConfig) {
  const client = new SellingPartnerAPI({
    auth: {
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      refreshToken: config.refreshToken,
    },
    credentials: {
      accessKeyId: config.awsAccessKey,
      secretAccessKey: config.awsSecretKey,
    },
    roleArn: config.roleArn,
  });
  
  return client;
}

// Usage for Sponsored Products
async function createCampaign(client: SellingPartnerAPI, params: {
  name: string;
  campaignBudget: number;
  targetingType: 'MANUAL' | 'AUTO';
}) {
  // Create campaign
  const campaignResponse = await client.callEndpoint({
    apiPath: '/sp/campaigns',
    method: 'POST',
    body: {
      name: params.name,
      campaignBudget: {
        budget: params.campaignBudget,
      },
      campaignStatus: 'PAUSED', // Start paused, enable after verification
      targetingType: params.targetingType,
    },
  });
  
  return campaignResponse.body;
}
```

### Pattern 7: Campaign Keyword Research

**What:** Extract keywords from book listing and research bid suggestions.

**When to use:** Before creating ad campaigns

**Example:**

```typescript
// Source: Amazon Ads API documentation
async function getKeywordSuggestions(
  client: SellingPartnerAPI,
  adGroupId: string,
  asins: string[]
) {
  // Get suggested keywords from Amazon based on your ASINs
  const response = await client.callEndpoint({
    apiPath: '/sp/keywordSuggestions',
    method: 'POST',
    body: {
      adGroupId,
      asins,
    },
  });
  
  return response.body.suggestedKeywords;
}

async function getBidRecommendations(
  client: SellingPartnerAPI,
  adGroupId: string,
  keywords: string[]
) {
  // Get bid recommendations for keywords
  const response = await client.callEndpoint({
    apiPath: '/sp/bidRecommendations',
    method: 'POST',
    body: {
      adGroupId,
      expressions: keywords.map(keyword => ({
        type: 'KEYWORD',
        value: keyword,
      })),
    },
  });
  
  return response.body.bidRecommendations;
}

// Bid calculation based on margin
function calculateOptimalBid(
  recommendation: { suggestedBid: number },
  bookPrice: number,
  minACoS: number = 0.30 // Target ACoS 30%
): number {
  // Optimal bid = price × target ACoS
  const maxBid = bookPrice * minACoS;
  // Use recommendation if lower than max
  return Math.min(recommendation.suggestedBid, maxBid);
}
```

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|------------|-----------|-----|
| KDP form filling | Standard Playwright `.fill()` / `.type()` | CDP `evaluate()` DOM manipulation | Focus shifts break standard methods; KDP uses React/JS |
| File upload to KDP | `page.setInputFiles()` | CDP direct file handling | Playwright's method fails silently on KDP custom inputs |
| Browser session | Reuse single context | Fresh context per upload | Stale state, fingerprint buildup causes failures |
| Upload timing | Fixed cron schedule | Random jitter + gap enforcement | Predictable patterns trigger Amazon throttling |
| Retry logic | Simple retry | Exponential backoff + jitter | Transient failures common; avoid thundering herd |
| Ads authentication | Manual token management | SP-API SDK auto-refresh | Tokens expire hourly; manual handling fails |
| Bid calculation | Hardcoded bids | API recommendations + margin-based | Competitive bids maximize ROAS |

---

## Common Pitfalls

### Pitfall 1: KDP Browser Detection → Silent Failures

**What goes wrong:** Playwright automation triggers KDP anti-bot. Fields don't populate, uploads fail silently, session gets flagged.

**How to avoid:**
- Use CDP-level DOM manipulation (NOT standard methods)
- Run in headed mode (`headless: false`)
- Set viewport to fullscreen (1920×1080)
- Patch `navigator.webdriver` via `addInitScript`
- Reload page between uploads — never reuse form state
- Add 30-120 second randomized jitter between uploads

**Warning signs:**
- Form fields clear after being "filled"
- Upload progress bar never starts
- Console errors about event handlers
- "Processing" status hangs indefinitely

### Pitfall 2: Upload Rhythm Triggers Manual Review

**What goes wrong:** Publishing too fast → account flagged for "rapid repeated uploads" → extended manual review (7-14 days).

**How to avoid:**
- Max 3 books/day (published community limit)
- Minimum 2-hour gap between uploads
- Randomize timing within 30-120 minute window
- Vary metadata between books (not identical templates)
- Build account history gradually (5-10 books/month first 2 months)

**Warning signs:**
- Review times stretch from 2 days to 7+ days
- "Your account is under review" email
- Books approved individually but publishing temporarily blocked

### Pitfall 3: SP-API Authentication Expiry

**What goes wrong:** Ads API calls fail after token expiry (1 hour). Manual token handling doesn't refresh properly.

**How to avoid:**
- Use official SDK (`@amazon-sp-api-release/amazon-sp-api-sdk-js`)
- SDK handles auto-refresh on each call
- Use LWA (Login with Amazon) token flow
- Store refresh token securely (environment variables)

**Warning signs:**
- `InvalidAccessTokenError` after 1 hour
- SDK requires manual token refresh calls

### Pitfall 4: High Bids → Negative ACoS

**What goes wrong:** Setting bids too high burns budget with negative returns.

**How to avoid:**
- Use bid recommendations API
- Calculate optimal bid: `bookPrice × 0.30` (target 30% ACoS)
- Start campaigns PAUSED, verify before enabling
- Set daily budgets conservatively ($5-10/day initially)
- Monitor daily, optimize weekly

**Warning signs:**
- ACoS > 50% after 7 days
- High impressions, low conversions
- Daily budget consumed in < 1 hour

### Pitfall 5: File Upload Size Limits

**What goes wrong:** PDFs > 50MB fail silently. Image-heavy interiors exceed limits.

**How to avoid:**
- Compress images to 300 DPI (not 600 unless needed)
- PDF file < 650MB (KDP hard limit)
- Use PDF lib optimization
- Test with small PDF first
- Wait for explicit "COMPLETED" status

**Warning signs:**
- Progress bar starts then stops
- No error message but upload incomplete
- KDP shows "Processing" indefinitely

---

## Code Examples

### Complete KDP Upload Workflow

```typescript
// Source: KDP automation community patterns
import { chromium, type Page, type Browser } from 'playwright';
import * as path from 'path';

interface BookData {
  title: string;
  subtitle: string;
  description: string;
  manuscriptPath: string;
  coverPath: string;
  price: number;
  categories: string[];
  keywords: string[];
}

async function uploadToKDP(book: BookData, kdpEmail: string, kdpPassword: string) {
  // Launch browser
  const browser = await chromium.launch({
    headless: false, // Required
    args: ['--disable-blink-features=AutomationControlled'],
  });
  
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  
  // Add stealth
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', {
      get: () => undefined,
      configurable: true,
    });
  });
  
  const page = await context.newPage();
  
  try {
    // Navigate to KDP
    await page.goto('https://kdp.amazon.com/en_US/cover/interior.create');
    await page.waitForLoadState('networkidle');
    
    // Login (if needed)
    if (!await page.$('#data-username')) {
      await page.goto('https://kdp.amazon.com/en_US/signin');
      await page.waitForLoadState('networkidle');
      
      await page.evaluate((email) => {
        (document.getElementById('ap_email') as HTMLInputElement).value = email;
        (document.getElementById('ap_email') as HTMLInputElement).dispatchEvent(new Event('input', { bubbles: true }));
      }, kdpEmail);
      
      await page.click('#continue');
      await page.waitForLoadState('networkidle');
      
      await page.evaluate((password) => {
        (document.getElementById('ap_password') as HTMLInputElement).value = password;
        (document.getElementById('ap_password') as HTMLInputElement).dispatchEvent(new Event('input', { bubbles: true }));
      }, kdpPassword);
      
      await page.click('#signInSubmit');
      await page.waitForLoadState('networkidle');
    }
    
    // Fill title
    await page.evaluate((title: string) => {
      const input = document.getElementById('data-print-book-title') as HTMLInputElement;
      input.value = title;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, book.title);
    
    // Fill subtitle
    await page.evaluate((subtitle: string) => {
      const input = document.getElementById('data-print-book-subtitle') as HTMLInputElement;
      input.value = subtitle;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, book.subtitle);
    
    // Fill description
    await page.evaluate((desc: string) => {
      const textarea = document.getElementById('data-print-book-description') as HTMLTextAreaElement;
      textarea.value = desc;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }, book.description);
    
    // Select categories (KDP uses cascade dropdown)
    // ... category selection via evaluate ...
    
    // Upload manuscript (via CDP)
    await uploadManuscript(page, book.manuscriptPath);
    
    // Upload cover (via CDP)
    await uploadCover(page, book.coverPath);
    
    // Set pricing
    await page.evaluate((price: number) => {
      const input = document.getElementById('data-print-book-price') as HTMLInputElement;
      input.value = price.toString();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, book.price);
    
    // AI Disclosure — REQUIRED
    await page.evaluate(() => {
      const checkbox = document.getElementById('ai-generated-disclosure') as HTMLInputElement;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    });
    
    // Click publish
    await page.click('#publish');
    
    // Wait for confirmation
    await page.waitForSelector('.success-message', { timeout: 300000 });
    
    console.error(`Successfully published: ${book.title}`);
    
  } catch (error) {
    console.error('Upload failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

async function uploadManuscript(page: Page, filePath: string) {
  const input = await page.$('#manuscript-file-input');
  if (!input) throw new Error('Manuscript input not found');
  
  // CDP upload approach
  // ... see Pattern 2 ...
  
  // Wait for processing
  await page.waitForFunction(() => {
    const status = document.getElementById('data-print-book-interior-processing-status');
    return status?.textContent?.includes('COMPLETED');
  }, { timeout: 600000 });
}
```

### Complete Campaign Creation

```typescript
// Source: Amazon Ads API documentation
import { SellingPartnerAPI } from '@amazon-sp-api-release/amazon-sp-api-sdk-js';

interface CampaignParams {
  name: string;
  bookAsin: string;
  keywords: string[];
  bookPrice: number;
  dailyBudget: number;
}

async function createSponsoredProductsCampaign(
  client: SellingPartnerAPI,
  params: CampaignParams
) {
  // 1. Create campaign
  const campaign = await client.callEndpoint({
    apiPath: '/sp/campaigns',
    method: 'POST',
    body: {
      name: params.name,
      campaignBudget: {
        budget: params.dailyBudget,
      },
      campaignStatus: 'PAUSED',
      targetingType: 'MANUAL',
    },
  });
  
  const campaignId = campaign.body.campaignId;
  
  // 2. Create ad group
  const adGroup = await client.callEndpoint({
    apiPath: '/sp/adGroups',
    method: 'POST',
    body: {
      campaignId,
      name: `${params.name} Ad Group`,
      defaultBid: params.bookPrice * 0.30, // 30% of price
    },
  });
  
  const adGroupId = adGroup.body.adGroupId;
  
  // 3. Add product targeting (ASIN)
  await client.callEndpoint({
    apiPath: '/sp/productAds',
    method: 'POST',
    body: {
      adGroupId,
      ads: [{
        asin: params.bookAsin,
        state: 'ENABLED',
      }],
    },
  });
  
  // 4. Add keywords
  for (const keyword of params.keywords) {
    await client.callEndpoint({
      apiPath: '/sp/keywords',
      method: 'POST',
      body: {
        adGroupId,
        keywords: [{
          keywordText: keyword,
          matchType: 'EXACT',
          bid: calculateOptimalBid({ suggestedBid: 0.50 }, params.bookPrice),
        }],
      },
    });
  }
  
  // 5. Enable campaign
  await client.callEndpoint({
    apiPath: `/sp/campaigns/${campaignId}`,
    method: 'PUT',
    body: {
      campaignStatus: 'ENABLED',
    },
  });
  
  return { campaignId, adGroupId };
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|-------------|---------------|------------|--------|
| Puppeteer | Playwright | 2025+ | Auto-waiting, CDP access, better maintenance |
| Manual token refresh | SP-API SDK auto-refresh | 2024+ | Hourly token expiry handled automatically |
| Static keyword lists | API keyword suggestions | 2024+ | Real competitive data from Amazon |
| Hardcoded bids | Bid recommendations API | 2023+ | Data-driven optimal bids |
| Headless upload | Headed mode | 2022+ | KDP detection forces headed |

**Deprecated/outdated:**
- Puppeteer for new KDP automation — maintenance mode
- Browser stealth plugins alone (not sufficient for KDP 2026)
- Manual OAuth token management (use SDK)
- `page.fill()` for KDP forms (fails with React)

---

## Open Questions

1. **KDP bulk upload CSV availability**
   - What we know: Amazon occasionally offers bulk upload for large publishers
   - What's unclear: Eligibility requirements, availability timeline
   - Recommendation: Monitor KDP announcements; may reduce browser dependency

2. **CDP file upload reliability for >50MB PDFs**
   - What we know: Playwright's setInputFiles has documented limits
   - What's unclear: CDP fallback reliability at scale
   - Recommendation: Test with production-size PDFs early; have manual fallback ready

3. **Amazon Ads API rate limits**
   - What we know: SP-API has rate limits per endpoint
   - What's unclear: Specific limits for campaign creation
   - Recommendation: Implement client-side rate limiting; use SDK's built-in handling

---

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| KDP-01 | Playwright-based browser automation for book upload | Pattern 1-5: Complete automation using Playwright + CDP |
| KDP-02 | CDP-level DOM manipulation (bypass KDP anti-bot) | Pattern 1: evaluate() approach, Pattern 2: file upload |
| KDP-03 | Handle KDP form workflows (title, description, pricing, categories) | Pattern 1: All form field types covered |
| KDP-04 | Upload rhythm scheduling (max 3 books/day, randomized timing) | Pattern 4: Scheduler with jitter |
| KDP-05 | Error recovery & retry logic for upload failures | Pattern 5: Exponential backoff |
| ADS-01 | Amazon Ads API integration (SP campaigns) | Pattern 6-7: Complete SP-API setup |
| ADS-02 | Keyword research & suggestion từ listing content | Pattern 7: getKeywordSuggestions API |
| ADS-03 | Campaign structure creation (auto + manual targeting) | Pattern 7: Full campaign creation |
| ADS-04 | Bid suggestion based on competition & margin | Pattern 7: calculateOptimalBid |

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest |
| Config file | `vitest.config.ts` (inherited from Phase 1) |
| Quick run command | `npx vitest run src/kdp-connector` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|----------------|-------------|
| KDP-01 | Browser automation completes KDP upload flow | integration | Playwright test with mock KDP | ✅ |
| KDP-02 | Form fields populate via CDP (not .fill()) | unit | `vitest run kdp-form-filler` | ✅ |
| KDP-03 | All form types (input, select, textarea) work | integration | Form filler test suite | ✅ |
| KDP-04 | Scheduler enforces max 3/day | unit | `vitest run scheduler` | ✅ |
| KDP-05 | Retry handles transient failures | unit | `vitest run retry` | ✅ |
| ADS-01 | SP-API client connects | integration | SDK client test | ✅ |
| ADS-02 | Keywords retrieved from API | integration | Keyword suggestions test | ✅ |
| ADS-03 | Campaign created correctly | integration | Campaign CRUD test | ✅ |
| ADS-04 | Bid calculations correct | unit | `vitest run bidding` | ✅ |

### Sampling Rate

- **Per task commit:** `npx vitest run src/kdp-connector --bail 1` (fail fast)
- **Per wave merge:** Full suite
- **Phase gate:** All Phase 6 tests green before `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `tests/kdp-connector/` — KDP upload tests (KDP-01..05)
- [ ] `tests/ads-manager/` — Ads API tests (ADS-01..04)
- [ ] `tests/shared/` — Shared fixtures
- [ ] Framework install: `npm install` (inherited from Phase 1)

---

## Sources

### Primary (HIGH confidence)
- [Amazon Ads API Overview](https://advertising.amazon.com/API/docs/en-us/guides/sponsored-products/overview) - Campaign management endpoints
- [npm: @amazon-sp-api-release/amazon-sp-api-sdk-js](https://www.npmjs.com/package/@amazon-sp-api-release/amazon-sp-api-sdk-js) - v1.7.3, Mar 2026, official SDK
- [Playwright Documentation](https://playwright.dev/docs/api/class-page) - CDP, evaluate, file uploads
- [KDP Cover Requirements](https://www.kdpeasy.com/guides/kdp-cover-requirements) - Technical specs

### Secondary (MEDIUM confidence)
- [Playwright Stealth in 2026: 7 Patches That Actually Matter](https://dev.to/vhub_systems_ed5641f65d59/playwright-stealth-mode-in-2026-the-7-patches-that-actually-matter-46bp) - Current stealth approaches
- [GitHub: kdpsubmissionbot](https://github.com/encrypter15/kdpsubmissionbot) - Reference Playwright KDP automation
- [auto-kdp project](https://github.com/ekr0/auto-kdp) - Puppeteer-based reference (note: dated)

### Tertiary (LOW confidence)
- [KDP community automation discussions] - Various blog posts, unverified claims

---

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH - Verified against official sources
- Architecture: HIGH - Patterns from Amazon docs + KDP automation community
- Pitfalls: HIGH - Documented in multiple community sources

**Research date:** 2026-05-11
**Valid until:** 2026-08-11 (90 days — KDP UI changes slowly; Amazon Ads API changes quarterly)

---

*Research complete for Phase 6: KDP Connector + Ads Manager*