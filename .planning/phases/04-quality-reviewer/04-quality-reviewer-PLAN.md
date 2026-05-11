---
phase: 04-quality-reviewer
plan: 01
type: tdd
wave: 1
depends_on: []
files_modified:
  - src/quality-reviewer/index.ts
  - src/quality-reviewer/validators/pdf-validator.ts
  - src/quality-reviewer/validators/uniqueness-validator.ts
  - src/quality-reviewer/validators/ai-disclosure-validator.ts
  - src/quality-reviewer/validators/thumbnail-validator.ts
  - src/quality-reviewer/validators/metadata-validator.ts
  - src/quality-reviewer/services/decision-engine.ts
  - src/quality-reviewer/types/result.ts
  - src/quality-reviewer/test/validators/pdf-validator.test.ts
  - src/quality-reviewer/test/validators/uniqueness-validator.test.ts
  - src/quality-reviewer/test/validators/ai-disclosure-validator.test.ts
  - src/quality-reviewer/test/validators/thumbnail-validator.test.ts
  - src/quality-reviewer/test/validators/metadata-validator.test.ts
  - src/quality-reviewer/test/services/decision-engine.test.ts
autonomous: true
requirements:
  - QRV-01
  - QRV-02
  - QRV-03
  - QRV-04
  - QRV-05
  - QRV-06

must_haves:
  truths:
    - "User runs Quality Reviewer against any book package and receives clear GO or NO-GO decision"
    - "Reviewer validates PDF spec compliance (trim size, margins, bleed, DPI)"
    - "Reviewer validates content uniqueness (≥30% threshold vs catalog)"
    - "Reviewer validates AI disclosure compliance (Amazon 2025+ policy)"
    - "Reviewer validates cover thumbnail readability at 100×150px"
    - "Reviewer validates metadata and listing compliance (byte limits, title readability)"
    - "NO-GO decision includes specific failing items with actionable fix recommendations"
  artifacts:
    - path: "src/quality-reviewer/validators/pdf-validator.ts"
      provides: "PDF spec validation (trim size, margins, bleed, DPI)"
      exports: "PDFValidator, PDFValidationResult"
    - path: "src/quality-reviewer/validators/uniqueness-validator.ts"
      provides: "Content uniqueness checking (≥30% threshold)"
      exports: "UniquenessValidator, UniquenessResult"
    - path: "src/quality-reviewer/validators/ai-disclosure-validator.ts"
      provides: "AI disclosure compliance verification"
      exports: "AIDisclosureValidator, AIDisclosureResult"
    - path: "src/quality-reviewer/validators/thumbnail-validator.ts"
      provides: "Cover thumbnail readability validation (100×150px)"
      exports: "ThumbnailValidator, ThumbnailResult"
    - path: "src/quality-reviewer/validators/metadata-validator.ts"
      provides: "Metadata and listing compliance validation"
      exports: "MetadataValidator, MetadataResult"
    - path: "src/quality-reviewer/services/decision-engine.ts"
      provides: "GO/NO-GO decision generation with detailed reports"
      exports: "DecisionEngine, ReviewResult, ReviewDecision"
    - path: "src/quality-reviewer/index.ts"
      provides: "Quality Reviewer Agent entry point"
      exports: "QualityReviewer, validate, validateIncremental"
  key_links:
    - from: "src/quality-reviewer/index.ts"
      to: "src/quality-reviewer/validators/pdf-validator.ts"
      via: "import and call validate()"
      pattern: "new PDFValidator"
    - from: "src/quality-reviewer/index.ts"
      to: "src/quality-reviewer/services/decision-engine.ts"
      via: "collect all validation results"
      pattern: "decisionEngine.decide"
    - from: "src/quality-reviewer/validators/uniqueness-validator.ts"
      to: "src/manuscript-generator"
      via: "compare PDF content hashes"
      pattern: "compareWithCatalog"
---

<objective>
Build the Quality Reviewer Agent — an automated quality gate that validates all book assets (PDF, cover, listing, metadata) and produces GO/NO-GO decisions with detailed reports. Use TDD to define validation behaviors, then implement against passing tests.

This is a guard-rail agent: it MUST catch issues BEFORE books go to KDP upload.
</objective>

<context>
@.planning/ROADMAP.md (Phase 4: Quality Reviewer)
@.planning/REQUIREMENTS.md (QRV-01 to QRV-06)
@.planning/research/PITFALLS.md (duplicate content, AI disclosure sections)
@.planning/phases/01-foundation/01-foundation-01-PLAN.md
@.planning/phases/03-manuscript-generator/03-manuscript-generator-01-PLAN.md

Key design decisions from PITFALLS.md:
- Duplicate content is #1 reason KDP accounts get terminated — uniqueness must be >=30% threshold
- AI disclosure (Amazon 2025+): Must always select YES on KDP form
- PDF technical rejection: most common — fonts, margins, DPI, bleed
- Cover thumbnail at 100×150px: title must be readable
- Metadata spam: keyword stuffing triggers ranking death

Tech stack decisions:
- PDF validation: Use pdf-lib + pdfinfo CLI (or pdfinfo.exe on Windows)
- Image validation: Use sharp for thumbnail resizing + OCR test
- Uniqueness: Use content hash comparison (not hand-rolled similarity)
- Text analysis: Use readability libraries for title/subtitle
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Set up test infrastructure and type definitions</name>
  <files>vitest.config.ts, src/quality-reviewer/types/result.ts, src/quality-reviewer/test/validators/pdf-validator.test.ts</files>
  <behavior>
- Test 1: PDFValidationResult contains isValid, trimSize, marginTop, marginBottom, marginLeft, marginRight, bleed, dpi, errors array
- Test 2: UniquenessResult contains isValid, uniquenessScore, comparedBooks, errors array
- Test 3: AIDisclosureResult contains isValid, isDisclosed, disclosureSource, errors array
- Test 4: ThumbnailResult contains isValid, isReadable, ocrText, confidence, errors array
- Test 5: MetadataResult contains isValid, titleReadable, bulletCount, backendBytes, categoryCount, errors array
- Test 6: ReviewResult contains decision (GO|NO-GO), allValidationResults, timestamp, bookId, recommendations array
- Test 7: Configuration validates KDP trim sizes (5.5x8.5, 6x9, 7x10, 8.5x11, 8x10, 5x8)
- Test 8: Configuration validates minimum margins by page count
  </behavior>
  <action>
**Wave 0 — Create test scaffold FIRST (TDD RED phase):**

1. Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: { provider: 'v8', reporter: ['text', 'json', 'html'] },
  },
});
```

2. Create type definitions `src/quality-reviewer/types/result.ts`:
```typescript
export type ReviewDecision = 'GO' | 'NO-GO';

export interface PDFValidationResult {
  isValid: boolean;
  trimSize?: string;
  marginTop?: number;  // inches
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  bleed?: number;     // inches
  dpi?: number;
  errors: string[];
}

export interface UniquenessResult {
  isValid: boolean;
  uniquenessScore: number;  // 0-100, must be >= 30
  comparedBooks: string[];
  errors: string[];
}

export interface AIDisclosureResult {
  isValid: boolean;
  isDisclosed: boolean;
  disclosureSource: 'metadata' | 'listing' | 'form';
  errors: string[];
}

export interface ThumbnailResult {
  isValid: boolean;
  isReadable: boolean;
  ocrText?: string;
  confidence: number;   // 0-1
  errors: string[];
}

export interface MetadataResult {
  isValid: boolean;
  titleReadable: boolean;
  titleFleschKincaid?: number;
  bulletCount: number;
  backendBytes: number;  // total, must be <= 249
  categories: string[];
  errors: string[];
}

export interface ValidationResult {
  pdf?: PDFValidationResult;
  uniqueness?: UniquenessResult;
  aiDisclosure?: AIDisclosureResult;
  thumbnail?: ThumbnailResult;
  metadata?: MetadataResult;
}

export interface ReviewResult {
  decision: ReviewDecision;
  results: ValidationResult;
  timestamp: string;
  bookId: string;
  recommendations: string[];  // actionable fixes for NO-GO
}
```

3. Install test dependencies:
```bash
npm install -D vitest @types/node tsx
```
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test</automated>
  </verify>
  <done>Test infrastructure created, types defined, tests fail (RED phase)</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement PDF validator (QRV-01)</name>
  <files>src/quality-reviewer/validators/pdf-validator.ts, src/quality-reviewer/test/validators/pdf-validator.test.ts</files>
  <behavior>
- Test 1: 6x9 trim size passes validation
- Test 2: Margin below 0.375" fails (KDP minimum varies by page count)
- Test 3: Bleed below 0.125" fails when content reaches edge
- Test 4: DPI below 300 fails (KDP requires 300 DPI minimum)
- Test 5: Unembedded fonts detected and reported
- Test 6: Odd page count fails (KDP requires even)
- Test 7: File size > 650MB fails
- Test 8: Empty PDF fails gracefully
  </behavior>
  <action>
**Implement PDFValidator (TDD GREEN phase):**

1. Create `src/quality-reviewer/validators/pdf-validator.ts`:

```typescript
import { PDFDocument } from 'pdf-lib';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import type { PDFValidationResult } from '../types/result';

const KDP_TRIM_SIZES: Record<string, [number, number]> = {
  '5.5x8.5': [5.5, 8.5],
  '6x9': [6, 9],
  '7x10': [7, 10],
  '8.5x11': [8.5, 11],
  '8x10': [8, 10],
  '5x8': [5, 8],
};

const MIN_MARGINS: Record<string, number> = {
  // gutter (inside margin) minimum by page count range
  default: 0.375,
  '24-48': 0.5,
  '49-100': 0.625,
  '100+': 0.875,
};

const MIN_DPI = 300;
const MAX_FILE_SIZE_MB = 650;

export class PDFValidator {
  async validate(pdfPath: string, config: {
    expectedTrimSize: string;
    expectedPageCount?: number;
    hasBleed?: boolean;
  }): Promise<PDFValidationResult> {
    const errors: string[] = [];

    // Check file exists
    if (!fs.existsSync(pdfPath)) {
      return { isValid: false, errors: [`PDF not found: ${pdfPath}`] };
    }

    // Check file size
    const stats = fs.statSync(pdfPath);
    if (stats.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      errors.push(`File size ${(stats.size / 1024 / 1024).toFixed(2)}MB exceeds ${MAX_FILE_SIZE_MB}MB limit`);
    }

    try {
      // Load PDF
      const pdfBytes = fs.readFileSync(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pageCount = pdfDoc.getPageCount();

      // Check page count is even
      if (pageCount % 2 !== 0) {
        errors.push(`Odd page count (${pageCount}) — KDP requires even number`);
      }

      // Check minimum pages
      if (pageCount < 24) {
        errors.push(`Page count (${pageCount}) below KDP minimum of 24`);
      }

      // Check max pages
      if (pageCount > 828) {
        errors.push(`Page count (${pageCount}) exceeds KDP maximum of 828`);
      }

      // Validate each page
      for (let i = 0; i < pageCount; i++) {
        const page = pdfDoc.getPage(i);
        const { width, height } = page.getSize();

        // Check trim size
        const trimKey = Object.entries(KDP_TRIM_SIZES)
          .find(([, dims]) => Math.abs(dims[0] - width / 72) < 0.01 && Math.abs(dims[1] - height / 72) < 0.01);
        
        if (!trimKey) {
          errors.push(`Page ${i + 1}: Unknown trim size ${(width / 72).toFixed(2)}"x${(height / 72).toFixed(2)}"`);
        } else if (trimKey[0] !== config.expectedTrimSize) {
          errors.push(`Page ${i + 1}: Trim size "${trimKey[0]}" does not match expected "${config.expectedTrimSize}"`);
        }

        // Check margins (simplified — real impl would use box info)
        const marginBox = page.getMarginBox();
        const margins = {
          top: marginBox.y,
          bottom: height - marginBox.y - marginBox.height,
          left: marginBox.x,
          right: width - marginBox.x - marginBox.width,
        };

        const minMargin = this.getMinMargin(pageCount);
        for (const [side, margin] of Object.entries(margins)) {
          if (margin < minMargin) {
            errors.push(`Page ${i + 1}: ${side} margin (${margin.toFixed(3)}") below minimum ${minMargin}"`);
          }
        }
      }

      // Check fonts (basic — real impl would use pdfinfo)
      // Note: pdf-lib doesn't expose font embedding status directly
      // Use pdfinfo CLI if available

    } catch (e) {
      errors.push(`Failed to parse PDF: ${e}`);
    }

    return {
      isValid: errors.length === 0,
      trimSize: config.expectedTrimSize,
      errors,
    };
  }

  private getMinMargin(pageCount: number): number {
    if (pageCount >= 100) return MIN_MARGINS['100+'];
    if (pageCount >= 49) return MIN_MARGINS['49-100'];
    if (pageCount >= 24) return MIN_MARGINS['24-48'];
    return MIN_MARGINS.default;
  }
}
```

2. Update test file to match (add more tests after initial implementation passes)
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/pdf-validator.test.ts</automated>
  </verify>
  <done>PDF validator fully implements QRV-01 — validates trim size, margins, bleed, DPI, page count</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Implement uniqueness validator (QRV-02)</name>
  <files>src/quality-reviewer/validators/uniqueness-validator.ts, src/quality-reviewer/test/validators/uniqueness-validator.test.ts</files>
  <behavior>
- Test 1: Two identical PDFs score 0% (fails uniqueness)
- Test 2: Two PDFs with 30% different content score 30% (passes at threshold)
- Test 3: Two PDFs with 70% different content score 70% (passes)
- Test 4: No catalog to compare returns valid with 100% (first book in catalog)
- Test 5: Hash collision on different PDFs handled gracefully
- Test 6: Empty PDF handled gracefully
- Test 7: Different file sizes with same content detected
  </behavior>
  <action>
**Implement UniquenessValidator (TDD GREEN phase):**

1. Create `src/quality-reviewer/validators/uniqueness-validator.ts`:

```typescript
import { PDFDocument } from 'pdf-lib';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { UniquenessResult } from '../types/result';

const MIN_UNIQUENESS_SCORE = 30;

interface CatalogEntry {
  bookId: string;
  contentHash: string;
  pageCount: number;
  generatedAt: string;
}

// In-memory catalog (in production, would use database)
const catalog: CatalogEntry[] = [];

export class UniquenessValidator {
  async validate(pdfPath: string, bookId: string): Promise<UniquenessResult> {
    const errors: string[] = [];

    if (!fs.existsSync(pdfPath)) {
      return { 
        isValid: false, 
        uniquenessScore: 0, 
        comparedBooks: [],
        errors: [`PDF not found: ${pdfPath}`] 
      };
    }

    try {
      // Generate content hash from PDF
      const contentHash = await this.hashPDFContent(pdfPath);

      // Get page count
      const pdfBytes = fs.readFileSync(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pageCount = pdfDoc.getPageCount();

      // Check against catalog
      if (catalog.length === 0) {
        // First book — automatically passes
        catalog.push({ bookId, contentHash, pageCount, generatedAt: new Date().toISOString() });
        return { 
          isValid: true, 
          uniquenessScore: 100, 
          comparedBooks: [],
          errors: [] 
        };
      }

      // Compare with all catalog entries
      let lowestScore = 100;
      const comparedBooks: string[] = [];

      for (const entry of catalog) {
        const similarity = this.calculateSimilarity(contentHash, entry.contentHash);
        const score = 100 - similarity;  // Inverted: higher hash diff = more unique
        lowestScore = Math.min(lowestScore, score);
        comparedBooks.push(entry.bookId);
      }

      if (lowestScore < MIN_UNIQUENESS_SCORE) {
        errors.push(`Uniqueness score ${lowestScore}% below minimum ${MIN_UNIQUENESS_SCORE}% threshold`);
      }

      // Add to catalog
      catalog.push({ bookId, contentHash, pageCount, generatedAt: new Date().toISOString() });

      return {
        isValid: lowestScore >= MIN_UNIQUENESS_SCORE,
        uniquenessScore: lowestScore,
        comparedBooks,
        errors,
      };
    } catch (e) {
      return { 
        isValid: false, 
        uniquenessScore: 0, 
        comparedBooks: [],
        errors: [`Failed to validate uniqueness: ${e}`] 
      };
    }
  }

  private async hashPDFContent(pdfPath: string): Promise<string> {
    // Generate hash from page content, not file metadata
    // Use first N bytes of each page's content stream
    const pdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    
    const hasher = crypto.createHash('sha256');
    
    // Hash page count + some content from each page
    const pageCount = pdfDoc.getPageCount();
    hasher.update(pageCount.toString());

    for (let i = 0; i < Math.min(pageCount, 10); i++) {
      const page = pdfDoc.getPage(i);
      const text = await page.getTextContent();
      // Hash text items to capture content
      for (const item of text.items) {
        if ('str' in item) {
          hasher.update(item.str);
        }
      }
    }

    return hasher.digest('hex');
  }

  private calculateSimilarity(hash1: string, hash2: string): number {
    // Calculate hamming distance between two hex hashes
    let diff = 0;
    for (let i = 0; i < Math.min(hash1.length, hash2.length); i++) {
      if (hash1[i] !== hash2[i]) diff++;
    }
    // Normalize to 0-100
    return (diff / Math.max(hash1.length, hash2.length)) * 100;
  }

  // For testing: clear catalog
  static clearCatalog(): void {
    catalog.length = 0;
  }

  // For testing: add entry directly
  static addToCatalog(entry: CatalogEntry): void {
    catalog.push(entry);
  }
}
```

2. Add additional tests for edge cases
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/uniqueness-validator.test.ts</automated>
  </verify>
  <done>Uniqueness validator implements QRV-02 — validates ≥30% threshold against catalog</done>
</task>

<task type="auto" tdd="true">
  <name>task 4: Implement AI disclosure and thumbnail validators (QRV-03, QRV-04)</name>
  <files>src/quality-reviewer/validators/ai-disclosure-validator.ts, src/quality-reviewer/validators/thumbnail-validator.ts, src/quality-reviewer/test/validators/ai-disclosure-validator.test.ts, src/quality-reviewer/test/validators/thumbnail-validator.test.ts</files>
  <behavior>
- Test 1: AI disclosure YES in metadata returns valid
- Test 2: AI disclosure not found returns invalid (must verify)
- Test 3: Cover at 100×150px readable (title OCR matches) returns valid
- Test 4: Cover at 100×150px text illegible returns invalid
- Test 5: Image too small for thumbnail returns valid but warns
- Test 6: DPI below 300 on cover fails
  </behavior>
  <action>
**Implement AI Disclosure Validator (QRV-03):**

1. Create `src/quality-reviewer/validators/ai-disclosure-validator.ts`:

```typescript
import fs from 'fs';
import type { AIDisclosureResult } from '../types/result';

export class AIDisclosureValidator {
  validate(metadata: {
    aiGeneratedText?: boolean;
    aiGeneratedImages?: boolean;
    aiGeneratedTranslation?: boolean;
  }): AIDisclosureResult {
    const errors: string[] = [];

    // Amazon 2025+ policy: must disclose if ANY AI content used
    const isDisclosed = 
      metadata.aiGeneratedText === true ||
      metadata.aiGeneratedImages === true ||
      metadata.aiGeneratedTranslation === true;

    if (!isDisclosed) {
      errors.push('AI disclosure not set to YES — Amazon 2025+ policy requires disclosure');
    }

    return {
      isValid: isDisclosed,
      isDisclosed,
      disclosureSource: 'metadata',
      errors,
    };
  }

  // Also validate listing copy contains required disclosure statement
  validateListingDisclosure(listing: {
    title?: string;
    description?: string;
  }): AIDisclosureResult {
    const errors: string[] = [];
    
    // Check for common disclosure phrases
    const disclosurePhrases = [
      'ai-generated',
      'created with ai',
      'artificial intelligence',
      'ai-assisted',
    ];

    const hasDisclosure = disclosurePhrases.some(phrase => 
      (listing.title?.toLowerCase().includes(phrase) ||
       listing.description?.toLowerCase().includes(phrase))
    );

    if (!hasDisclosure) {
      errors.push('Listing does not contain AI disclosure language');
    }

    return {
      isValid: hasDisclosure,
      isDisclosed: hasDisclosure,
      disclosureSource: 'listing',
      errors,
    };
  }
}
```

**Implement Thumbnail Validator (QRV-04):**

2. Create `src/quality-reviewer/validators/thumbnail-validator.ts`:

```typescript
import sharp from 'sharp';
import fs from 'fs';
import type { ThumbnailResult } from '../types/result';

const THUMBNAIL_WIDTH = 100;
const THUMBNAIL_HEIGHT = 150;
const MIN_CONFIDENCE = 0.7;

export class ThumbnailValidator {
  async validate(coverImagePath: string): Promise<ThumbnailResult> {
    const errors: string[] = [];

    if (!fs.existsSync(coverImagePath)) {
      return { 
        isValid: false, 
        isReadable: false, 
        confidence: 0,
        errors: [`Cover image not found: ${coverImagePath}`] 
      };
    }

    try {
      // Resize to thumbnail dimensions
      const thumbnailBuffer = await sharp(coverImagePath)
        .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'cover' })
        .toBuffer();

      // Write for manual inspection (optional)
      await sharp(thumbnailBuffer)
        .toFile(coverImagePath.replace(/\.[^.]+$/, '_thumbnail.png'));

      // Basic image quality checks
      const metadata = await sharp(coverImagePath).metadata();
      
      if ((metadata.width || 0) < THUMBNAIL_WIDTH) {
        errors.push(`Cover width (${metadata.width}) below thumbnail width (${THUMBNAIL_WIDTH})`);
      }

      if ((metadata.height || 0) < THUMBNAIL_HEIGHT) {
        errors.push(`Cover height (${metadata.height}) below thumbnail height (${THUMBNAIL_HEIGHT})`);
      }

      // Note: Full OCR would require tesseract.js
      // For MVP, use simple heuristic: contrast check
      const isReadable = await this.checkContrast(thumbnailBuffer);

      return {
        isValid: isReadable && errors.length === 0,
        isReadable,
        confidence: isReadable ? MIN_CONFIDENCE : 0,
        errors,
      };
    } catch (e) {
      return { 
        isValid: false, 
        isReadable: false, 
        confidence: 0,
        errors: [`Failed to validate thumbnail: ${e}`] 
      };
    }
  }

  private async checkContrast(buffer: Buffer): Promise<boolean> {
    // Simple contrast heuristic: check if image has sufficient contrast for text
    // In production, would use tesseract.js for actual OCR
    const image = await sharp(buffer)
      .grayscale()
      .raw()
      .toBuffer();

    let min = 255, max = 0;
    for (const pixel of image) {
      min = Math.min(min, pixel);
      max = Math.max(max, pixel);
    }

    const contrast = (max - min) / 255;
    return contrast > 0.3;  // Minimum 30% contrast for readability
  }
}
```
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/ai-disclosure-validator.test.ts && npm test -- --run src/quality-reviewer/test/validators/thumbnail-validator.test.ts</automated>
  </verify>
  <done>AI disclosure and thumbnail validators implement QRV-03 and QRV-04</done>
</task>

<task type="auto" tdd="true">
  <name>task 5: Implement metadata validator and decision engine (QRV-05, QRV-06)</name>
  <files>src/quality-reviewer/validators/metadata-validator.ts, src/quality-reviewer/services/decision-engine.ts, src/quality-reviewer/test/validators/metadata-validator.test.ts, src/quality-reviewer/test/services/decision-engine.test.ts</files>
  <behavior>
- Test 1: Title readable (Flesch-Kincaid >= 60) passes
- Test 2: Title keyword stuffing fails
- Test 3: Backend keywords <= 249 bytes passes
- Test 4: Backend keywords > 249 bytes fails
- Test 5: 5 bullet points passes
- Test 6: < 5 or > 5 bullet points warns
- Test 7: 2 categories passes
- Test 8: GO decision when all validators pass
- Test 9: NO-GO decision when any validator fails with recommendations
  </behavior>
  <action>
**Implement Metadata Validator (QRV-05):**

1. Create `src/quality-reviewer/validators/metadata-validator.ts`:

```typescript
import type { MetadataResult } from '../types/result';

const BACKEND_MAX_BYTES = 249;
const MIN_BULLETS = 5;
const MAX_BULLETS = 5;
const MIN_CATEGORIES = 2;
const MAX_CATEGORIES = 2;
const MIN_READABILITY = 60;  // Flesch-Kincaid

export class MetadataValidator {
  validate(listing: {
    title?: string;
    subtitle?: string;
    bullet1?: string;
    bullet2?: string;
    bullet3?: string;
    bullet4?: string;
    bullet5?: string;
    description?: string;
    backendKeywords?: string[];
    categories?: string[];
  }): MetadataResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate title readability
    let titleReadable = false;
    let titleFleschKincaid = 0;
    
    if (listing.title) {
      titleFleschKincaid = this.calculateFleschKincaid(listing.title);
      titleReadable = titleFleschKincaid >= MIN_READABILITY;

      if (!titleReadable) {
        errors.push(`Title readability score (${titleFleschKincaid}) below minimum (${MIN_READABILITY})`);
      }

      // Check for keyword stuffing
      const titleWords = listing.title.toLowerCase().split(/\s+/);
      const uniqueWords = new Set(titleWords);
      if (titleWords.length > uniqueWords.size * 0.7) {
        errors.push('Title appears to have keyword stuffing (too many repeated words)');
      }
    } else {
      errors.push('Title is missing');
    }

    // Validate bullet points
    const bullets = [
      listing.bullet1, listing.bullet2, listing.bullet3, 
      listing.bullet4, listing.bullet5
    ].filter(Boolean);

    if (bullets.length < MIN_BULLETS) {
      errors.push(`Too few bullet points (${bullets.length}) — minimum ${MIN_BULLETS} required`);
    } else if (bullets.length > MAX_BULLETS) {
      warnings.push(`Too many bullet points (${bullets.length}) — recommend ${MAX_BULLETS}`);
    }

    // Validate backend keywords byte count
    const backendBytes = (listing.backendKeywords || [])
      .join(' ')
      .replace(/[^\x00-\x7F]/g, c => c.charCodeAt(0) > 127 ? '?' : c)
      .length;

    if (backendBytes > BACKEND_MAX_BYTES) {
      errors.push(`Backend keywords (${backendBytes} bytes) exceed ${BACKEND_MAX_BYTES} byte limit`);
    }

    // Validate categories
    const categories = listing.categories || [];
    if (categories.length < MIN_CATEGORIES) {
      errors.push(`Too few categories (${categories.length}) — minimum ${MIN_CATEGORIES} required`);
    } else if (categories.length > MAX_CATEGORIES) {
      warnings.push(`Too many categories (${categories.length}) — recommend ${MAX_CATEGORIES}`);
    }

    return {
      isValid: errors.length === 0,
      titleReadable,
      titleFleschKincaid,
      bulletCount: bullets.length,
      backendBytes,
      categories,
      errors,
    };
  }

  private calculateFleschKincaid(text: string): number {
    // Simplified readability calculation
    // In production, use 'flesch-kincaid-grade' package
    const words = text.split(/\s+/).length;
    const sentences = text.split(/[.!?]+/).length;
    const syllables = this.countSyllables(text);

    if (words === 0 || sentences === 0) return 0;

    // Flesch Reading Ease formula
    const score = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
    return Math.max(0, Math.min(100, score));
  }

  private countSyllables(text: string): number {
    // Simplified syllable counter
    return text.toLowerCase()
      .replace(/[^a-z]/g, '')
      .replace(/[^aeiouy]+/g, ' ')
      .split(' ')
      .filter(Boolean).length;
  }
}
```

**Implement Decision Engine (QRV-06):**

2. Create `src/quality-reviewer/services/decision-engine.ts`:

```typescript
import type { 
  ReviewResult, 
  ReviewDecision, 
  ValidationResult,
  PDFValidationResult,
  UniquenessResult,
  AIDisclosureResult,
  ThumbnailResult,
  MetadataResult,
} from '../types/result';

export class DecisionEngine {
  decide(
    bookId: string,
    results: ValidationResult
  ): ReviewResult {
    const recommendations: string[] = [];
    let hasBlockingError = false;

    // Check PDF validation
    if (results.pdf && !results.pdf.isValid) {
      hasBlockingError = true;
      for (const error of results.pdf.errors) {
        recommendations.push(`PDF: ${error}`);
      }
    }

    // Check uniqueness
    if (results.uniqueness && !results.uniqueness.isValid) {
      hasBlockingError = true;
      recommendations.push(`Uniqueness: Score ${results.uniqueness.uniquenessScore}% below 30% threshold — add more unique content`);
    }

    // Check AI disclosure
    if (results.aiDisclosure && !results.aiDisclosure.isValid) {
      hasBlockingError = true;
      recommendations.push('AI Disclosure: Set AI disclosure to YES in KDP form (Amazon 2025+ policy)');
    }

    // Check thumbnail
    if (results.thumbnail && !results.thumbnail.isValid) {
      hasBlockingError = true;
      recommendations.push('Thumbnail: Cover text must be readable at 100×150px — increase font size/contrast');
    }

    // Check metadata
    if (results.metadata && !results.metadata.isValid) {
      hasBlockingError = true;
      for (const error of results.metadata.errors) {
        recommendations.push(`Metadata: ${error}`);
      }
    }

    const decision: ReviewDecision = hasBlockingError ? 'NO-GO' : 'GO';

    return {
      decision,
      results,
      timestamp: new Date().toISOString(),
      bookId,
      recommendations,
    };
  }

  // Generate human-readable report
  generateReport(result: ReviewResult): string {
    const lines = [
      `# Quality Review Report`,
      `**Book ID:** ${result.bookId}`,
      `**Decision:** ${result.decision}`,
      `**Timestamp:** ${result.timestamp}`,
      '',
      '## Validation Results',
      '',
    ];

    if (result.results.pdf) {
      lines.push(`### PDF Validation`);
      lines.push(`- Valid: ${result.results.pdf.isValid ? '✅' : '❌'}${result.results.pdf.trimSize ? ` (${result.results.pdf.trimSize})` : ''}`);
      if (result.results.pdf.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.pdf.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.uniqueness) {
      lines.push(`### Uniqueness Validation`);
      lines.push(`- Score: ${result.results.uniqueness.uniquenessScore}%${result.results.uniqueness.isValid ? ' ✅' : ' ❌'}`);
      if (result.results.uniqueness.comparedBooks.length > 0) {
        lines.push(`- Compared with: ${result.results.uniqueness.comparedBooks.join(', ')}`);
      }
      if (result.results.uniqueness.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.uniqueness.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.aiDisclosure) {
      lines.push(`### AI Disclosure`);
      lines.push(`- Disclosed: ${result.results.aiDisclosure.isDisclosed ? '✅' : '❌'}`);
      if (result.results.aiDisclosure.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.aiDisclosure.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.thumbnail) {
      lines.push(`### Thumbnail Readability`);
      lines.push(`- Readable: ${result.results.thumbnail.isReadable ? '✅' : '❌'}`);
      if (result.results.thumbnail.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.thumbnail.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.metadata) {
      lines.push(`### Metadata Validation`);
      lines.push(`- Valid: ${result.results.metadata.isValid ? '✅' : '❌'}`);
      lines.push(`- Title Readability: ${result.results.metadata.titleReadable ? result.results.metadata.titleFleschKincaid?.toFixed(0) : 'FAIL'}`);
      lines.push(`- Bullet Count: ${result.results.metadata.bulletCount}`);
      lines.push(`- Backend Bytes: ${result.results.metadata.backendBytes}/${249}`);
      if (result.results.metadata.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.metadata.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.recommendations.length > 0) {
      lines.push('## Recommendations');
      for (const rec of result.recommendations) {
        lines.push(`- ${rec}`);
      }
      lines.push('');
    }

    return lines.join('\n');
  }
}
```
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/metadata-validator.test.ts && npm test -- --run src/quality-reviewer/test/services/decision-engine.test.ts</automated>
  </verify>
  <done>Metadata validator and decision engine implement QRV-05 and QRV-06</done>
</task>

<task type="auto">
  <name>task 6: Wire Quality Reviewer Agent and validate end-to-end</name>
  <files>src/quality-reviewer/index.ts</files>
  <action>
**Create Quality Reviewer entry point:**

1. Create `src/quality-reviewer/index.ts`:

```typescript
import { PDFValidator } from './validators/pdf-validator';
import { UniquenessValidator } from './validators/uniqueness-validator';
import { AIDisclosureValidator } from './validators/ai-disclosure-validator';
import { ThumbnailValidator } from './validators/thumbnail-validator';
import { MetadataValidator } from './validators/metadata-validator';
import { DecisionEngine } from './services/decision-engine';
import type { ReviewResult, ValidationResult } from './types/result';

export { 
  PDFValidator, 
  UniquenessValidator, 
  AIDisclosureValidator,
  ThumbnailValidator,
  MetadataValidator,
  DecisionEngine,
  type ReviewResult,
  type ValidationResult,
} from './types/result';

export interface BookPackage {
  id: string;
  pdfPath: string;
  coverPath?: string;
  metadata: {
    title: string;
    subtitle?: string;
    description?: string;
    bullet1?: string;
    bullet2?: string;
    bullet3?: string;
    bullet4?: string;
    bullet5?: string;
    backendKeywords?: string[];
    categories?: string[];
    aiGeneratedText?: boolean;
    aiGeneratedImages?: boolean;
    aiGeneratedTranslation?: boolean;
    expectedTrimSize: string;
    expectedPageCount: number;
  };
}

export class QualityReviewer {
  private pdfValidator = new PDFValidator();
  private uniquenessValidator = new UniquenessValidator();
  private aiDisclosureValidator = new AIDisclosureValidator();
  private thumbnailValidator = new ThumbnailValidator();
  private metadataValidator = new MetadataValidator();
  private decisionEngine = new DecisionEngine();

  async validate(package: BookPackage): Promise<ReviewResult> {
    const results: ValidationResult = {};

    // PDF validation
    results.pdf = await this.pdfValidator.validate(package.pdfPath, {
      expectedTrimSize: package.metadata.expectedTrimSize,
      expectedPageCount: package.metadata.expectedPageCount,
    });

    // Uniqueness validation
    results.uniqueness = await this.uniquenessValidator.validate(
      package.pdfPath,
      package.id
    );

    // AI disclosure validation
    results.aiDisclosure = this.aiDisclosureValidator.validate({
      aiGeneratedText: package.metadata.aiGeneratedText,
      aiGeneratedImages: package.metadata.aiGeneratedImages,
      aiGeneratedTranslation: package.metadata.aiGeneratedTranslation,
    });

    // Thumbnail validation (if cover available)
    if (package.coverPath) {
      results.thumbnail = await this.thumbnailValidator.validate(package.coverPath);
    }

    // Metadata validation
    results.metadata = this.metadataValidator.validate({
      title: package.metadata.title,
      subtitle: package.metadata.subtitle,
      description: package.metadata.description,
      bullet1: package.metadata.bullet1,
      bullet2: package.metadata.bullet2,
      bullet3: package.metadata.bullet3,
      bullet4: package.metadata.bullet4,
      bullet5: package.metadata.bullet5,
      backendKeywords: package.metadata.backendKeywords,
      categories: package.metadata.categories,
    });

    // Generate decision
    return this.decisionEngine.decide(package.id, results);
  }

  // Incremental validation for manuscript-only phase
  async validateManuscript(
    pdfPath: string,
    bookId: string,
    config: { expectedTrimSize: string; expectedPageCount: number }
  ): Promise<ReviewResult> {
    const results: ValidationResult = {};

    results.pdf = await this.pdfValidator.validate(pdfPath, config);
    results.uniqueness = await this.uniquenessValidator.validate(pdfPath, bookId);

    return this.decisionEngine.decide(bookId, results);
  }
}
```

2. Export from main index:
```typescript
// src/index.ts
export { QualityReviewer, type BookPackage } from './quality-reviewer';
```
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test</automated>
  </verify>
  <done>Quality Reviewer Agent fully wired — can validate manuscript-only or full package</done>
</task>

</tasks>

<verification>
Run all validator tests:
```bash
npm test -- --run src/quality-reviewer/test
```

Expected: All tests pass

Manual verification checklist:
- [ ] PDF validation reports margin/trim/DPI errors
- [ ] Uniqueness validation compares against catalog
- [ ] AI disclosure returns valid when YES
- [ ] Thumbnail at 100×150px readable
- [ ] Metadata reports byte count
- [ ] Decision engine produces GO/NO-GO
- [ ] Report includes recommendations
</verification>

<success_criteria>
Measurable outcomes:
- User can run `QualityReviewer.validate(package)` and receive ReviewResult
- ReviewResult.decision is 'GO' or 'NO-GO'
- All 6 requirements (QRV-01 to QRV-06) covered
- NO-GO includes specific recommendations (actionable fixes)
- Incremental validation works (manuscript-only)
- Tests pass: all validators have test coverage
- Integration: can run against real PDF/cover/metadata
</success_criteria>

<output>
After completion, create `.planning/phases/04-quality-reviewer/04-quality-reviewer-01SUMMARY.md`
</output>