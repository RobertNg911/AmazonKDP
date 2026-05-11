# Phase 7 Validation Strategy

## Overview

This document defines the validation approach for Phase 7 (Performance Analyst) per Nyquist requirements.

## Requirement → Test Mapping

| Requirement | Validation Method | Test Artifact |
|-------------|-------------------|---------------|
| PRF-01 (SP-API Sales Data) | Unit test for REST client + mock data | `tests/agents/performance-analyst/sales-api.test.ts` |
| PRF-02 (KDP Reports) | Unit test for Playwright scraper + mock HTML | `tests/agents/performance-analyst/kdp-scraper.test.ts` |
| PRF-03 (Dashboard) | Integration test for report generation | `tests/agents/performance-analyst/dashboard.test.ts` |
| PRF-04 (Optimization) | Unit test for AI prompt + response parsing | `tests/agents/performance-analyst/optimizer.test.ts` |

## Test Strategy

### Framework
- **Vitest** for all tests
- **Mock Service Worker** for API mocking
- **Playwright** for E2E scraper tests

### Run Commands
```bash
# Run all tests
npm test -- --run src/agents/performance-analyst

# Run specific module
npm test -- --run src/agents/performance-analyst/src/kdp-scraper.test.ts
```

### Configuration
- `vitest.config.ts` with coverage threshold: 80%
- Test files co-located with source in `test/` directories

## Validation Pipeline

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────────┐
│   Wave 1        │    │   Wave 2         │    │   Wave 3            │
│   Data Collect │ →  │   Analysis       │ →  │   Agent Integration │
└─────────────────┘    └──────────────────┘    └─────────────────────┘
```

### Wave 0: Test Setup
- Create test fixtures (mock KDP HTML, mock Ads API responses)
- Set up MSW handlers for SP-API and KDP Reports

### Wave 1 Tests (Data Collection)
1. `kdp-scraper.test.ts` — Verify HTML parsing, CSV extraction
2. `ads-api.test.ts` — Verify token refresh, metrics retrieval

### Wave 2 Tests (Analysis)
3. `correlator.test.ts` — Verify cross-dimension logic
4. `dashboard.test.ts` — Verify report generation

### Wave 3 Tests (Agent)
5. `performance-analyst.test.ts` — Verify BaseAgent integration

## Success Criteria

| Criterion | Threshold |
|-----------|-----------|
| Test Coverage | ≥80% |
| All 4 requirements tested | 4/4 |
| Fast tests (<5min total) | <300s |
| No flaky tests | 0 retries |

## Nyquist Compliance

- ✅ Dimension 8a: Requirements mapped to tests
- ✅ Dimension 8b: Test framework configured (Vitest)
- ✅ Dimension 8c: Validation gates defined
- ✅ Dimension 8d: Test artifacts specified
- ✅ Dimension 8e: VALIDATION.md exists (this file)

---

*Last updated: 2026-05-11*