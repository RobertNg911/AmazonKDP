# Roadmap: Amazon KDP Automation System

## Overview

Build an 8-agent AI system that automates the entire KDP low-content book publishing pipeline. Starting with foundational infrastructure (BaseAgent, GroqClient, WorkflowEngine), we add one agent at a time in dependency order: Niche Hunter → Manuscript Generator → Quality Reviewer (guard loop) → Cover Designer + Listing Copywriter (parallel) → KDP Connector + Ads Manager → Performance Analyst → Master Orchestrator. Each phase delivers a complete, verifiable capability that unblocks the next phase.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** — BaseAgent, GroqClient, WorkflowEngine, CLI, ProductContext, logging
- [ ] **Phase 2: Niche Hunter** — Research & validate 20 profitable niches per run
- [ ] **Phase 3: Manuscript Generator** — KDP-compliant interior PDFs with unique content
- [x] **Phase 4: Quality Reviewer** — GO/NO-GO validation gate for all book assets
- [ ] **Phase 5: Cover Designer + Listing Copywriter** — Book covers + SEO-optimized listings
- [ ] **Phase 6: KDP Connector + Ads Manager** — Publish to KDP + launch ad campaigns
- [ ] **Phase 7: Performance Analyst** — Sales analytics + weekly optimization plans
- [ ] **Phase 8: Master Orchestrator** — End-to-end automated pipeline orchestration

## Phase Details

### Phase 1: Foundation
**Goal**: Core infrastructure for all 8 agents — every agent extends BaseAgent, all LLM calls route through GroqClient, workflows execute on WorkflowEngine, operators interact via CLI
**Depends on**: Nothing (first phase)
**Requirements**: FND-01, FND-02, FND-03, FND-04, FND-05, FND-06
**Success Criteria** (what must be TRUE):
  1. User can run `kdp` CLI and see all available commands (run single agent, run full pipeline)
  2. Developer can create a new agent by extending BaseAgent with typed input/output contracts (init → run → cleanup lifecycle)
  3. Any agent can make Groq LLM calls through GroqClient with automatic rate-limit handling — no 429 crashes during normal operation
  4. User can execute a multi-step workflow via WorkflowEngine with correct state machine transitions and checkpoint/restore
  5. Multiple agents can share state through ProductContext (Blackboard pattern) with read/write isolation — agent A writes, agent B reads
**Plans**: 2 plans

Plans:
- [x] 01-foundation-01-PLAN.md — Core infrastructure: BaseAgent, GroqClient, ProductContext, logging
- [x] 01-foundation-02-PLAN.md — WorkflowEngine, CLI scaffolding, reference agent

### Phase 2: Niche Hunter
**Goal**: Research and validate 20 profitable low-content book niches per run, scored by opportunity potential
**Depends on**: Phase 1 (Foundation)
**Requirements**: NCH-01, NCH-02, NCH-03, NCH-04
**Success Criteria** (what must be TRUE):
  1. User runs Niche Hunter and receives 20 scored niche opportunities ranked by potential
  2. Each niche includes BSR data, search volume estimates, competition density metrics, and royalty estimate
  3. Niche Hunter writes structured niche data to ProductContext for downstream agents to consume
  4. User can see a composite opportunity score (0-100) for each niche and filter/sort by score
**Plans**: 1 plan

Plans:
- [x] 02-01-PLAN.md — Niche Hunter core services with TDD approach (BSR analyzer, keyword research, opportunity scorer, royalty estimator)

### Phase 3: Manuscript Generator
**Goal**: Generate KDP-compliant book interior PDFs (journals, activity books) with ≥30% unique content per book
**Depends on**: Phase 2 (needs niche keywords and content direction)
**Requirements**: MGN-01, MGN-02, MGN-03, MGN-04, MGN-05
**Success Criteria** (what must be TRUE):
  1. User can generate a lined journal interior PDF at any KDP trim size with correct margins, bleed, and 300 DPI
  2. User can generate activity book pages (mazes, word search, sudoku, crosswords) as valid printable PDF
  3. Every generated book has ≥30% unique content — verified by cross-catalog checksum comparison against previously generated books
  4. Generated PDFs pass KDP pre-flight validation: all fonts embedded, correct even page count, proper trim size, margins within spec
  5. User can generate multiple book variants from a single niche with different interior types and cover themes
**Plans**: TBD

Plans:
- [ ] 03-01-PLAN.md — TDD journal + activity generators (MGN-01, MGN-02)

### Phase 4: Quality Reviewer
**Goal**: Automated quality gate that validates all book assets (PDF, cover, listing, metadata) and produces GO/NO-GO decisions with detailed reports
**Depends on**: Phase 3 (needs manuscript to validate first)
**Requirements**: QRV-01, QRV-02, QRV-03, QRV-04, QRV-05, QRV-06
**Success Criteria** (what must be TRUE):
  1. User runs Quality Reviewer against any book package and receives a clear GO or NO-GO decision
  2. Reviewer validates: PDF spec compliance, content uniqueness (≥30%), AI disclosure compliance, cover thumbnail readability at 100×150px, metadata byte limits, and listing policy compliance
  3. NO-GO decision includes specific failing items with actionable fix recommendations
  4. Review results are persistently logged for audit trail and cross-book duplicate detection
  5. Reviewer can validate incrementally — manuscript-only checks in Phase 4, full package checks when cover + listing are available
**Plans**: 1 plan (original) + 4 gap closure plans

Plans:
- [x] 04-quality-reviewer-01-PLAN.md — TDD quality validators for PDF, uniqueness, AI disclosure, thumbnail, metadata, decision engine (QRV-01 to QRV-06)
- [ ] 04-quality-reviewer-GAP-01-PLAN.md — Install pdf-lib, implement DPI/bleed validation, fix uniqueness hash (QRV-01, QRV-02)
- [ ] 04-quality-reviewer-GAP-02-PLAN.md — Fix metadata validator readability threshold and test data (QRV-05)
- [ ] 04-quality-reviewer-GAP-03-PLAN.md — Re-export QualityReviewer from src/index.ts, update REQUIREMENTS.md (QRV-01..06)
- [ ] 04-quality-reviewer-GAP-04-PLAN.md — Create test fixture files for PDF and image tests (QRV-01, QRV-02, QRV-04)

### Phase 5: Cover Designer + Listing Copywriter
**Goal**: Create market-ready KDP covers and A10/Rufus-optimized listings in parallel
**Depends on**: Phase 3 (page count for spine width), Phase 2 (keywords for listing SEO)
**Requirements**: CVR-01, CVR-02, CVR-03, CVR-04, LST-01, LST-02, LST-03, LST-04, LST-05
**Success Criteria** (what must be TRUE):
  1. User can generate a KDP-compliant cover (front + back + spine) from niche data and page count — correct dimensions, bleed, and 300 DPI
  2. Cover title text remains readable when scaled to 100×150px thumbnail size
  3. User can generate a complete listing package: natural-language title, subtitle, 5 bullet points, product description, and 7 backend keyword fields
  4. Listing passes AI disclosure compliance (Amazon 2025+ policy) and backend keyword byte limits (≤249 bytes total)
  5. Cover and listing are semantically consistent — same keywords, brand voice, and target audience
**Plans**: 2 plans

Plans:
- [ ] 05-cover-listing-01-PLAN.md — Cover Designer: Pollinations.ai, Sharp composition, thumbnail validation, spine calc (CVR-01..04)
- [ ] 05-cover-listing-02-PLAN.md — Listing Copywriter: Groq-powered listing, keyword optimizer, AI disclosure, consistency (LST-01..05)

### Phase 6: KDP Connector + Ads Manager
**Goal**: Publish complete books to Amazon KDP via browser automation and launch Amazon Sponsored Products campaigns
**Depends on**: Phase 4 (reviewed book package), Phase 5 (cover + listing assets)
**Requirements**: KDP-01, KDP-02, KDP-03, KDP-04, KDP-05, ADS-01, ADS-02, ADS-03, ADS-04
**Success Criteria** (what must be TRUE):
  1. User can upload a complete book (PDF + cover + metadata) to KDP via automated browser workflow — no manual form filling
  2. System handles all KDP form fields: title, description, pricing, categories, browse nodes, and AI disclosure YES selection
  3. Upload rhythm respects 3 books/day cap with randomized timing between uploads (doesn't trigger KDP throttling)
  4. User can create Amazon Sponsored Products campaigns from book keywords with auto and manual targeting options, including bid suggestions
  5. Failed uploads retry automatically with exponential backoff and produce error diagnostics for debugging
**Plans**: 2 plans

Plans:
- [ ] 06-publishing-ads-01-PLAN.md — KDP Connector: Playwright + CDP form-fill, file upload, rhythm scheduler, retry logic
- [ ] 06-publishing-ads-02-PLAN.md — Ads Manager: SP-API client, campaign CRUD, keyword research, bid suggestions

### Phase 7: Performance Analyst
**Goal**: Analyze sales, BSR, and ad data to generate actionable weekly optimization plans
**Depends on**: Phase 6 (needs live books with sales data and active ad campaigns)
**Requirements**: PRF-01, PRF-02, PRF-03, PRF-04
**Success Criteria** (what must be TRUE):
  1. User receives a weekly performance dashboard showing sales, BSR trends, ad spend, and ACoS by book
  2. System correlates performance data across niches, cover styles, listing approaches, and ad strategies
  3. User receives AI-generated optimization plan with specific actionable recommendations (e.g., "increase bid for keyword X on book Y", "pause book Z, ACoS > 100%")
  4. Recommendations identify which niches to expand, which books to promote, and which underperformers to retire
**Plans**: 3 plans

Plans:
- [ ] 07-performance-analyst-01-PLAN.md — Data Collection: KDP scraper + Ads API (TDD)
- [ ] 07-performance-analyst-02-PLAN.md — Analysis & Output: Correlation, Dashboard, AI Optimizer (TDD)
- [ ] 07-performance-analyst-03-PLAN.md — Agent Integration: Wire all modules into BaseAgent

### Phase 8: Master Orchestrator
**Goal**: End-to-end automated pipeline orchestrating all 7 agents — from niche selection to published book on Amazon
**Depends on**: Phase 2 (Niche Hunter), Phase 3 (Manuscript Generator), Phase 4 (Quality Reviewer), Phase 5 (Cover Designer + Listing Copywriter), Phase 6 (KDP Connector + Ads Manager), Phase 7 (Performance Analyst)
**Requirements**: ORD-01, ORD-02, ORD-03, ORD-04, ORD-05
**Success Criteria** (what must be TRUE):
  1. User runs `kdp publish --niche "journal" --count 5` and 5 complete books are researched, generated, reviewed, and published end-to-end without manual intervention
  2. Pipeline executes agents in correct order: Niche Hunter → Manuscript Generator → (Cover Designer + Listing Copywriter in parallel) → Quality Reviewer → KDP Connector + Ads Manager
  3. If any agent fails, pipeline retries with health monitoring and produces clear error output identifying the failure point
  4. Pipeline can resume from the last successful step after interruption (state persistence to disk)
  5. Batch pipeline can process multiple niches concurrently with isolated ProductContext instances per book
  **Plans**: 2 plans

Plans:
- [x] 08-01-PLAN.md — CLI + BullMQ infrastructure: types, queues, health monitor, workers, CLI commands
- [x] 08-02-PLAN.md — CheckpointManager + MasterOrchestrator + pipeline orchestration (ORD-04)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 2/2 | Complete | 01-foundation-01-SUMMARY.md, 01-foundation-02-SUMMARY.md |
| 2. Niche Hunter | 1/1 | Complete | 02-01-SUMMARY.md |
| 3. Manuscript Generator | 0/0 | Not started | - |
| 4. Quality Reviewer | 5/5 | Complete | 04-quality-reviewer-VERIFICATION.md |
| 5. Cover Designer + Listing Copywriter | 0/2 | Replanning | 05-cover-listing-01-PLAN.md, 05-cover-listing-02-PLAN.md |
| 6. KDP Connector + Ads Manager | 0/2 | Not started | - |
| 7. Performance Analyst | 3/3 | Complete | 07-01-SUMMARY.md, 07-02-SUMMARY.md, 07-03-SUMMARY.md |
| 8. Master Orchestrator | 1/2 | In progress | - |
