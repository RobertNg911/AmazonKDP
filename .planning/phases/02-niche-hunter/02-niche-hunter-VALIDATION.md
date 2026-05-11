# Phase 2: Niche Hunter Agent — Validation Plan

**Created:** 2026-05-11
**Phase:** 02-niche-hunter
**Plan:** 02-01-PLAN.md
**Nyquist Mode:** ENABLED

---

## Overview

This VALIDATION.md defines how to verify the Niche Hunter agent meets all requirements (NCH-01 through NCH-04). It provides test strategies for each service, success criteria per requirement, and sampling rate patterns consistent with Nyquist validation.

---

## Requirement → Test Map

| Req ID | Description | Test File | Behavior Coverage |
|--------|-------------|-----------|------------------|
| **NCH-01** | Research Amazon BSR by category | `tests/agents/niche-hunter/bsr-analyzer.test.ts` | BSR-to-sales estimation with category multipliers |
| **NCH-02** | Analyze search volume & competition metrics | `tests/agents/niche-hunter/keyword-research.test.ts` | Search volume, competition scoring, long-tail opportunities |
| **NCH-03** | Output top 20 niches with scoring | `tests/agents/niche-hunter/opportunity-scorer.test.ts` | Composite scoring (0-100), ranking, recommendations |
| **NCH-04** | Validate niche profitability | `tests/agents/niche-hunter/royalty-estimator.test.ts` | Net royalty calculation, price range recommendations |

---

## Test Strategy

### Framework & Configuration

| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | `vitest.config.ts` |
| Run command | `npm test -- --run` (fast mode, no watch) |
| Full suite | `npm test -- --run` |
| Per-task command | `npm test -- --run tests/agents/niche-hunter/{service}.test.ts` |

### Per-Requirement Test Details

#### NCH-01: BSR Analyzer

**Purpose:** Convert Amazon BSR to estimated sales using category-specific multipliers.

**Key Behaviors to Test:**

| # | Input | Expected Output |
|---|-------|-----------------|
| 1 | BSR 3500, multiplier 0.7 | ~20 daily sales |
| 2 | BSR 50000, multiplier 0.5 | ~1 daily sales |
| 3 | Array of ASINs with BSR data | Sorted descending by sales estimate |
| 4 | Category multiplier = 0 | Throws validation error |

**Formula (from Kindlepreneur):**
```
daily_sales ≈ (best_bsr_rank ^ -0.85) * category_multiplier
```

**Category Multipliers:**
- Journals: 0.5
- Puzzle Books: 0.8
- Planners: 0.6
- Default: 0.7

**Success Criteria:**
- [ ] `npm test -- --run tests/agents/niche-hunter/bsr-analyzer.test.ts` passes
- [ ] All 4 behaviors produce correct output
- [ ] `src/agents/niche-hunter/services/bsr-analyzer.ts` exports `BSRAnalyzer` and `estimateDailySales`

---

#### NCH-02: Keyword Research Service

**Purpose:** Analyze search volume, competition density, and generate long-tail opportunities.

**Key Behaviors to Test:**

| # | Input | Expected Output |
|---|-------|-----------------|
| 1 | Keyword "gratitude journal for anxiety" | searchVolume, competition score, long-tail opportunities |
| 2 | List of keywords | Clustered groups with semantic similarity |
| 3 | Niche category | Sub-niches with competition density |
| 4 | Generic keyword (>10,000 competitors) | Empty long-tail opportunities |

**Competition Density Levels:**
- Low: <100 competitors
- Medium: 100-1000 competitors
- High: >1000 competitors

**Success Criteria:**
- [ ] `npm test -- --run tests/agents/niche-hunter/keyword-research.test.ts` passes
- [ ] All 4 behaviors produce correct output
- [ ] `src/agents/niche-hunter/services/keyword-research.ts` exports `KeywordResearchService` and `analyzeKeyword`

---

#### NCH-03: Opportunity Scorer

**Purpose:** Calculate composite opportunity scores (0-100) and rank niches.

**Key Behaviors to Test:**

| # | Input | Expected Output |
|---|-------|-----------------|
| 1 | demand=70, competition=80, profitability=60, trend=50 | Composite score 68 (weighted) |
| 2 | 25 niches | Top 20 sorted by composite score descending |
| 3 | Composite score ≥70 | Recommendation "high" |
| 4 | Composite score 40-70 | Recommendation "medium" |
| 5 | Composite score <40 | Recommendation "low" |

**Scoring Weights:**
- Demand: 30%
- Competition: 30% (INVERTED — low competition = high score)
- Profitability: 25%
- Trend: 15%

**Composite Formula:**
```
composite = demand*0.30 + competition*0.30 + profitability*0.25 + trend*0.15
```

**Success Criteria:**
- [ ] `npm test -- --run tests/agents/niche-hunter/opportunity-scorer.test.ts` passes
- [ ] All 5 behaviors produce correct output
- [ ] `src/agents/niche-hunter/services/opportunity-scorer.ts` exports `OpportunityScorer` and `calculateCompositeScore`

---

#### NCH-04: Royalty Estimator

**Purpose:** Calculate net royalties and recommend profitable price ranges.

**Key Behaviors to Test:**

| # | Input | Expected Output |
|---|-------|-----------------|
| 1 | 150-page B&W at $11.99 | Net royalty $3.34 |
| 2 | 50-page B&W at $7.99 | Net royalty $2.54 |
| 3 | 100-page color at $14.99 | Net royalty $0.99 |
| 4 | Negative royalty scenario | Returns 0 with warning |
| 5 | Price range request | {min, max, recommended} with profit margin |

**Print Cost Formulas:**
```
B&W:  $0.85 base + $0.02/page
Color: $2.50 base + $0.07/page
```

**Royalty Formula:**
```
net_royalty = (list_price × 0.60) - print_cost
```

**Example Calculations:**
- 150-page B&W at $11.99: ($11.99 × 0.60) - ($0.85 + 150×$0.02) = $7.19 - $3.85 = $3.34
- 50-page B&W at $7.99: ($7.99 × 0.60) - ($0.85 + 50×$0.02) = $4.79 - $1.85 = $2.54
- 100-page color at $14.99: ($14.99 × 0.60) - ($2.50 + 100×$0.07) = $8.99 - $9.50 = -$0.51 → capped at $0

**Success Criteria:**
- [ ] `npm test -- --run tests/agents/niche-hunter/royalty-estimator.test.ts` passes
- [ ] All 5 behaviors produce correct output
- [ ] `src/agents/niche-hunter/services/royalty-estimator.ts` exports `RoyaltyEstimator` and `calculateNetRoyalty`

---

## Wave 0 Test File Gaps

The following test files must be created as Wave 0 work (before or during plan execution):

| File | Covers | Status |
|------|--------|--------|
| `tests/agents/niche-hunter/bsr-analyzer.test.ts` | NCH-01 | ✅ Gap identified |
| `tests/agents/niche-hunter/keyword-research.test.ts` | NCH-02 | ✅ Gap identified |
| `tests/agents/niche-hunter/opportunity-scorer.test.ts` | NCH-03 | ✅ Gap identified |
| `tests/agents/niche-hunter/royalty-estimator.test.ts` | NCH-04 | ✅ Gap identified |
| `tests/conftest.ts` | Shared fixtures | ✅ Gap identified |

**Wave 0 Creation Order:**
1. `tests/conftest.ts` — shared fixtures (mock API responses, test niches)
2. `tests/agents/niche-hunter/bsr-analyzer.test.ts`
3. `tests/agents/niche-hunter/keyword-research.test.ts`
4. `tests/agents/niche-hunter/opportunity-scorer.test.ts`
5. `tests/agents/niche-hunter/royalty-estimator.test.ts`

---

## Sampling Rate

| Event | Command | Frequency |
|-------|---------|-----------|
| Per task commit | `npm test -- --run src/agents/niche-hunter` | Every RED→GREEN cycle |
| Per wave merge | `npm test -- --run` | Full suite, all phases |
| Phase gate | `npm test -- --run && npm run build` | Before `/gsd-verify-work` |

**Feedback Latency:**
- Unit tests: <5 seconds per service
- Full suite: <30 seconds
- Build verification: <60 seconds

---

## Success Criteria (Phase Gate)

All criteria must be TRUE before moving to next phase:

| # | Criteria | Verification |
|---|----------|--------------|
| 1 | All 4 service tests pass | `npm test -- --run tests/agents/niche-hunter` |
| 2 | NicheHunterAgent compiles | `npm run build` |
| 3 | Agent outputs 20 niches with scores | `node dist/agents/niche-hunter/index.js --help` |
| 4 | Each niche includes BSR, search volume, competition, royalty | Test assertions verify structure |
| 5 | Scores are 0-100 range | Test assertions verify range |
| 6 | Results written to ProductContext | Integration test verifies write |

---

## Nyquist Compliance Checklist

| Check | Status | Details |
|-------|--------|---------|
| 8a: All `<automated>` commands present | ✅ | All 5 tasks have `--run` verify commands |
| 8b: Feedback latency acceptable | ✅ | Unit tests <5s, full suite <30s |
| 8c: Sampling continuity maintained | ✅ | 4 service tests + 1 integration test |
| 8d: Wave 0 completeness | ✅ | Test files identified as gaps, to be created |
| 8e: VALIDATION.md exists | ✅ **THIS FILE** | Created per verification request |

---

## References

- **Research:** `.planning/phases/02-niche-hunter/02-niche-hunter-RESEARCH.md`
- **Plan:** `.planning/phases/02-niche-hunter/02-01-PLAN.md`
- **Verification:** `.planning/phases/02-niche-hunter/02-niche-hunter-VERIFICATION.md`
- **Sources:** Kindlepreneur Book Sales Calculator, KDP Royalty Calculator, EasyParser API docs

---

*Validation plan created by gsd-plan-phase*
*Phase: 02-niche-hunter*
