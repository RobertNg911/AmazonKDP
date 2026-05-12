# Deferred Items — Phase 1 Foundation

Discovered during execution of 01-foundation-01-PLAN.md. Pre-existing issues in unrelated files, out of scope.

## Pre-existing Syntax Error

**File:** `src/orchestrator/HealthMonitor.ts:3`
**Issue:** Double closing brace in import: `import { pino, Logger } } from 'pino';`
**Effect:** Blocks compilation of HealthMonitor.ts and its test file
**Priority:** Medium (Phase 8 file, not needed yet)

## Pre-existing Dependency Missing

**File:** `src/quality-reviewer/validators/pdf-validator.ts`
**Issue:** Imports `pdf-lib` package which is not in dependencies
**Effect:** Blocks pdf-validator.test.ts and uniqueness-validator.test.ts (which imports from pdf-validator.ts)
**Priority:** Medium (Phase 4 — Quality Reviewer)

## Pre-existing Test Failures

1. **`src/agents/performance-analyst/test/correlation.test.ts`** — `aggregateByDimension` test expects 2 groups but gets 3
2. **`src/quality-reviewer/test/validators/metadata-validator.test.ts`** — 2 tests: title readability and bullet count validators returning false instead of expected true

**Priority:** Low (other phases, not blocking current work)
