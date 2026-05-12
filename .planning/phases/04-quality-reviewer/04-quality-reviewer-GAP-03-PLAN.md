---
phase: 04-quality-reviewer
plan: 04
type: execute
wave: 1
depends_on: []
files_modified:
  - src/index.ts
  - .planning/REQUIREMENTS.md
autonomous: true
gap_closure: true
requirements:
  - QRV-01
  - QRV-02
  - QRV-03
  - QRV-04
  - QRV-05
  - QRV-06

must_haves:
  truths:
    - "QualityReviewer is importable from the main package entry point (src/index.ts)"
    - "REQUIREMENTS.md marks QRV-01 through QRV-06 as complete ([x])"
  artifacts:
    - path: "src/index.ts"
      provides: "Re-export of QualityReviewer and BookPackage"
      contains: "QualityReviewer"
    - path: ".planning/REQUIREMENTS.md"
      provides: "Updated requirement status for QRV requirements"
      contains: "QRV-01"
  key_links:
    - from: "src/index.ts"
      to: "src/quality-reviewer/index.ts"
      via: "re-export"
      pattern: "export.*from.*'./quality-reviewer"
---

<objective>
Restore QualityReviewer re-export from src/index.ts (overwritten by Phase 5) and update REQUIREMENTS.md to mark QRV requirements as complete.

**Purpose:** Without the re-export, consumers cannot import QualityReviewer from the main package entry. REQUIREMENTS.md must reflect actual completion status for accurate progress tracking.
**Output:** QualityReviewer importable from `@/index`, QRV requirements marked complete.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/04-quality-reviewer/04-quality-reviewer-VERIFICATION.md

Current src/index.ts (30 lines — overwritten by Phase 5 Cover & Listing):
- Lines 1-30: Contains exports for CoverDesigner, ListingCopywriter, and related tools
- Missing: any reference to QualityReviewer from Phase 4

Current .planning/REQUIREMENTS.md lines 40-45:
- QRV-01 through QRV-06 all marked as `[ ]` (not done)
</context>

<tasks>

<task type="auto">
  <name>task 1: Add QualityReviewer re-export to src/index.ts</name>
  <files>src/index.ts</files>
  <action>
    Add QualityReviewer and BookPackage re-export to src/index.ts. Append at the end of the file, after the last existing export.

    The file currently ends with:
    ```typescript
    export { checkListingConsistency, getConsistencySummary } from './tools/listing-consistency-checker';
    ```

    Add after that line:
    ```typescript

    // Quality Reviewer (Phase 4)
    export { QualityReviewer } from './quality-reviewer/index';
    export type { BookPackage, ReviewResult } from './quality-reviewer/types/result';
    ```

    This adds:
    1. `QualityReviewer` class export (the main agent entry point)
    2. `BookPackage` type export (the input type for validate())
    3. `ReviewResult` type export (the return type)

    Do NOT remove any existing Phase 5 exports. Just append the new lines.
  </action>
  <verify>
    <automated>npx tsx -e "import { QualityReviewer } from './src/index'; console.log('QualityReviewer imported successfully from src/index.ts');"</automated>
  </verify>
  <done>QualityReviewer and related types re-exported from src/index.ts</done>
</task>

<task type="auto">
  <name>task 2: Update REQUIREMENTS.md to mark QRV requirements as complete</name>
  <files>.planning/REQUIREMENTS.md</files>
  <action>
    Update the Quality Reviewer section in REQUIREMENTS.md to mark all QRV requirements as complete.

    Change lines 40-45 from:
    ```
    ### Quality Reviewer (Agent 5)
    - [ ] **QRV-01**: PDF spec validation (trim size, margins, bleed, DPI)
    - [ ] **QRV-02**: Content uniqueness check (≥30% threshold)
    - [ ] **QRV-03**: AI disclosure compliance verification
    - [ ] **QRV-04**: Cover thumbnail readability check
    - [ ] **QRV-05**: Metadata & listing compliance check
    - [ ] **QRV-06**: GO / NO GO decision with detailed report
    ```

    to:
    ```
    ### Quality Reviewer (Agent 5)
    - [x] **QRV-01**: PDF spec validation (trim size, margins, bleed, DPI)
    - [x] **QRV-02**: Content uniqueness check (≥30% threshold)
    - [x] **QRV-03**: AI disclosure compliance verification
    - [x] **QRV-04**: Cover thumbnail readability check
    - [x] **QRV-05**: Metadata & listing compliance check
    - [x] **QRV-06**: GO / NO GO decision with detailed report
    ```

    Change `[ ]` to `[x]` for each QRV requirement. Leave all other sections unchanged.
  </action>
  <verify>
    <automated>Select-String -Path ".planning/REQUIREMENTS.md" -Pattern "QRV-0[1-6]" | ForEach-Object { $_ -match '\[x\]' } | Measure-Object | Select-Object -ExpandProperty Count</automated>
  </verify>
  <done>QRV-01 through QRV-06 marked as complete ([x]) in REQUIREMENTS.md</done>
</task>

</tasks>

<verification>
```bash
# Verify re-export works
npx tsx -e "import { QualityReviewer } from './src/index'; console.log('OK: QualityReviewer imported from src/index.ts');"

# Verify QRV requirements marked done
Select-String -Path ".planning/REQUIREMENTS.md" -Pattern "QRV-0[1-6]" | ForEach-Object { if ($_ -match '\[ \]') { "FAIL: $_" } else { "OK: $_" } }
```
</verification>

<success_criteria>
Measurable outcomes:
- [ ] `import { QualityReviewer } from './src/index'` resolves without error
- [ ] `import type { BookPackage } from './src/index'` resolves without error
- [ ] QRV-01 through QRV-06 in REQUIREMENTS.md show `[x]` (done)
- [ ] No existing Phase 5 exports removed or broken
</success_criteria>

<output>
After completion, create `.planning/phases/04-quality-reviewer/04-quality-reviewer-04SUMMARY.md`
</output>
