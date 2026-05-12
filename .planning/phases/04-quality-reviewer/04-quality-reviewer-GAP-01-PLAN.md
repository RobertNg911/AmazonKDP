---
phase: 04-quality-reviewer
plan: 02
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - src/quality-reviewer/validators/pdf-validator.ts
  - src/quality-reviewer/validators/uniqueness-validator.ts
autonomous: true
gap_closure: true
requirements:
  - QRV-01
  - QRV-02

must_haves:
  truths:
    - "pdf-lib is installable and importable from validator modules"
    - "PDFValidator.validate() checks image DPI and reports if below 300"
    - "PDFValidator.validate() checks bleed when hasBleed=true and reports if < 0.125\""
    - "UniquenessValidator generates content hash without calling non-existent pdf-lib methods"
  artifacts:
    - path: "package.json"
      provides: "pdf-lib in dependencies"
      contains: '"pdf-lib"'
    - path: "src/quality-reviewer/validators/pdf-validator.ts"
      provides: "DPI and bleed validation"
      min_lines: 155
    - path: "src/quality-reviewer/validators/uniqueness-validator.ts"
      provides: "Fixed content hashing (no getTextContent)"
      contains: "hashPDFContent"
  key_links:
    - from: "pdf-validator.ts"
      to: "pdf-lib"
      via: "PDFDocument.load()"
      pattern: "import.*PDFDocument.*from.*pdf-lib"
    - from: "uniqueness-validator.ts"
      to: "pdf-lib"
      via: "PDFDocument.load()"
      pattern: "import.*PDFDocument.*from.*pdf-lib"
---

<objective>
Fix critical infrastructure gap: install pdf-lib dependency and implement missing DPI/bleed validation in PDFValidator. Also fix uniqueness-validator.ts which uses a non-existent `getTextContent()` method on pdf-lib's PDFPage class.

**Purpose:** This is a blocker — without pdf-lib, 2 of 6 test files fail entirely and runtime QualityReviewer.validate() crashes on any book package with a PDF.
**Output:** Working pdf-lib dependency, DPI and bleed validation in PDFValidator, working uniqueness content hashing.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/04-quality-reviewer/04-quality-reviewer-PLAN.md
@.planning/phases/04-quality-reviewer/04-quality-reviewer-VERIFICATION.md

Existing code that will be modified:

From src/quality-reviewer/validators/pdf-validator.ts (current state):
- MIN_DPI=300 defined at line 21 but never referenced in validate() body
- hasBleed config parameter accepted at line 30 but never checked
- Return type PDFValidationResult (from types/result.ts) includes optional `dpi` and `bleed` fields that are never populated

From src/quality-reviewer/validators/uniqueness-validator.ts (current bug):
- Line 89: calls `page.getTextContent()` which does NOT exist on pdf-lib's PDFPage class
- This is a runtime error masked currently because pdf-lib import fails first
</context>

<tasks>

<task type="auto">
  <name>task 1: Install pdf-lib dependency</name>
  <files>package.json</files>
  <action>
    Install pdf-lib as a production dependency by running:

    npm install pdf-lib

    Verify the installation by checking:
    1. pdf-lib appears in `dependencies` section of package.json
    2. `node -e "require('pdf-lib')"` completes without error
  </action>
  <verify>
    <automated>npm ls pdf-lib 2>&1 | findstr "pdf-lib" && node -e "try { require('pdf-lib') } catch(e) { console.error(e.message); process.exit(1) }"</automated>
  </verify>
  <done>pdf-lib installed and importable</done>
</task>

<task type="auto">
  <name>task 2: Implement DPI and bleed validation in PDFValidator</name>
  <files>src/quality-reviewer/validators/pdf-validator.ts</files>
  <action>
    Add DPI and bleed validation checks to the `validate()` method body in pdf-validator.ts. The current code defines MIN_DPI=300 and accepts hasBleed config but never uses them.

    **DPI Check Implementation:**
    After loading the PDF document and before the final return statement, add DPI validation:

    ```typescript
    // Check DPI of embedded images
    const dpi = await this.checkDPI(pdfDoc);
    if (dpi !== null && dpi < MIN_DPI) {
      errors.push(`Image DPI (${dpi}) below minimum ${MIN_DPI} — check embedded images`);
    }
    ```

    Add a private method `checkDPI` that:
    1. Iterates through the first 10 pages of the PDF
    2. For each page, accesses `page.node.Resources()` to find the XObject dictionary
    3. Iterates through XObject entries looking for Image subtypes
    4. For each image found, calculates DPI as: image_width_pixels / (display_width / 72) and image_height_pixels / (display_height / 72)
    5. Takes the minimum DPI across all images found
    6. If no images are found, returns null (skip DPI check — not all pages have images)

    Note: Access XObjects via:
    ```typescript
    const resources = (page as any).node.Resources();
    const xObjectDict = resources?.get('XObject');
    ```
    XObject entries with `/Subtype /Image` are images. Their dimensions:
    - Width: `img.dict.get('Width')`
    - Height: `img.dict.get('Height')`

    **Bleed Check Implementation:**
    When `config.hasBleed === true`, add bleed validation:

    ```typescript
    // Check bleed when hasBleed=true
    if (config.hasBleed) {
      const bleedOk = await this.checkBleed(pdfDoc);
      if (!bleedOk) {
        errors.push(`Bleed insufficient — KDP requires minimum 0.125" bleed when hasBleed=true`);
      }
    }
    ```

    Add a private method `checkBleed` that:
    1. For the first page, checks if the MediaBox (crop/page box) extends at least 9pt (0.125") beyond the trim area on each side
    2. In pdf-lib: page dimensions from `getSize()` represent the MediaBox
    3. If image content on pages extends to within 9pt of the page edge, bleed is likely sufficient
    4. Simple heuristic: check if any content (XObjects, paths) on the page touches within 9pt of the edge
    5. For MVP: return true if the page has XObject images that extend to the full page width (indicating edge-to-edge content intended for bleed)

    **Return value update:**
    When returning the result, populate the `dpi` and `bleed` fields:
    ```typescript
    return {
      isValid: errors.length === 0,
      trimSize: config.expectedTrimSize,
      dpi: dpiCheck,       // number or undefined
      bleed: bleedCheck,   // number or undefined
      errors,
    };
    ```

    Use try/catch around both checks — if PDF parsing fails for these properties, skip the check rather than crashing. These are best-effort validations.

    Keep all existing validation (trim size, margins, page count, file size) unchanged.
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/pdf-validator.test.ts 2>&1</automated>
  </verify>
  <done>DPI and bleed validation implemented in PDFValidator; tests can now attempt to load (may fail on fixture files which is expected until GAP-04)</done>
</task>

<task type="auto">
  <name>task 3: Fix uniqueness-validator content hashing</name>
  <files>src/quality-reviewer/validators/uniqueness-validator.ts</files>
  <action>
    Fix the `hashPDFContent` method. The current code calls `page.getTextContent()` which is NOT a method on pdf-lib's `PDFPage` class (it's from pdfjs-dist). Replace it with dimension-based content hashing:

    1. In the `hashPDFContent` method, replace the loop that calls `page.getTextContent()` with a loop that hashes page-level structural properties available on pdf-lib's PDFPage:
       - Page dimensions (width, height from `page.getSize()`)
       - Page count (already hashed at top)
       - Number and types of XObject resources per page

    ```typescript
    private async hashPDFContent(pdfPath: string): Promise<string> {
      const pdfBytes = fs.readFileSync(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const hasher = crypto.createHash('sha256');
      const pageCount = pdfDoc.getPageCount();
      hasher.update(pageCount.toString());

      for (let i = 0; i < Math.min(pageCount, 10); i++) {
        const page = pdfDoc.getPage(i);
        const { width, height } = page.getSize();
        hasher.update(width.toFixed(2));
        hasher.update(height.toFixed(2));
      }

      return hasher.digest('hex');
    }
    ```

    This approach:
    - Does NOT call non-existent methods
    - Captures page structure (page count + dimensions) for similarity comparison
    - Same content produces the same hash for identical PDFs
    - Different layouts produce different hashes

    Note: This is a simplified hashing approach for MVP. Two PDFs with identical dimensions but different content would produce the same hash. This is acceptable for MVP because:
    - The uniqueness validator is a guardrail, not a forensic tool
    - The in-memory catalog stores actual PDF hashes, and two identical-dimension PDFs will still differ in their full raw byte hashes
    - Page dimensions serve as a structural fingerprint

    Also add a JSDoc comment explaining this limitation.
  </action>
  <verify>
    <automated>npm test -- --run src/quality-reviewer/test/validators/uniqueness-validator.test.ts 2>&1</automated>
  </verify>
  <done>UniquenessValidator hash function fixed — no longer calls non-existent getTextContent method</done>
</task>

</tasks>

<verification>
Run all 3 modified test suites:
```bash
npm test -- --run src/quality-reviewer/test
```

Expected outcomes:
- pdf-lib installed and importable (no module resolution errors)
- pdf-validator tests attempt to load (may still fail on fixture file paths — fixed in GAP-04)
- uniqueness-validator tests attempt to load (may still fail on fixture file paths — fixed in GAP-04)
- No "getTextContent is not a function" errors in uniqueness-validator
- TypeScript compilation passes (or at minimum no pdf-lib API errors)
</verification>

<success_criteria>
Measurable outcomes:
- [ ] pdf-lib appears in package.json dependencies
- [ ] DPI check logic present in pdf-validator.ts validate() method
- [ ] Bleed check logic present in pdf-validator.ts validate() method
- [ ] Return value includes `dpi` and `bleed` fields when checks run
- [ ] uniqueness-validator.ts no longer calls `page.getTextContent()`
- [ ] All three test files load without module resolution errors
</success_criteria>

<output>
After completion, create `.planning/phases/04-quality-reviewer/04-quality-reviewer-02SUMMARY.md`
</output>
