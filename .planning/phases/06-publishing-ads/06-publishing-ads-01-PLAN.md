---
phase: 06-publishing-ads
plan: '01'
type: tdd
wave: 1
depends_on: []
files_modified:
  - src/kdp-connector/index.ts
  - src/kdp-connector/browser.ts
  - src/kdp-connector/form-filler.ts
  - src/kdp-connector/file-uploader.ts
  - src/kdp-connector/scheduler.ts
  - src/kdp-connector/retry.ts
  - src/kdp-connector/types.ts
  - src/agents/kdp-connector-agent.ts
  - tests/kdp-connector/browser.test.ts
  - tests/kdp-connector/form-filler.test.ts
  - tests/kdp-connector/file-uploader.test.ts
  - tests/kdp-connector/scheduler.test.ts
  - tests/kdp-connector/retry.test.ts
autonomous: false
requirements:
  - KDP-01
  - KDP-02
  - KDP-03
  - KDP-04
  - KDP-05
user_setup:
  - service: KDP
    why: KDP has no official API — browser login required
    env_vars:
      - name: KDP_EMAIL
        source: "Your KDP account email"
      - name: KDP_PASSWORD
        source: "Your KDP account password"
    notes:
      - "Run browser automation in headed mode (headless: false) for best results"
      - "KDP credentials stored in .env — never commit"
      - "Test with 1 book first before batch upload"

must_haves:
  truths:
    - "Browser automation completes KDP book submission without manual form filling"
    - "Form fields populate correctly via CDP (not standard .fill()/.type())"
    - "PDF and cover upload with processing status verification"
    - "Upload rhythm respects max 3 books/day cap with random jitter"
    - "Transient upload failures retry with exponential backoff"
  artifacts:
    - path: src/kdp-connector/index.ts
      provides: Main entry point, BaseAgent integration
      min_lines: 30
    - path: src/kdp-connector/browser.ts
      provides: Playwright browser + context management, stealth patches
      exports: createBrowser, createContext, closeBrowser
    - path: src/kdp-connector/form-filler.ts
      provides: CDP-level form field filling (inputs, selects, textareas)
      exports: fillInput, selectOption, fillTextarea
    - path: src/kdp-connector/file-uploader.ts
      provides: CDP file upload via DataTransfer API
      exports: uploadManuscript, uploadCover
    - path: src/kdp-connector/scheduler.ts
      provides: Upload rhythm enforcement (max 3/day, jitter)
      exports: scheduleUpload, getUploadStatus
    - path: src/kdp-connector/retry.ts
      provides: Exponential backoff retry logic
      exports: withRetry, RetryConfig
    - path: src/kdp-connector/types.ts
      provides: TypeScript types (BookData, KDPConfig, etc.)
      exports: BookData, KDPConfig, UploadResult
  key_links:
    - from: src/kdp-connector/browser.ts
      to: src/kdp-connector/form-filler.ts
      via: page context passed as argument
      pattern: async function.*page: Page
    - from: src/kdp-connector/index.ts
      to: src/kdp-connector/scheduler.ts
      via: scheduleUpload called from orchestrator
      pattern: scheduleUpload\\(book\\)
    - from: src/kdp-connector/index.ts
      to: src/kdp-connector/retry.ts
      via: withRetry wrapping upload operations
      pattern: withRetry\\(uploadToKDP
---

<objective>
Automate book publishing to Amazon KDP via browser automation. KDP has no official API so Playwright with CDP-level DOM manipulation is required. This plan covers KDP-01 through KDP-05: browser setup, CDP form filling, file upload, upload rhythm scheduling, and retry logic.
Purpose: Enables Phase 8 Master Orchestrator to publish books automatically. Without this, the pipeline ends at Quality Reviewer.
Output: Working KDP Connector that accepts a BookData object and publishes to KDP with retry and rate limiting.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/REQUIREMENTS.md (KDP-01..KDP-05)
@.planning/phases/06-publishing-ads/06-publishing-ads-RESEARCH.md (Patterns 1-5)
@package.json (vitest, playwright deps)
</context>

<interfaces>
<!-- Key types and contracts the executor needs. Extracted from codebase. -->

From src/kdp-connector/types.ts (to be created):
```typescript
export interface BookData {
  title: string;
  subtitle: string;
  description: string;
  manuscriptPath: string;
  coverPath: string;
  price: number;
  categories: string[];
  keywords: string[];
  aiDisclosure: boolean; // Amazon 2025+ policy: must be true
}

export interface KDPConfig {
  email: string;
  password: string;
  region: 'en_US' | 'en_GB' | 'de';
  headless: boolean;
}

export interface UploadResult {
  success: boolean;
  bookUrl?: string;
  error?: string;
  uploadAttempts: number;
}
```

From RESEARCH.md Pattern 4 (Scheduler):
```typescript
// Max 3 books/day, random jitter 30-120 min between uploads
interface UploadSchedule {
  queue: BookData[];
  lastUpload: Date | null;
  todayCount: number;
}
const MAX_PER_DAY = 3;
const MIN_HOUR_GAP = 2;
const RANDOM_JITTER_MIN = 30;
const RANDOM_JITTER_MAX = 120;
```

From RESEARCH.md Pattern 5 (Retry):
```typescript
interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}
// Default: maxAttempts=3, initialDelayMs=5000, maxDelayMs=300000, backoffMultiplier=2
```
</interfaces>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: KDP Connector — types, browser, retry (TDD)</name>
  <files>src/kdp-connector/types.ts, src/kdp-connector/browser.ts, src/kdp-connector/retry.ts</files>
  <behavior>
    - Test 1 (types): BookData fields required — title, manuscriptPath, coverPath, categories, keywords, aiDisclosure
    - Test 2 (browser): createFreshContext() returns browser + page; stealth patches navigator.webdriver to undefined
    - Test 3 (browser): createBrowser() launches chromium with headless config and args to disable AutomationControlled
    - Test 4 (retry): withRetry() catches errors, retries up to maxAttempts, delay grows exponentially (×2), adds ±25% jitter
    - Test 5 (retry): withRetry() throws final error after maxAttempts exhausted; returns result on success
  </behavior>
  <action>
    **Wave 0 — Create test scaffold first:**

    ```bash
    mkdir -p tests/kdp-connector tests/shared
    ```

    Create `tests/kdp-connector/browser.test.ts`:
    - Test `createFreshContext()` returns `{ browser, context, page }` (mock page)
    - Test stealth patch sets `navigator.webdriver` to undefined via `addInitScript`
    - Test `createBrowser()` accepts `{ headless: false }` config and passes to chromium.launch()

    Create `tests/kdp-connector/retry.test.ts`:
    - Test `withRetry()` succeeds on first try (no retries)
    - Test `withRetry()` retries on failure (3 total attempts)
    - Test delay grows exponentially: attempt 2 > attempt 1, attempt 3 > attempt 2
    - Test throws after maxAttempts with error message including last error

    Create `src/kdp-connector/types.ts`:
    - Export `BookData`, `KDPConfig`, `UploadResult`, `KDPUploadOptions`, `UploadStatus`

    Create `src/kdp-connector/browser.ts`:
    - `createBrowser()` — launch chromium with required args: `--disable-blink-features=AutomationControlled`, `--disable-infobars`
    - `createFreshContext()` — fresh context per upload with viewport 1920×1080, realistic UA, stealth init script
    - `createPage()` — create new page in context
    - `closeBrowser()` — clean shutdown

    Create `src/kdp-connector/retry.ts`:
    - `withRetry<T>()` — exponential backoff with jitter, accepts operation factory
    - `RetryConfig` interface with defaults
    - Use `pino` logger for retry attempts (inherited from Phase 1)

    Run tests: `npx vitest run tests/kdp-connector/browser.test.ts tests/kdp-connector/retry.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/kdp-connector/browser.test.ts tests/kdp-connector/retry.test.ts --bail 1</automated>
  </verify>
  <done>All browser + retry tests pass; types exported from types.ts</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: KDP Connector — form-filler + file-uploader (TDD)</name>
  <files>src/kdp-connector/form-filler.ts, src/kdp-connector/file-uploader.ts</files>
  <behavior>
    - Test 1 (form-filler): fillInput() dispatches 'input' + 'change' events on target element; value is set correctly
    - Test 2 (form-filler): selectOption() sets select value and dispatches 'change' event
    - Test 3 (form-filler): fillTextarea() sets textarea value and dispatches events
    - Test 4 (file-uploader): uploadManuscript() dispatches DataTransfer with file and 'change' event
    - Test 5 (file-uploader): uploadCover() dispatches DataTransfer with cover image and 'change' event
    - Test 6 (file-uploader): Both upload functions call page.evaluate() with correct file path
  </behavior>
  <action>
    **Wave 0 — Create test scaffold:**

    Create `tests/kdp-connector/form-filler.test.ts`:
    - Mock `page.evaluate()` that captures dispatched events
    - Test `fillInput('#title', 'My Book')` — input element receives value + input + change events
    - Test `selectOption('#category', 'journals')` — select element receives value + change event
    - Test `fillTextarea('#description', 'desc text')` — textarea receives value + input + change events

    Create `tests/kdp-connector/file-uploader.test.ts`:
    - Mock page with `evaluate()` and `waitForFunction()`
    - Test `uploadManuscript(page, '/path/to/book.pdf')` — dispatches DataTransfer with file
    - Test `uploadCover(page, '/path/to/cover.jpg')` — dispatches DataTransfer with image
    - Test both wait for processing status "COMPLETED"

    Create `src/kdp-connector/form-filler.ts`:
    - `fillInput(page, selector, value)` — CDP evaluate to set .value + dispatch 'input' + 'change'
    - `selectOption(page, selector, value)` — CDP evaluate to set .value + dispatch 'change'
    - `fillTextarea(page, selector, value)` — CDP evaluate to set .value + dispatch 'input' + 'change'
    - All use `page.evaluate()` with JS event dispatching — NOT `page.fill()` or `page.type()`

    Create `src/kdp-connector/file-uploader.ts`:
    - `uploadManuscript(page, filePath)` — DataTransfer API via evaluate, wait for COMPLETED status (10 min timeout)
    - `uploadCover(page, filePath)` — DataTransfer API via evaluate, wait for COMPLETED status
    - Both use absolute paths resolved via `path.resolve()`

    Run tests: `npx vitest run tests/kdp-connector/form-filler.test.ts tests/kdp-connector/file-uploader.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/kdp-connector/form-filler.test.ts tests/kdp-connector/file-uploader.test.ts --bail 1</automated>
  </verify>
  <done>All form-filler + file-uploader tests pass</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: KDP Connector — scheduler + main agent (TDD)</name>
  <files>src/kdp-connector/scheduler.ts, src/kdp-connector/index.ts, src/agents/kdp-connector-agent.ts</files>
  <behavior>
    - Test 1 (scheduler): scheduleUpload() respects MAX_PER_DAY=3 limit — queues to tomorrow if exceeded
    - Test 2 (scheduler): scheduleUpload() enforces MIN_HOUR_GAP=2 hours between uploads
    - Test 3 (scheduler): scheduleUpload() adds random jitter (30-120 min) before upload
    - Test 4 (scheduler): getUploadStatus() returns todayCount, lastUpload, queue length
    - Test 5 (main): KDPConnectorAgent.run() calls uploadBook with BookData and returns UploadResult
    - Test 6 (main): KDPConnectorAgent extends BaseAgent (lifecycle: init → run → cleanup)
  </behavior>
  <action>
    **Wave 0 — Create test scaffold:**

    Create `tests/kdp-connector/scheduler.test.ts`:
    - Mock schedule storage (in-memory JSON or temp file)
    - Test queue respects max 3/day — 4th upload returns queued status
    - Test minimum 2-hour gap — upload within 2 hours of last returns wait time
    - Test jitter is within [30, 120] minute range
    - Test `getUploadStatus()` returns correct counts

    Create `src/kdp-connector/scheduler.ts`:
    - `scheduleUpload(book: BookData)` — load schedule, check daily limit, check gap, add jitter, execute upload, update schedule
    - `getUploadStatus()` — return { todayCount, lastUpload, queuedCount }
    - `queueForTomorrow()` — add to queue for next day
    - Persist schedule to `.kdp/schedule.json` (create .kdp/ dir)
    - Reset counter at midnight via `node-cron`

    Create `src/kdp-connector/index.ts` (main entry point):
    - `uploadToKDP(book: BookData, config: KDPConfig): Promise<UploadResult>` — orchestrates full flow
    - Login → fill forms (via form-filler) → upload files (via file-uploader) → set pricing → AI disclosure → submit
    - Wrapped in `withRetry()` from retry.ts
    - Returns UploadResult with bookUrl on success

    Create `src/agents/kdp-connector-agent.ts`:
    - Extends `BaseAgent` (from Phase 1 FND-01)
    - Input: `BookData`, Output: `UploadResult`
    - Lifecycle: init (load credentials) → run (call uploadToKDP) → cleanup (close browser)
    - Reads from `ProductContext` (Phase 1 FND-05)

    Run tests: `npx vitest run tests/kdp-connector/scheduler.test.ts --bail 1`
  </action>
  <verify>
    <automated>npx vitest run tests/kdp-connector --bail 1</automated>
  </verify>
  <done>KDP Connector complete: agent runs end-to-end publish flow with rhythm + retry</done>
</task>

</tasks>

<verification>
- All 6 task tests pass: browser.test.ts, retry.test.ts, form-filler.test.ts, file-uploader.test.ts, scheduler.test.ts
- Full suite: `npx vitest run tests/kdp-connector --bail 1`
- Type exports verified: BookData, KDPConfig, UploadResult
- Agent extends BaseAgent (import verified)
- Scheduler persists to .kdp/schedule.json (manual check after first run)
</verification>

<success_criteria>
1. `npx vitest run tests/kdp-connector --bail 1` — all tests pass
2. KDPConnectorAgent extends BaseAgent with init → run → cleanup lifecycle
3. Form filling uses `page.evaluate()` CDP (NOT `page.fill()` or `page.type()`)
4. File upload uses DataTransfer API via CDP
5. Scheduler enforces max 3 books/day with random 30-120 min jitter
6. Retry logic with exponential backoff catches transient failures
7. UploadResult returned with success/error status and attempt count
</success_criteria>

<output>
After completion, create `.planning/phases/06-publishing-ads/06-publishing-ads-01-SUMMARY.md`
</output>
