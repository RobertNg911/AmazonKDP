---
phase: 05-cover-listing
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/shared/llm/PollinationsAIClient.ts
  - src/shared/llm/PollinationsAIClient.test.ts
  - src/config/kdp-cover-specs.ts
  - src/config/kdp-cover-specs.test.ts
  - src/agents/CoverDesigner.ts
  - src/agents/CoverDesigner.test.ts
  - src/tools/thumbnail-validator.test.ts
autonomous: true
requirements:
  - CVR-01
  - CVR-02
  - CVR-03
  - CVR-04

must_haves:
  truths:
    - "Cover Designer generates KDP-compliant covers using Pollinations.ai with correct front+spine+back composition"
    - "Spine width calculated correctly from page count and paper type using existing kdp-cover-specs"
    - "Cover title text readable when scaled to 100x150px thumbnail"
    - "Missing Pollinations.ai access fails with clear error — no silent template fallback"
    - "Cover data written to ProductContext for downstream agents"
  artifacts:
    - path: "src/shared/llm/PollinationsAIClient.ts"
      provides: "Pollinations.ai image generation client (free tier)"
      exports: "PollinationsAIClient, PollinationsConfig, PollinationsError, ImageResult"
    - path: "src/agents/CoverDesigner.ts"
      provides: "Cover Designer agent with Sharp-based front+spine+back composition"
      exports: "CoverDesigner, CoverInput, CoverOutput"
    - path: "src/config/kdp-cover-specs.ts"
      provides: "KDP dimension calculations (fix import paths)"
      exports: "calculateCoverDimensions, calculateSpineWidth, KdpCoverSpecs"
  key_links:
    - from: "src/agents/CoverDesigner.ts"
      to: "src/shared/llm/PollinationsAIClient.ts"
      via: "Pollinations.ai image generation"
      pattern: "pollinationsClient\\.generateImage"
    - from: "src/agents/CoverDesigner.ts"
      to: "src/config/kdp-cover-specs.ts"
      via: "dimension and spine calculation"
      pattern: "calculateCoverDimensions|calculateSpineWidth"
    - from: "src/agents/CoverDesigner.ts"
      to: "ProductContext"
      via: "write cover data for downstream agents"
      pattern: "context\\.set\\('cover'"
---

<objective>
Build Cover Designer agent that generates KDP-compliant book covers using **Pollinations.ai** (free tier, no API key), with Sharp-based front+spine+back composition, thumbnail validation, and spine calculation.

Purpose: Replace existing Stability AI integration with Pollinations.ai per CONTEXT.md user decision. Add proper Sharp composition for full cover assembly (front+spine+back). Fix import path bugs in kdp-cover-specs.ts.
Output: PollinationsAIClient, updated CoverDesigner agent, fixed kdp-cover-specs, test files.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/05-cover-listing/05-CONTEXT.md
@.planning/phases/05-cover-listing/05-RESEARCH.md
@.planning/phases/05-cover-listing/05-VALIDATION.md

<interfaces>
Existing types from src/shared/types/cover-types.ts:
```typescript
export interface CoverDimensions {
  frontWidth: number; frontHeight: number; spineWidth: number;
  totalWidth: number; bleed: number; dpi: number;
}
export interface CoverInput {
  nicheId: string; title: string; subtitle?: string; keywords: string[];
  targetAudience: string; bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  pageCount: number; trimSize: string;
  paperType: 'white' | 'cream' | 'premium'; colorScheme?: string;
}
export interface CoverOutput {
  imagePath: string; thumbnailPath: string; dimensions: CoverDimensions;
  spineWidth: number; prompt: string; designStyle: string;
}
export interface ThumbnailValidationResult {
  readable: boolean; titleVisible: boolean; subtitleVisible: boolean;
  confidence: number; issues: string[]; thumbnailPath: string;
}
```

Existing function signatures from src/config/kdp-cover-specs.ts:
```typescript
export function calculateCoverDimensions(trimSize: string, pageCount: number, paperType: PaperType): CoverDimensions;
export function calculateSpineWidth(pageCount: number, paperType: PaperType): number;
export function getCoverPixelDimensions(dimensions: CoverDimensions): { width: number; height: number };
export class KdpCoverSpecs { static calculate(...): CoverDimensions; static calculateSpine(...): number; ... }
```

Design style mapping (from CONTEXT.md — static, no LLM):
- journal → minimalist, activity → playful, planner → professional, coloring → colorful
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Fix kdp-cover-specs import paths and create test scaffold</name>
  <files>src/config/kdp-cover-specs.ts, src/config/kdp-cover-specs.test.ts</files>
  <behavior>
    - Test 1: calculateCoverDimensions returns correct dimensions for 6x9 with 100 pages white paper
    - Test 2: calculateCoverDimensions returns correct dimensions for 8.5x11 with 200 pages cream paper
    - Test 3: calculateSpineWidth returns ~0.25in for 100 pages white (0.0025 × 100 = 0.25in)
    - Test 4: calculateSpineWidth returns ~0.56in for 200 pages cream (0.0028 × 200 = 0.56in)
    - Test 5: calculateSpineWidth clamps to min 0.25in for very low page count
    - Test 6: calculateSpineWidth clamps to max 2.0in for very high page count
    - Test 7: Unknown trim size throws descriptive error
  </behavior>
  <action>
    1. **Fix import paths** in `src/config/kdp-cover-specs.ts`:
       - Change `import { KdpTrimSize, PaperType } from './book-types'` → `import { KdpTrimSize, PaperType } from '../shared/types/book-types'`
       - Change `import { CoverDimensions } from './cover-types'` → `import { CoverDimensions } from '../shared/types/cover-types'`
       - Add explicit `import type { PaperType } from '../shared/types/book-types'` if using PaperType as type

    2. **Create `src/config/kdp-cover-specs.test.ts`** with 7 test cases covering:
       - 6x9 / 100 pages / white paper → verify dimensions
       - 8.5x11 / 200 pages / cream paper → verify dimensions
       - 100 pages white → spine = 0.25in
       - 200 pages cream → spine ≈ 0.56in
       - 10 pages → clamps to min 0.25in
       - 1000 pages → clamps to max 2.0in
       - Invalid trim size → throws error

    3. Use existing KDP_TRIM_SIZES and PAPER_THICKNESS constants from the file — do NOT redefine them.
       Use `import { KDP_TRIM_SIZES, PAPER_THICKNESS, SPINE_LIMITS } from '../config/kdp-cover-specs'` and test against those values.
  </action>
  <verify>
    <automated>npx vitest run src/config/kdp-cover-specs.test.ts</automated>
  </verify>
  <done>kdp-cover-specs imports fixed, all 7 dimension/spine tests pass</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Create PollinationsAIClient for image generation</name>
  <files>src/shared/llm/PollinationsAIClient.ts, src/shared/llm/PollinationsAIClient.test.ts</files>
  <behavior>
    - Test 1: generateImage returns ImageResult with imagePath and seed for valid prompt
    - Test 2: generateImage throws PollinationsError for empty prompt
    - Test 3: generateImage includes expected query params (width, height, seed, model)
    - Test 4: buildCoverPrompt creates prompt with niche keywords, title, design style
    - Test 5: Network failure throws PollinationsError with descriptive message
    - Test 6: Constructor uses defaults when no config provided (free tier, no API key)
  </behavior>
  <action>
    Create `src/shared/llm/PollinationsAIClient.ts`:

    1. **Configuration interface:**
    ```typescript
    export interface PollinationsConfig {
      apiKey?: string;       // Optional — free tier works without key
      baseUrl?: string;      // Default: 'https://image.pollinations.ai'
      defaultModel?: string; // Default: 'flux'
      defaultWidth?: number;  // Default: 1024
      defaultHeight?: number; // Default: 1024
    }
    ```

    2. **Error class:**
    ```typescript
    export class PollinationsError extends Error {
      statusCode?: number;
      retryAfter?: number;
      constructor(message: string, statusCode?: number, retryAfter?: number) {
        super(message);
        this.name = 'PollinationsError';
      }
    }
    ```

    3. **ImageResult:**
    ```typescript
    export interface ImageResult {
      imagePath: string;   // Local path where image was saved
      seed: number;
      prompt: string;
    }
    ```

    4. **PollinationsAIClient class:**
    - `generateImage(prompt: string, options?: { width?, height?, seed?, model? }): Promise<ImageResult>`
      - Calls `GET {baseUrl}/prompt/{encodedPrompt}?width=...&height=...&seed=...&model=...`
      - If `apiKey` is set, also passes `?key=...` query param
      - Returns binary image data, saves to local file with seed-based name
      - Validates prompt not empty (throws PollinationsError)
      - On network error: throws PollinationsError("Cover Designer requires Pollinations.ai access — check network connectivity")
    - `buildCoverPrompt(niche, title, style): string` — builds optimized prompt for book covers using niche keywords, title, and design style (mirrors existing API but for Pollinations)

    5. **Free tier behavior:** No API key → uses `image.pollinations.ai/prompt/{prompt}` with no auth. Add API key support for optional authenticated tier via `gen.pollinations.ai`.

    6. **factory function:**
    ```typescript
    export function createPollinationsClient(): PollinationsAIClient {
      return new PollinationsAIClient({
        apiKey: process.env.POLLINATIONS_API_KEY,
      });
    }
    ```
  </action>
  <verify>
    <automated>npx vitest run src/shared/llm/PollinationsAIClient.test.ts</automated>
  </verify>
  <done>PollinationsAIClient generates images via free tier with proper error handling, all tests pass</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Rewrite CoverDesigner agent with Pollinations.ai + Sharp composition</name>
  <files>src/agents/CoverDesigner.ts, src/agents/CoverDesigner.test.ts</files>
  <behavior>
    - Test 1: CoverDesigner.run() returns CoverOutput with imagePath, dimensions, spineWidth, designStyle
    - Test 2: CoverDesigner uses correct design style per book type (journal→minimalist, activity→playful)
    - Test 3: CoverDesigner validates input (missing nicheId, title, pageCount all throw)
    - Test 4: CoverDesigner calls PollinationsAIClient.generateImage with correct prompt
    - Test 5: Missing API key / network error throws descriptive "Cover Designer requires Pollinations.ai access" error (per CONTEXT.md — do NOT fall back to templates)
    - Test 6: CoverDesigner writes cover data to ProductContext via context.set('cover', ...)
  </behavior>
  <action>
    Rewrite `src/agents/CoverDesigner.ts`:

    1. **Replace StabilityAIClient import with PollinationsAIClient:**
    ```typescript
    import { PollinationsAIClient, PollinationsError } from '../shared/llm/PollinationsAIClient';
    import { calculateCoverDimensions, getCoverPixelDimensions, calculateSpineWidth } from '../config/kdp-cover-specs';
    import { validateThumbnailReadability } from '../tools/thumbnail-validator';
    import sharp from 'sharp';
    ```

    2. **Constructor takes PollinationsClient instead of StabilityClient:**
    ```typescript
    interface CoverDesignerConfig {
      pollinationsClient: PollinationsAIClient;
      outputDir?: string;
    }
    ```

    3. **Execution flow in `run()`:**
       a. Validate input (same validations — nicheId, title, keywords, bookType, pageCount, trimSize, paperType)
       b. Determine design style via static mapping (journal→minimalist, activity→playful, planner→professional, coloring→colorful)
       c. Build prompt using `pollinationsClient.buildCoverPrompt(niche, title, style)`
       d. Calculate cover dimensions using `calculateCoverDimensions()`
       e. **Generate front cover image** via `pollinationsClient.generateImage()`
       f. **Compose full cover using Sharp:**
          - Front cover: Generated image resized to front dimensions
          - Spine: Solid color bar matching front cover dominant color (extract via sharp.stats())
          - Back cover: Solid color or simple gradient matching front cover style
          - Composite: sharp API to layer front + spine + back into single image
          - Add 0.125in bleed using sharp.extend()
       g. Generate 100x150 thumbnail using sharp.resize()
       h. Validate thumbnail readability via `validateThumbnailReadability()`
       i. Write cover data to ProductContext

    4. **Error handling per CONTEXT.md:**
       - Pollinations.ai access failure → throw clear error: "Cover Designer requires Pollinations.ai access (check network connectivity or POLLINATIONS_API_KEY)"
       - Do NOT silently fall back to templates

    5. **Factory function:**
    ```typescript
    export function createCoverDesigner(): CoverDesigner {
      const client = createPollinationsClient();
      return new CoverDesigner({ pollinationsClient: client });
    }
    ```

    **Existing thumbnail-validator.ts code is reused as-is** — it already has heuristic-based readability check. The CONTEXT.md says it "needs Sharp-based image analysis to work properly" but this is an enhancement for the existing code structure, not a rewrite. Sharp is already used in CoverDesigner for full cover composition — the thumbnail validator's own approach (font-size heuristic) is acceptable for MVP.

    6. **Test file** (`src/agents/CoverDesigner.test.ts`):
       - Mock PollinationsAIClient to return known image buffer
       - Mock sharp operations (use a real small buffer for compose tests)
       - Test all 6 behaviors above
       - Use `vi.mock()` to mock PollinationsAIClient
  </action>
  <verify>
    <automated>npx vitest run src/agents/CoverDesigner.test.ts</automated>
  </verify>
  <done>CoverDesigner generates KDP-compliant covers using Pollinations.ai + Sharp composition, all tests pass</done>
</task>

<task type="auto" tdd="true">
  <name>task 4: Create/update thumbnail validator tests</name>
  <files>src/tools/thumbnail-validator.test.ts</files>
  <behavior>
    - Test 1: validateThumbnailReadability returns readable=true for clear title (short title with high contrast)
    - Test 2: validateThumbnailReadability returns readable=false for unreadable (excessively long title)
    - Test 3: validateThumbnailReadability returns confidence score 0-1
    - Test 4: Function returns specific issues array when not readable
    - Test 5: Missing cover image file returns readable=false with descriptive issue
  </behavior>
  <action>
    Create `src/tools/thumbnail-validator.test.ts` if it doesn't exist, or add missing test cases.

    The existing `thumbnail-validator.ts` uses a heuristic approach:
    - Checks title font size relative to cover height (minimum 5% of cover height)
    - Uses sharp to analyze image contrast in text region

    Tests should:
    - Import the real `validateThumbnailReadability` function
    - Use a generated test image (via sharp) with clear readable text for Test 1
    - Use an image with tiny/unreadable text for Test 2
    - Verify confidence scoring for Test 3
    - Verify issues array format for Test 4
    - Pass non-existent path for Test 5

    Use `sharp` to create small test PNG fixtures in-memory (don't commit large binary test files).
  </action>
  <verify>
    <automated>npx vitest run src/tools/thumbnail-validator.test.ts</automated>
  </verify>
  <done>Thumbnail validator tests validate readability detection at 100x150px with confidence scoring</done>
</task>

</tasks>

<verification>
- Pollinations.ai free tier generates cover images without API key
- Sharp composes front+spine+back into single KDP-compliant image
- Spine width calculated correctly for all paper types and page counts
- Thumbnail validation passes/fails based on title readability
- Import paths in kdp-cover-specs.ts fixed
- Missing Pollinations access → clear error (no template fallback)
- All tests pass: `npx vitest run`
</verification>

<success_criteria>
- [ ] Cover Designer generates covers using Pollinations.ai with correct dimensions (CVR-01, CVR-02)
- [ ] Spine width calculated from page count and paper type (CVR-04)
- [ ] Sharp composition creates front+spine+back in single image (CVR-02)
- [ ] Thumbnail validation at 100x150px (CVR-03)
- [ ] Missing Pollinations access → clear error message (per CONTEXT.md)
- [ ] kdp-cover-specs.ts imports fixed
- [ ] Cover data written to ProductContext for downstream agents
- [ ] All TDD tests pass: `npx vitest run`
</success_criteria>

<output>
After completion, create `.planning/phases/05-cover-listing/05-cover-listing-01-SUMMARY.md`
</output>
