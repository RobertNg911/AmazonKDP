---
phase: 05-cover-listing
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/agents/CoverDesigner.ts
  - src/agents/CoverDesigner.test.ts
  - src/shared/llm/StabilityAIClient.ts
  - src/shared/llm/StabilityAIClient.test.ts
  - src/config/kdp-cover-specs.ts
  - src/config/kdp-cover-specs.test.ts
  - src/shared/types/cover-types.ts
  - src/shared/types/book-types.ts
  - src/tools/cover-generator.ts
  - src/tools/thumbnail-validator.ts
autonomous: true
requirements:
  - CVR-01
  - CVR-02
  - CVR-03
  - CVR-04

must_haves:
  truths:
    - "Cover Designer generates KDP-compliant cover with correct dimensions from niche data and page count"
    - "Cover title text remains readable when scaled to 100×150px thumbnail"
    - "Spine width calculated correctly based on page count and paper type"
  artifacts:
    - path: "src/agents/CoverDesigner.ts"
      provides: "AI agent for cover generation with Stability AI"
      exports: "CoverDesigner, CoverInput, CoverOutput"
    - path: "src/shared/llm/StabilityAIClient.ts"
      provides: "Stability AI API wrapper for image generation"
      exports: "StabilityAIClient, StabilityConfig, ImageGenerationError"
    - path: "src/config/kdp-cover-specs.ts"
      provides: "KDP cover dimension calculations for all trim sizes"
      exports: "KdpCoverSpecs, calculateCoverDimensions, calculateSpineWidth"
    - path: "src/tools/thumbnail-validator.ts"
      provides: "Thumbnail readability validation at 100×150px"
      exports: "validateThumbnailReadability, ThumbnailValidationResult"
  key_links:
    - from: "src/agents/CoverDesigner.ts"
      to: "src/shared/llm/StabilityAIClient.ts"
      via: "image generation prompt"
      pattern: "stabilityClient\\.generateImage"
    - from: "src/agents/CoverDesigner.ts"
      to: "src/config/kdp-cover-specs.ts"
      via: "dimension calculation"
      pattern: "calculateCoverDimensions|calculateSpineWidth"
    - from: "src/tools/thumbnail-validator.ts"
      to: "src/config/kdp-cover-specs.ts"
      via: "validation against thumbnail"
      pattern: "validateThumbnailReadability"
    - from: "src/agents/CoverDesigner.ts"
      to: "src/agents/ListingCopywriter.ts"
      via: "ProductContext cover data for listing consistency"
      pattern: "context.set\\('cover'\\).*CoverOutput"
---

<objective>
Build Cover Designer agent that generates KDP-compliant book covers using Stability AI, with correct dimensions (front + back + spine), thumbnail validation, and spine calculation based on page count and paper type.
</objective>

<interfaces>
From src/shared/types/book-types.ts (existing from earlier phase):
```typescript
export interface NicheData {
  id: string;
  keywords: string[];
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  pageCount: number; // Required for spine calculation
  trimSize: string; // e.g., "6x9", "8.5x11"
}

export interface KdpTrimSize {
  name: string;
  widthInches: number;
  heightInches: number;
  bleed: number;
  safeZone: number;
}
```

From src/config/kdp-cover-specs.ts (to be created):
```typescript
export interface CoverDimensions {
  frontWidth: number;
  frontHeight: number;
  spineWidth: number;
  totalWidth: number; // front + spine + back
  bleed: number;
  dpi: number;
}

export function calculateCoverDimensions(trimSize: string, pageCount: number, paperType: 'white' | 'cream' | 'premium'): CoverDimensions;

export function calculateSpineWidth(pageCount: number, paperType: 'white' | 'cream' | 'premium'): number;
```

From src/tools/thumbnail-validator.ts (to be created):
```typescript
export interface ThumbnailValidationResult {
  readable: boolean;
  titleVisible: boolean;
  subtitleVisible: boolean;
  confidence: number; // 0-1
  issues: string[];
}

export function validateThumbnailReadability(coverImagePath: string, title: string): ThumbnailValidationResult;
```
</interfaces>

<context>
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/research/STACK.md
@.planning/research/ARCHITECTURE.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Implement KDP Cover Specs (dimensions + spine calculation)</name>
  <files>src/config/kdp-cover-specs.ts, src/config/kdp-cover-specs.test.ts</files>
  <behavior>
    - Test 1: calculateCoverDimensions returns correct dimensions for 6x9 trim size with 100 pages
    - Test 2: calculateCoverDimensions returns correct dimensions for 8.5x11 trim size with 200 pages
    - Test 3: calculateSpineWidth returns correct width for 100 pages on white paper (~0.05 inches)
    - Test 4: calculateSpineWidth returns correct width for 100 pages on cream paper (~0.06 inches)
    - Test 5: calculateSpineWidth returns correct width for 100 pages on premium paper (~0.07 inches)
    - Test 6: All KDP trim sizes (5x8, 6x9, 8.5x11, 5.5x8.5) return valid dimensions
    - Test 7: Cover dimensions include 0.125 inch bleed on all sides
  </behavior>
  <action>
Create `src/config/kdp-cover-specs.ts` with:

1. **KDP Trim Sizes (from STACK.md research):**
```typescript
export const KDP_TRIM_SIZES: Record<string, KdpTrimSize> = {
  '5x8': { widthInches: 5, heightInches: 8, bleed: 0.125, safeZone: 0.125 },
  '5.5x8.5': { widthInches: 5.5, heightInches: 8.5, bleed: 0.125, safeZone: 0.125 },
  '6x9': { widthInches: 6, heightInches: 9, bleed: 0.125, safeZone: 0.125 },
  '8.5x11': { widthInches: 8.5, heightInches: 11, bleed: 0.125, safeZone: 0.125 },
};
```

2. **Paper Type Thickness (standard KDP values):**
```typescript
export const PAPER_THICKNESS = {
  white: 0.0025, // inches per page
  cream: 0.0028, // inches per page
  premium: 0.0032, // inches per page
} as const;
```

3. **calculateCoverDimensions function:**
- Takes trimSize, pageCount, paperType
- Calculates spine width from pageCount * paperThickness
- Returns frontWidth, frontHeight, spineWidth, totalWidth, bleed, dpi (300)
- totalWidth = frontWidth + spineWidth + backWidth (same as front)

4. **calculateSpineWidth function:**
- Simple: pageCount * paperThickness
- Minimum width: 0.25 inches (KDP minimum)
- Maximum width: 2 inches (KDP maximum)

5. **Export KdpCoverSpecs class with methods for all trim size calculations.
  </action>
  <verify>
npx vitest run src/config/kdp-cover-specs.test.ts
  </verify>
  <done>KDP cover specs calculate correct dimensions and spine width for all trim sizes and paper types</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement Stability AI Client for image generation</name>
  <files>src/shared/llm/StabilityAIClient.ts, src/shared/llm/StabilityAIClient.test.ts</files>
  <behavior>
    - Test 1: generateImage returns buffer with valid image data
    - Test 2: generateImage respects prompt parameters (style, mood, colors)
    - Test 3: API error (rate limit) throws StabilityError with retryAfter
    - Test 4: Authentication error throws error with clear message
    - Test 5: Invalid prompt length (>500 chars) throws validation error
  </behavior>
  <action>
Create `src/shared/llm/StabilityAIClient.ts`:

1. **Configuration:**
```typescript
export interface StabilityConfig {
  apiKey: string;
  engine?: 'core' | 'ultra'; // Default: core ($0.03/image)
  width?: number; // Default: 1024
  height?: number; // Default: 1024
}
```

2. **API Methods:**
- `generateImage(prompt: string, options?: ImageOptions): Promise<ImageResult>`
- Uses Stability AI v2beta API (from STACK.md)
- Returns buffer containing PNG/JPEG image data

3. **Error Handling:**
- `StabilityError` class with `retryAfter` for rate limits
- Handle 429 responses with retry logic
- Max 3 retries with exponential backoff

4. **Prompt Engineering Helper:**
- `buildCoverPrompt(niche, title, style): string` - creates optimized prompt for book covers
- Include: subject, style, mood, color palette, composition guidelines
  </action>
  <verify>
npx vitest run src/shared/llm/StabilityAIClient.test.ts
  </verify>
  <done>Stability AI client generates images from prompts with proper error handling</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Implement Cover Designer Agent</name>
  <files>src/agents/CoverDesigner.ts, src/agents/CoverDesigner.test.ts</files>
  <behavior>
    - Test 1: CoverDesigner.run() produces CoverOutput with imagePath, dimensions, spineWidth
    - Test 2: CoverDesigner generates different designs for different niche keywords
    - Test 3: Cover dimensions match KDP specifications for given trim size and page count
    - Test 4: Agent validates input (trimSize, pageCount, paperType) before execution
    - Test 5: Agent writes cover data to ProductContext for downstream agents
  </behavior>
  <action>
Create `src/agents/CoverDesigner.ts` extending BaseAgent:

1. **Input (CoverInput):**
```typescript
interface CoverInput {
  nicheId: string;
  title: string;
  subtitle?: string;
  keywords: string[];
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  pageCount: number;
  trimSize: string; // '6x9', '8.5x11', etc.
  paperType: 'white' | 'cream' | 'premium';
  colorScheme?: string; // Optional override
}
```

2. **Output (CoverOutput):**
```typescript
interface CoverOutput {
  imagePath: string; // Path to generated cover image
  thumbnailPath: string; // 1000x1500 for KDP upload
  dimensions: CoverDimensions;
  spineWidth: number;
  prompt: string; // The stability AI prompt used
  designStyle: string;
}
```

3. **System Prompt:** "You are a book cover designer specializing in KDP low-content books. Generate cover prompts for Stability AI that create market-ready, professional book covers optimized for Amazon's thumbnail display."

4. **Execution Flow:**
- Generate Stability AI prompt from niche data
- Call StabilityAIClient to generate cover image
- Use sharp to resize to KDP cover dimensions
- Composite front + spine + back into final cover
- Write cover data to ProductContext

5. **Design Styles by Book Type:**
- Journal: Minimalist, clean, professional
- Activity: Colorful, playful, kid-friendly
- Planner: Organized, productivity-focused, sleek
- Coloring: Art-focused, creative, inspiring
  </action>
  <verify>
npx vitest run src/agents/CoverDesigner.test.ts
  </verify>
  <done>Cover Designer generates KDP-compliant covers from niche data with correct dimensions</done>
</task>

<task type="auto" tdd="true">
  <name>task 4: Implement Thumbnail Validation</name>
  <files>src/tools/thumbnail-validator.ts, src/tools/thumbnail-validator.test.ts</files>
  <behavior>
    - Test 1: validateThumbnailReadability returns readable=true for clear title text
    - Test 2: validateThumbnailReadability detects unreadable title at 100x150px
    - Test 3: validateThumbnailReadability checks subtitle visibility
    - Test 4: Function returns confidence score 0-1
    - Test 5: Function returns specific issues array when not readable
  </behavior>
  <action>
Create `src/tools/thumbnail-validator.ts`:

1. **Validation Approach:**
- Resize cover to 100×150px (KDP thumbnail size)
- Use OCR or text detection to check if title is readable
- Alternatively: Use image comparison with reference "readable" vs "unreadable" thumbnails

2. **For MVP (simpler approach):**
- Check title font size relative to cover dimensions
- Title should be minimum 5% of cover height for readability at thumbnail
- Use `sharp` to extract text region and analyze contrast

3. **Interface:**
```typescript
export interface ThumbnailValidationResult {
  readable: boolean;
  titleVisible: boolean;
  subtitleVisible: boolean;
  confidence: number;
  issues: string[];
  thumbnailPath: string; // Generated 100x150 version
}

export async function validateThumbnailReadability(
  coverImagePath: string,
  title: string,
  subtitle?: string
): Promise<ThumbnailValidationResult>;
```

4. **Validation Logic:**
- Generate 100×150px thumbnail using sharp
- Check if any text regions have sufficient contrast (> 4.5:1)
- Verify title region (top 30% of cover) has readable text
- Return confidence based on analysis
  </action>
  <verify>
npx vitest run src/tools/thumbnail-validator.test.ts
  </verify>
  <done>Thumbnail validation checks cover readability at 100×150px with confidence scoring</done>
</task>

</tasks>

<verification>
- All KDP trim size dimensions calculated correctly
- Spine width calculated for all paper types and page counts
- Stability AI generates cover images from prompts
- Cover Designer produces valid KDP-compliant covers
- Thumbnail validation passes/fails based on readability
- All tests pass: `npx vitest run`
</verification>

<success_criteria>
- [ ] Cover Designer generates covers with correct KDP dimensions (CVR-02)
- [ ] Spine width calculated from page count and paper type (CVR-04)
- [ ] Stability AI integration works for image generation (CVR-01)
- [ ] Thumbnail validation checks readability at 100×150px (CVR-03)
- [ ] All TDD tests pass: `npx vitest run` passes
- [ ] Cover data written to ProductContext for downstream agents
</success_criteria>

<output>
After completion, create `.planning/phases/05-cover-listing/05-cover-listing-01-SUMMARY.md`
</output>

---

---
phase: 05-cover-listing
plan: 02
type: execute
wave: 2
depends_on:
  - "05-01"
files_modified:
  - src/agents/ListingCopywriter.ts
  - src/agents/ListingCopywriter.test.ts
  - src/shared/llm/ListingPromptBuilder.ts
  - src/shared/types/listing-types.ts
  - src/tools/keyword-optimizer.ts
  - src/tools/keyword-optimizer.test.ts
  - src/tools/ai-disclosure-checker.ts
  - src/tools/ai-disclosure-checker.test.ts
autonomous: true
requirements:
  - LST-01
  - LST-02
  - LST-03
  - LST-04
  - LST-05

must_haves:
  truths:
    - "Listing Copywriter generates natural-language title optimized for A10/Rufus algorithm"
    - "Listing includes 5 bullet points, subtitle, and product description"
    - "7 backend keyword fields are within byte limits (≤249 bytes total)"
    - "AI disclosure compliance verified for Amazon 2025+ policy"
    - "Cover and listing are semantically consistent with same keywords and brand voice"
  artifacts:
    - path: "src/agents/ListingCopywriter.ts"
      provides: "AI agent for SEO-optimized listing generation"
      exports: "ListingCopywriter, ListingInput, ListingOutput"
    - path: "src/tools/keyword-optimizer.ts"
      provides: "Backend keyword optimization and byte limit enforcement"
      exports: "optimizeBackendKeywords, KeywordOptimizationResult"
    - path: "src/tools/ai-disclosure-checker.ts"
      provides: "Amazon AI disclosure policy compliance checker"
      exports: "checkAiDisclosureCompliance, DisclosureResult"
  key_links:
    - from: "src/agents/ListingCopywriter.ts"
      to: "src/tools/keyword-optimizer.ts"
      via: "backend keyword generation"
      pattern: "optimizeBackendKeywords"
    - from: "src/agents/ListingCopywriter.ts"
      to: "src/tools/ai-disclosure-checker.ts"
      via: "compliance verification"
      pattern: "checkAiDisclosureCompliance"
    - from: "src/agents/ListingCopywriter.ts"
      to: "src/agents/CoverDesigner.ts"
      via: "ProductContext shared data"
      pattern: "context.get\\('cover'\\)"
    - from: "src/tools/listing-consistency-checker.ts"
      to: "src/agents/CoverDesigner.ts"
      via: "Cover output validation for listing consistency"
      pattern: "checkListingConsistency.*CoverOutput"
---

<objective>
Build Listing Copywriter agent that generates A10/Rufus-optimized listings with natural-language titles, bullet points, backend keywords, AI disclosure compliance, and category recommendations.
</objective>

<interfaces>
From src/shared/types/book-types.ts (existing):
```typescript
export interface NicheData {
  id: string;
  keywords: string[]; // For listing SEO
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  categorySuggestions?: string[];
}
```

From src/tools/keyword-optimizer.ts (to be created):
```typescript
export interface KeywordOptimizationResult {
  fields: string[]; // 7 fields
  totalBytes: number;
  valid: boolean;
  warnings: string[];
}

export function optimizeBackendKeywords(
  keywords: string[],
  maxBytesPerField: number
): KeywordOptimizationResult;
```

From src/tools/ai-disclosure-checker.ts (to be created):
```typescript
export interface DisclosureResult {
  compliant: boolean;
  disclosureRequired: boolean;
  recommendedDisclosureText: string;
  issues: string[];
}

export function checkAiDisclosureCompliance(listing: ListingData): DisclosureResult;
```
</interfaces>

<context>
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/research/STACK.md
@.planning/research/ARCHITECTURE.md
@.planning/phases/05-cover-listing/05-cover-listing-01-PLAN.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Implement Backend Keyword Optimizer</name>
  <files>src/tools/keyword-optimizer.ts, src/tools/keyword-optimizer.test.ts</files>
  <behavior>
    - Test 1: optimizeBackendKeywords returns exactly 7 fields
    - Test 2: Each field ≤ 249 bytes (Amazon limit)
    - Test 3: Total across all fields ≤ 249 bytes (backend keyword limit)
    - Test 4: Keywords are optimized for search relevance
    - Test 5: Duplicate keywords are removed
    - Test 6: Empty input returns valid empty-optimized result
  </behavior>
  <action>
Create `src/tools/keyword-optimizer.ts`:

1. **Amazon Backend Keyword Limits (2025+):**
- 7 fields, each ≤ 249 bytes
- Total ≤ 249 bytes across all fields (hard limit, not sum of fields)
- No duplicate keywords allowed
- No Amazon-branded keywords allowed
- No competitor brand names allowed

2. **Optimization Algorithm:**
```typescript
function optimizeBackendKeywords(
  keywords: string[],
  maxBytesPerField: number = 249
): KeywordOptimizationResult {
  // Deduplicate keywords
  // Remove Amazon/prohibited terms
  // Sort by relevance (niche keywords first)
  // Split into 7 fields, respecting byte limits
  // Return optimized fields
}
```

3. **Helper Functions:**
- `calculateBytes(str: string): number` - count bytes not characters
- `splitIntoFields(keywords: string[], maxBytes: number): string[]`
- `validateKeywords(keywords: string[]): ValidationResult`

4. **Note:** Backend keywords are NOT visible to customers - they're for Amazon's search algorithm only.
  </action>
  <verify>
npx vitest run src/tools/keyword-optimizer.test.ts
  </verify>
  <done>Backend keyword optimizer generates 7 fields within Amazon byte limits</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement AI Disclosure Checker</name>
  <files>src/tools/ai-disclosure-checker.ts, src/tools/ai-disclosure-checker.test.ts</files>
  <behavior>
    - Test 1: checkAiDisclosureCompliance returns compliant=true for properly disclosed AI content
    - Test 2: Checker detects missing AI disclosure in product description
    - Test 3: Checker validates "AI-generated" disclosure text is present in description
    - Test 4: Checker works with both AI-assisted and fully AI-generated content
    - Test 5: Checker flags issues with incorrect disclosure placement
  </behavior>
  <action>
Create `src/tools/ai-disclosure-checker.ts`:

1. **Amazon 2025+ AI Disclosure Policy:**
- All AI-generated or AI-assisted content must be disclosed
- Disclosure must be in product description (not hidden)
- Standard text: "This book was created using AI-assisted technology." or similar
- Required for: content, cover art, title, bullets

2. **Compliance Check Logic:**
```typescript
function checkAiDisclosureCompliance(listing: ListingData): DisclosureResult {
  // Check if product description contains AI disclosure
  // Check if bullets contain AI disclosure (if AI-generated)
  // Check if cover is AI-generated (require disclosure)
  // Return compliant=true only if all required disclosures present
}
```

3. **Required Disclosures:**
- If any AI used: Disclosure in product description
- If cover is AI-generated: Disclosure required
- If bullets are AI-generated: Disclosure in description

4. **Recommended Disclosure Text:**
- "This book was created with AI-assisted technology."
- "Cover design generated using artificial intelligence."
- "AI was used to help create this product."

5. **Note:** Amazon requires "AI-generated content" = YES in KDP metadata for AI-generated content.
  </action>
  <verify>
npx vitest run src/tools/ai-disclosure-checker.test.ts
  </verify>
  <done>AI disclosure checker verifies Amazon 2025+ policy compliance</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Implement Listing Copywriter Agent</name>
  <files>src/agents/ListingCopywriter.ts, src/agents/ListingCopywriter.test.ts</files>
  <behavior>
    - Test 1: ListingCopywriter.run() produces ListingOutput with title, subtitle, bullets, description, keywords, categories
    - Test 2: Title is natural-language, not keyword-stuffed (A10 optimized)
    - Test 3: 5 bullet points generated with relevant benefits
    - Test 4: Product description is 400-2000 characters (KDP limit)
    - Test 5: Backend keywords are valid (7 fields, ≤249 bytes total)
    - Test 6: AI disclosure is included in description
    - Test 7: Category suggestions are valid KDP categories
  </behavior>
  <action>
Create `src/agents/ListingCopywriter.ts` extending BaseAgent:

1. **Input (ListingInput):**
```typescript
interface ListingInput {
  nicheId: string;
  title: string; // From cover designer
  subtitle?: string;
  keywords: string[]; // From niche
  targetAudience: string;
  bookType: 'journal' | 'activity' | 'planner' | 'coloring';
  coverStyle?: string; // For consistency with cover
  pageCount?: number;
}
```

2. **Output (ListingOutput):**
```typescript
interface ListingOutput {
  title: string; // Natural language, A10 optimized
  subtitle: string;
  bulletPoints: string[]; // Exactly 5
  productDescription: string; // 400-2000 chars
  backendKeywords: string[]; // 7 fields
  categories: string[]; // 2 KDP categories
  aiDisclosure: boolean; // true if AI used
  aiDisclosureText: string;
}
```

3. **A10/Rufus Optimization (from STACK.md research):**
- Title: Natural language, primary keyword first, <200 chars
- Subtitle: Secondary keywords, value proposition, <100 chars
- Bullets: Benefit-focused, start with action verbs, each <500 chars
- Description: Feature-rich, include primary/secondary keywords naturally, 400-2000 chars

4. **Category Selection:**
- Use KDP category tree for book type
- Suggest 2 categories from niche keywords
- Categories must be valid KDP browse nodes

5. **Execution Flow:**
- Generate title/subtitle from niche data
- Generate 5 bullet points highlighting benefits
- Generate product description
- Call keyword optimizer for backend keywords
- Add AI disclosure text to description
- Suggest KDP categories
- Verify AI disclosure compliance
  </action>
  <verify>
npx vitest run src/agents/ListingCopywriter.test.ts
  </verify>
  <done>Listing Copywriter generates complete listing package with SEO optimization and AI disclosure</done>
</task>

<task type="auto" tdd="true">
  <name>task 4: Implement Cover-Listing Semantic Consistency</name>
  <files>src/tools/listing-consistency-checker.ts, src/tools/listing-consistency-checker.test.ts</files>
  <behavior>
    - Test 1: Consistency checker validates title matches between cover and listing
    - Test 2: Checker validates keywords are consistent (cover prompt uses same keywords)
    - Test 3: Checker validates target audience matches
    - Test 4: Checker validates brand voice consistency (formal vs playful)
    - Test 5: Checker returns specific inconsistencies with fix suggestions
  </behavior>
  <action>
Create `src/tools/listing-consistency-checker.ts`:

1. **Consistency Validation:**
```typescript
interface ConsistencyResult {
  consistent: boolean;
  issues: ConsistencyIssue[];
  score: number; // 0-1
}

interface ConsistencyIssue {
  type: 'title' | 'keywords' | 'audience' | 'voice';
  description: string;
  suggestion: string;
}

function checkListingConsistency(
  coverData: CoverData,
  listingData: ListingData
): ConsistencyResult
```

2. **Checks:**
- Title: Exact match or close variation (≤2 words different)
- Keywords: At least 50% overlap between cover prompt and listing backend keywords
- Target Audience: Same demographic
- Brand Voice: Cover style matches listing tone (playful → playful bullets, professional → professional bullets)

3. **Integration:**
- Called by Quality Reviewer (Phase 4) to validate cover+listing package
- Also callable directly by Listing Copywriter for self-validation before output
  </action>
  <verify>
npx vitest run src/tools/listing-consistency-checker.test.ts
  </verify>
  <done>Cover-listing consistency checker validates semantic alignment between cover and listing</done>
</task>

</tasks>

<verification>
- Backend keywords within Amazon limits (7 fields, ≤249 bytes total)
- AI disclosure compliance verified for Amazon 2025+ policy
- Listing generated with title, subtitle, 5 bullets, description, categories
- Cover-listing consistency validated
- All tests pass: `npx vitest run`
</verification>

<success_criteria>
- [ ] Title is natural-language, A10/Rufus optimized (LST-01)
- [ ] 5 bullet points + subtitle + description generated (LST-02)
- [ ] Backend keywords valid: 7 fields, ≤249 bytes total (LST-03)
- [ ] AI disclosure compliance verified (LST-04)
- [ ] Category recommendations provided (LST-05)
- [ ] Cover and listing semantically consistent (success criteria #5 from ROADMAP)
- [ ] All TDD tests pass: `npx vitest run` passes
- [ ] Listing data written to ProductContext for downstream agents
</success_criteria>

<output>
After completion, create `.planning/phases/05-cover-listing/05-cover-listing-02-SUMMARY.md`
</output>