# Deferred Items — Phase 3 Manuscript Generator

*Discovered during 03-manuscript-generator-01 execution. Items in unrelated modules — logged per scope boundary rules.*

## Pre-existing Test Failures (Not Caused by This Plan)

### 1. HealthMonitor.ts syntax error
- **File:** `src/orchestrator/HealthMonitor.ts:3`
- **Issue:** `import { pino, Logger } } from 'pino';` — extra closing brace
- **Impact:** Blocks all HealthMonitor tests
- **Fix needed:** Remove extra `}`

### 2. Missing pdf-lib dependency
- **Files:** `src/quality-reviewer/validators/pdf-validator.ts`, `src/quality-reviewer/validators/uniqueness-validator.ts`
- **Issue:** `import ... from 'pdf-lib'` fails — package not installed
- **Impact:** Blocks pdf-validator and uniqueness-validator tests
- **Fix needed:** `npm install pdf-lib`

### 3. Performance analyst correlation test
- **File:** `src/agents/performance-analyst/test/correlation.test.ts:94`
- **Issue:** `aggregateByDimension` returns 3 groups instead of expected 2
- **Impact:** Flaky pre-existing test
- **Fix needed:** Investigate test data or aggregation logic

### 4. Metadata validator title readability
- **File:** `src/quality-reviewer/test/validators/metadata-validator.test.ts:20`
- **Issue:** Title readability check returns false instead of true for valid titles
- **Impact:** Metadata validator test failures
- **Fix needed:** Investigate readability scoring algorithm
