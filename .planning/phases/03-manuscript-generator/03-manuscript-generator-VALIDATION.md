# Manuscript Generator Validation Document

**Phase:** 03-manuscript-generator
**Requirements:** MGN-01, MGN-02, MGN-03, MGN-04, MGN-05
**Created:** 2026-05-11

---

## Overview

This document describes the validation approach for all 5 Manuscript Generator (MGN) requirements:

| Requirement | Description | Validation Method |
|-------------|-------------|-------------------|
| MGN-01 | Generate journal interiors (lined, dotted, blank, grid, planner) | Automated PDF generation + visual inspection |
| MGN-02 | Generate activity book pages (maze, sudoku, wordsearch, crossword) | Algorithm correctness tests + PDF output validation |
| MGN-03 | KDP-compliant PDF output (trim size, margins, bleed, DPI, even page count) | KDP spec validator (trim, margins, bleed, DPI, page count) |
| MGN-04 | Per-book uniqueness enforcement (≥30% unique interior content) | Cross-catalog checksum comparison |
| MGN-05 | Font embedding validation | Font embedding validator (embedded fonts check) |

---

## Validation Strategy

### MGN-01: Journal Interior Generation

**Requirement:** Generate lined, dotted, blank, grid, and planner journal pages as valid PDFs

**Validation Approach:**

1. **TDD Tests** (`src/manuscript-generator/test/generators/journal-generator.test.ts`):
   - Test each JournalType produces valid PDF output
   - Verify PDF syntax is correct (not corrupt)
   - Check file size is reasonable (>0 bytes)

2. **Manual Verification:**
   - Open generated PDFs in PDF reader
   - Verify line spacing matches config
   - Check page count is even

3. **Success Criteria:**
   - All 5 journal types generate without errors
   - PDFs open in standard PDF readers
   - Page content renders correctly

---

### MGN-02: Activity Page Generation

**Requirement:** Generate maze, sudoku, word search, and crossword activity pages as valid PDFs

**Validation Approach:**

1. **Algorithm Tests** (`src/manuscript-generator/test/generators/activity-generator.test.ts`):
   - Maze: verify valid path from start to end
   - Sudoku: verify puzzle is solvable (has unique solution)
   - Wordsearch: verify all words placed and can be found

2. **PDF Generation Tests:**
   - Verify activity pages render correctly
   - Check grid/layout scaling for different trim sizes

3. **Success Criteria:**
   - All 4 activity types generate correctly
   - Puzzles are solvable/valid
   - PDF output is visually correct

---

### MGN-03: KDP Spec Validation

**Requirement:** PDFKit output — KDP-compliant trim size, margins, bleed, DPI

**Validation Approach:**

1. **KDP Spec Validator** (`src/manuscript-generator/validators/kdp-spec-validator.ts`):

   | Spec | KDP Requirement | Validation |
   |------|------------------|------------|
   | Trim Size | Must match KDP listing exactly | Enum validation against allowed sizes |
   | Page Count | Even number, 24-828 pages | Modulo check + range validation |
   | Margins | 0.75" standard (24-99 pages), 0.375" gutter (100+ pages) | Compare against minimums |
   | Bleed | 0.125" (9pt) for edge-to-edge content | Check if bleed region present |
   | DPI | 300 minimum for images | Calculate from pixel dimensions |

2. **Integration:**
   - Run validator after PDF generation
   - Block upload if validation fails
   - Provide detailed error messages

3. **Success Criteria:**
   - Validator detects all KDP spec violations
   - Pass/fail report with specific issues
   - No false positives for valid PDFs

---

### MGN-04: Uniqueness Enforcement

**Requirement:** Per-book uniqueness enforcement (≥30% unique interior content)

**Validation Approach:**

1. **Uniqueness Checker** (`src/manuscript-generator/validators/uniqueness-checker.ts`):

   ```
   Algorithm:
   1. Compute SHA-256 checksum of entire PDF file
   2. Compare to all books in catalog
   3. Calculate uniqueness percentage: (1 - matching_chunks/total_chunks) * 100
   4. Block if uniqueness < 30%
   ```

2. **Cross-Catalog Comparison:**
   - Maintain catalog of all generated books (checksums)
   - Check new book against entire catalog before approval
   - Store checksums in catalog for future comparisons

3. **Thresholds:**
   - **≥30% unique:** Pass (book can be published)
   - **<30% unique:** Fail (rejected as duplicate content)

4. **Success Criteria:**
   - Correctly identifies similar books
   - Threshold enforced accurately
   - No false positives on genuinely unique content

**Reference:** Pitfalls.md — Pitfall 1: Duplicate Content Flood → Account Termination

---

### MGN-05: Font Embedding Validation

**Requirement:** Font embedding (including non-Latin if targeting international)

**Validation Approach:**

1. **Font Validator** (`src/manuscript-generator/validators/font-validator.ts`):

   | Check | Method |
   |-------|--------|
   | Embedded Fonts | Parse pdfinfo -fonts output |
   | Subset Detection | Check for "subset" in font metadata |
   | Non-Latin Fonts | Detect CJK/Arabic font names |

2. **Validation Criteria:**
   - **All fonts must be embedded:** KDP requirement
   - **Full embedding preferred over subset:** Better compatibility
   - **Non-Latin fonts:** Required for international markets

3. **Tools:**
   - Primary: `pdfinfo -fonts` (from poppler-utils)
   - Fallback: Basic file content check

4. **Success Criteria:**
   - Detects non-embedded fonts
   - Warns on subset fonts
   - Reports all fonts in PDF

---

## Validation Pipeline

### Generation → Validation Flow

```
[Book Config]
      │
      ▼
┌─────────────────┐
│ Generate PDF   │ ──► MGN-01/MGN-02 validation
│ (PDFKit)       │
└─────────────────┘
      │
      ▼
┌─────────────────┐
│ KDP Spec       │ ──► MGN-03 validation
│ Validator      │      (trim, margins, bleed, DPI)
└─────────────────┘
      │
      ▼
┌─────────────────┐
│ Uniqueness     │ ──► MGN-04 validation
│ Checker        │      (≥30% threshold)
└─────────────────┘
      │
      ▼
┌─────────────────┐
│ Font Validator │ ──► MGN-05 validation
│                 │      (embedded fonts)
└─────────────────┘
      │
      ▼
   [PASS/FAIL]
```

### Exit Criteria

A manuscript passes validation only if:
- ✅ MGN-01: Generates all 5 journal types successfully
- ✅ MGN-02: Generates all 4 activity types successfully
- ✅ MGN-03: KDP spec validator returns `valid: true`
- ✅ MGN-04: Uniqueness checker returns `unique: true` (≥30%)
- ✅ MGN-05: Font validator returns `valid: true`

---

## Testing Checklist

- [ ] MGN-01: All 5 journal types generate valid PDFs
- [ ] MGN-02: All 4 activity types generate valid PDFs with correct puzzles
- [ ] MGN-03: KDP spec validator detects violations (trim, margins, bleed, DPI, page count)
- [ ] MGN-04: Uniqueness checker rejects books with <30% uniqueness
- [ ] MGN-05: Font validator detects non-embedded fonts

---

## Related Documents

- `@.planning/REQUIREMENTS.md` — Full requirement specifications
- `@.planning/research/PITFALLS.md` — Pitfall 1 (duplicate content), Pitfall 3 (PDF technical rejection)
- `@.planning/phases/03-manuscript-generator/03-manuscript-generator-RESEARCH.md` — Research findings
- `@.planning/phases/03-manuscript-generator/03-manuscript-generator-01-PLAN.md` — Implementation plan

---

*Last updated: 2026-05-11*