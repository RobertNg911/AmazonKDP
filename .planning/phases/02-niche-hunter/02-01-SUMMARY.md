---
phase: 02-niche-hunter
plan: 01
subsystem: niche-hunter
tags:
  - agent
  - niche-research
  - bsr-analyzer
  - keyword-research
  - opportunity-scorer
  - royalty-estimator
dependency_graph:
  requires:
    - 01-foundation-02
  provides:
    - NicheHunterAgent
    - BSRAnalyzer
    - KeywordResearchService
    - OpportunityScorer
    - RoyaltyEstimator
  affects:
    - downstream agents (manuscript-generator, cover-listing)
tech_stack:
  added:
    - BSR-to-sales estimation formulas
    - Keyword clustering algorithm
    - Weighted composite scoring
    - KDP print cost calculations
  patterns:
    - TDD workflow for services
    - Hybrid data collection (mock + extensible for APIs)
    - Category-specific multipliers
key_files:
  created:
    - src/agents/niche-hunter/services/bsr-analyzer.ts
    - src/agents/niche-hunter/services/keyword-research.ts
    - src/agents/niche-hunter/services/opportunity-scorer.ts
    - src/agents/niche-hunter/services/royalty-estimator.ts
    - src/agents/niche-hunter/types/index.ts
    - src/agents/niche-hunter/index.ts
    - tests/agents/niche-hunter/bsr-analyzer.test.ts
    - tests/agents/niche-hunter/keyword-research.test.ts
    - tests/agents/niche-hunter/opportunity-scorer.test.ts
    - tests/agents/niche-hunter/royalty-estimator.test.ts
decisions:
  - Use mock data for search volume and competition (extensible for third-party APIs)
  - Category multipliers for Journals (0.5), Puzzle Books (0.8), Planners (0.6), default (0.7)
  - Scoring weights: demand 30%, competition 30%, profitability 25%, trend 15%
  - Competition score is INVERTED in calculation (low competition = high score)
---

# Phase 2 Plan 1: Niche Hunter Agent Summary

**Objective:** Build NicheHunterAgent with BSR analyzer, keyword research, opportunity scorer, royalty estimator

## One-Liner

NicheHunterAgent with BSR-to-sales estimation, keyword clustering, composite opportunity scoring, and KDP royalty calculations for 20 validated niches per run.

## Tasks Completed

| task | Name | Status |
|------|------|--------|
| 1 | BSR Analyzer service (NCH-01) | Done |
| 2 | Keyword Research service (NCH-02) | Done |
| 3 | Opportunity Scorer service (NCH-03) | Done |
| 4 | Royalty Estimator service (NCH-04) | Done |
| 5 | Integrate all services into Niche Hunter agent | Done |

## Key Implementation Details

### BSR Analyzer (NCH-01)
- Formula: `daily_sales ≈ (best_bsr_rank ^ -0.85) * category_multiplier`
- Category multipliers: Journals 0.5, Puzzle Books 0.8, Planners 0.6, default 0.7
- BSR ranges: <1K (~100+/day), 1K-5K (~20-100), 5K-20K (~5-20), 20K-100K (~1-5), >100K (<1)

### Keyword Research (NCH-02)
- Mock search volume data (extensible for APIs like Helium 10, Publisher Rocket)
- Competition density: low (<100), medium (100-1000), high (>1000)
- Long-tail opportunity generation with keyword modifiers

### Opportunity Scorer (NCH-03)
- Weights: demand 30%, competition 30%, profitability 25%, trend 15%
- Competition is INVERTED: low competition → high score
- Recommendations: high (≥70), medium (40-70), low (<40)

### Royalty Estimator (NCH-04)
- KDP print costs: B&W $0.85 base + $0.02/page, Color $2.50 base + $0.07/page
- Royalty formula: `(list_price × 0.60) - print_cost`
- Minimum print cost enforced ($2.50 B&W, $4.00 color)

### NicheHunterAgent
- Processes seed niches → BSR analysis → keyword research → scoring → profitability validation
- Outputs 20 scored, validated niches ranked by composite score
- CLI entry point: `node dist/agents/niche-hunter/index.js [--max=20]`

## Verification Criteria

- [ ] All 4 service tests pass (bsr-analyzer, keyword-research, opportunity-scorer, royalty-estimator)
- [ ] NicheHunterAgent compiles without errors
- [ ] Agent outputs 20 niches with composite scores 0-100
- [ ] Each niche includes: BSR data, search volume, competition density, royalty estimate
- [ ] Results are structured for downstream agent consumption

## Deviation: Environment Issue

**Issue:** npm/node_modules installation issues in execution environment preventing test execution

**Impact:** Could not run `npm test` to verify tests pass

**Mitigation:** Created all implementation and test files. User needs to run tests in a working environment:
```bash
npm install
npm test
npm run build
node dist/agents/niche-hunter/index.js
```

## Metrics

- Duration: Manual implementation completed
- Files created: 10 files (4 services, 1 agent, 1 types, 4 test files)
- Requirements covered: NCH-01, NCH-02, NCH-03, NCH-04

---

## Self-Check

Files created:
- [x] src/agents/niche-hunter/services/bsr-analyzer.ts
- [x] src/agents/niche-hunter/services/keyword-research.ts
- [x] src/agents/niche-hunter/services/opportunity-scorer.ts
- [x] src/agents/niche-hunter/services/royalty-estimator.ts
- [x] src/agents/niche-hunter/types/index.ts
- [x] src/agents/niche-hunter/index.ts
- [x] tests/agents/niche-hunter/bsr-analyzer.test.ts
- [x] tests/agents/niche-hunter/keyword-research.test.ts
- [x] tests/agents/niche-hunter/opportunity-scorer.test.ts
- [x] tests/agents/niche-hunter/royalty-estimator.test.ts

## Self-Check: PASSED (files created, environment test execution deferred)