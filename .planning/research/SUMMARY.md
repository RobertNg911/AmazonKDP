# Project Research Summary

**Project:** Amazon KDP Automation System
**Domain:** Low-Content Book Publishing Automation (Journals, Coloring Books, Activity Books)
**Researched:** 2026-05-11
**Confidence:** HIGH

## Executive Summary

This system is a **hybrid multi-agent automation pipeline** for publishing low-content books (journals, notebooks, planners, activity books, coloring books) on Amazon KDP. The product targets a single operator publishing 20-100 books/month by orchestrating 8 specialized AI agents across research, content creation, design, copywriting, quality review, advertising, and performance analysis. The dominant production pattern, confirmed by Microsoft Azure Architecture Center (Feb 2026) and Anthropic (2025), is **code-driven orchestration with LLM-driven agents** — a deterministic WorkflowEngine coordinates phases while Groq AI agents handle domain-specific generation tasks.

**Recommended approach:** Build incrementally starting from the foundation (BaseAgent + WorkflowEngine), then add one agent at a time beginning with Niche Hunter (Phase 0) → Manuscript Generator (Phase 1) → Quality Reviewer (closes the loop) → Cover Designer + Listing Copywriter → Ads Manager → Performance Analyst. Use Node.js 22 LTS + TypeScript 5.7+ with Groq AI (Llama 3.1 8B for simple agents, Llama 3.3 70B for reasoning-heavy), PDFKit for programmatic book interiors, sharp for image compositing, Stability AI for cover art, and Playwright for KDP browser automation. The shared blackboard pattern (ProductContext) keeps agents loosely coupled while the WorkflowEngine enforces phase boundaries.

**Key risks to mitigate immediately:** (1) **Duplicate content detection** — the #1 cause of KDP account termination — requires ≥30% unique interior content per book with cross-catalog checks; (2) **Browser automation fragility** — KDP actively blocks Playwright patterns — requires CDP-level DOM manipulation, session rotation, and a dedicated KDP Connector module; (3) **Groq rate limit starvation** — batch publishing triggers `429 RateLimitError` — requires token-aware rate limiting and Batch API for manuscript generation; (4) **PDF technical rejection** — fonts, margins, DPI, bleed must meet KDP print specs with automated pre-flight validation; (5) **AI disclosure compliance** — every book MUST be marked as AI-generated on KDP's disclosure form (non-negotiable).

## Key Findings

### Recommended Stack

Detailed in [STACK.md](./STACK.md). The stack is optimized for low-cost, high-volume automation:

**Core technologies:**
- **Node.js 22 LTS + TypeScript 5.7+**: Runtime with LTS support, native ESM, improved I/O performance; TypeScript catches dimension/coordinate bugs in KDP layout math
- **Groq AI (groq-sdk 1.1.2+)**: LLM inference at 500+ tokens/sec — 10x faster than cloud GPU providers. Llama 3.1 8B at $0.05/M input tokens for simple agents (Manuscript, Cover, Listing, Orchestrator); Llama 3.3 70B at $0.59/M for reasoning-heavy agents (Niche Hunter, Quality Reviewer, Ads Manager, Performance Analyst)
- **BullMQ 5.x + Redis 7.2+** (future): Job queue for batch publishing, exactly-once semantics, child-job flows via FlowProducer. Not needed for MVP single-process mode
- **PDFKit 0.18+** for interiors: Battle-tested, pixel-level control for journal layouts, puzzle generators, activity pages
- **sharp 0.34+** for image compositing: 4-5x faster than ImageMagick, handles cover wraps, DPI conversion, color space
- **Stability AI API** for cover images: $0.03-0.08/image, fixed per-image pricing, supports KDP-specific dimensions
- **Playwright 1.52+** for KDP browser automation: Surpassed Puppeteer as the 2026 standard, auto-waiting reduces flaky scripts, but requires CDP-level workarounds for KDP's anti-bot detection
- **@amazon-sp-api-release SDK** (future): Official Amazon SDK for Selling Partner API — ads management, sales reporting
- **zod** for LLM output validation: Structured JSON parsing of every agent's output

### Expected Features

Detailed in [FEATURES.md](./FEATURES.md). The competitive landscape lacks end-to-end integration — no competitor connects research → creation → quality → publish → ads → analytics in one pipeline.

**Must have (table stakes):**
- Niche research with keyword + BSR + competition data (Book Bolt, Publisher Rocket provide this)
- Interior templates (lined, dotted, grid, blank) at correct KDP trim sizes
- Cover generation with spine calculator, text overlay, 300 DPI export
- Listing copy (title, subtitle, description, backend keywords, category selection)
- Quality checklist: file format, metadata, pricing, compliance validation
- Orchestrated pipeline connecting all phases

**Should have (differentiators — our moat):**
- **AI-driven niche opportunity scoring** — composite score (demand + competition + seasonality + profit). No existing tool does AI-weighted scoring
- **AI-generated unique prompts per niche** — avoids KDP duplicate content flags. 30-60 unique writing prompts per book, niche-specific
- **A10/Rufus-optimized semantic listings** — reads naturally, targets keywords via relevance not density. Competitors still generating A9-style keyword-stuffed copy
- **Quality review + compliance checking** — AI disclosure validation, cross-catalog duplicate detection, pricing/royalty validation. Absent from every competitor
- **End-to-end pipeline integration** — the system's entire reason for existing. No competitor connects research → manuscript → cover → listing → review → publish → ads → analytics
- **AI-powered bid optimization + ACoS-by-margin** — per-book break-even targets based on KDP royalty
- **Portfolio health scoring + weekly performance brief** — actionable recommendations, not just raw numbers

**Defer (v2+):**
- Hardcover support (<10% of low-content sales, high complexity)
- Multi-marketplace localization (US-only first, then UK, then EU)
- Multi-account publishing (KDP policy complexity, legal risk)
- ML-based sales prediction (needs 6+ months training data)
- Web UI dashboard (CLI-first per PROJECT.md)

### Architecture Approach

Detailed in [ARCHITECTURE.md](./ARCHITECTURE.md). The system uses a **Hybrid Multi-Agent Orchestration** pattern — the dominant production pattern for multi-agent systems in 2026.

**Major components:**
1. **WorkflowEngine (orchestrator/)** — Code-driven state machine executing phases sequentially (Research → Creation → Quality → Publish → Post-Launch). Not LLM-driven — deterministic, debuggable, auditable. Only uses LLM for high-level planning decisions (which niche next?)
2. **Shared Blackboard (ProductContext)** — Central data store accumulating all agent outputs. Agents never communicate directly — they read/write through the blackboard. Orchestrator controls write boundaries to prevent race conditions
3. **Agent Runtime (BaseAgent)** — Abstract class enforcing typed input/output contracts: propose (LLM call) → validate (Zod schema) → commit (write to blackboard). Every agent produces structured JSON that downstream agents can parse
4. **Tool Layer (tools/)** — Pure utility functions (PDF generation, image compositing, file I/O). No LLM involvement. Agents call tools, tools don't call agents
5. **4 Pipeline Phases**: Phase 0 (Research — Niche Hunter), Phase 1 (Creation — Manuscript + Cover + Listing in parallel), Phase 2 (Quality Review — GO/NO-GO gate), Phase 3 (Publishing + Ads), Phase 4 (Post-Launch — Performance Analyst, continuous)

**Key patterns:** Shared Blackboard (decouples agents), Phased Pipeline with parallel within phases (latency = sum of phases not agents), Agent as Structured Output Producer (Zod-validated JSON), Human-in-the-Loop Checkpoints (mandatory at Phase 2 and before publish), ReAct Loop for research-oriented agents (Niche Hunter, Performance Analyst).

### Critical Pitfalls

Detailed in [PITFALLS.md](./PITFALLS.md). Eight pitfalls identified, five rated **critical**:

1. **Duplicate Content Flood → Account Termination** — The #1 account killer. Publishing 20-100 similar books/month triggers Amazon's automated detection. **Prevention:** ≥30% unique interior content per book, cross-catalog comparison before upload, value-add content (prompts, tips, curated quotes), stagger uploads at ≤3-5/day. Addressed in Manuscript Generator + Quality Reviewer.

2. **Browser Automation Detection → Silent Upload Failures** — KDP's React/AJAX forms actively block Playwright patterns. Standard `type()` and `setInputFiles()` break silently. **Prevention:** Use `evaluate()` + DOM manipulation instead of Playwright methods, reload pages between uploads, implement CDP `DOM.setFileInputFiles` for file uploads, build a dedicated "KDP Connector" module. Addressed in upload mechanism (Master Orchestrator phase).

3. **PDF Technical Rejection → 24-72h Delays** — Fonts not embedded, wrong trim size, margins below minimum, images below 300 DPI, odd page count, transparency layers. **Prevention:** 10-point pre-flight validation checklist before every upload, use PDFKIt with explicit font embedding + CMYK support, verify with `pdfinfo` or pdf-lib inspection. Addressed in Manuscript Generator + Quality Reviewer.

4. **Groq Rate Limit Starvation** — 30 RPM for Llama 3.1 8B means 8 agents firing simultaneously hit `429 RateLimitError` within seconds. **Prevention:** Token-aware rate limiter reading `x-ratelimit-remaining-tokens` headers, Groq Flex tier for 10x limits, Batch API (50% discount) for manuscript generation, priority queuing (fast for listing/kw, batch for manuscripts). Addressed in Manuscript Generator (highest LLM call volume).

5. **AI Disclosure Non-Compliance** — Amazon requires explicit AI disclosure during upload. This entire system is unambiguously AI-generated. Failure to disclose = account suspension. **Prevention:** Always select "YES" on KDP's AI disclosure form, document which models generated what, include front-matter disclosure note, add "AI Disclosure == YES" as mandatory GO/NO-GO criterion. Addressed in Quality Reviewer.

6. **Metadata Spam Detection** (high) — A10 algorithm penalizes keyword-stuffed titles. **Prevention:** Natural language titles with ≤1-2 keywords, backend keyword byte counting (249 bytes total, 7 fields), write for Rufus AI (semantic, not keyword-density). Addressed in Listing Copywriter.

7. **Upload Rhythm Throttling** (high) — Publishing 5+ books/day triggers extended manual review (7-14 days). **Prevention:** Max 3-5 books/day with randomized timing, build account history gradually (start 5-10/month for 2 months). Addressed in Master Orchestrator (scheduler).

8. **Cover Thumbnail Quality** (medium) — AI covers that look great at full size become unreadable blobs at Amazon search 100x150px. **Prevention:** Thumbnail readability check (OCR at thumbnail size), large bold high-contrast fonts, overlay title text programmatically. Addressed in Cover Designer + Quality Reviewer.

## Implications for Roadmap

Based on combined research across all 4 files, the recommended build order prioritizes: (a) foundation first (BaseAgent + WorkflowEngine), (b) one agent at a time to isolate failures, (c) the quality gate before publishing, (d) the creation agents (riskier) earlier while the pipeline is simpler.

### Phase 1: Foundation — BaseAgent + GroqClient + WorkflowEngine + CLI
**Rationale:** The entire system depends on BaseAgent (all agents extend it), GroqClient (all LLM calls go through it), WorkflowEngine (orchestration), and CLI (operator interface). Build and test these in isolation before any agent logic.
**Delivers:** BaseAgent abstract class with typed input/output contracts, Groq API wrapper with rate limit awareness, WorkflowEngine phase sequencer with checkpoint/restore, CLI skeleton (Commander.js).
**Addresses:** Infrastructure from ARCHITECTURE.md (Orchestrator/AgentRuntime/CLI layers)
**Uses:** groq-sdk, zod, pino, dotenv, tsx, vitest, biome
**Avoids:** Pitfall 4 (Groq rate limits — rate limiter built from day one)
**Research flag:** Well-documented pattern — skip `/gsd-research-phase`. Follow ARCHITECTURE.md patterns exactly.
**Stack elements:** Node.js 22, TypeScript 5.7+, groq-sdk, zod, pino

### Phase 2: Niche Hunter Agent — Validate the Research Phase
**Rationale:** Everything flows from niche research. Manuscript Generator needs niche keywords, Cover Designer needs niche context, Listing Copywriter needs keyword strategy. Build Niche Hunter first to prove Phase 0 of the pipeline, then add Manuscript Generator to prove Phase 0→1 transition.
**Delivers:** Niche Hunter agent with Amazon keyword research, BSR estimation, competition analysis, AI opportunity scoring (0-100), niche-to-content mapping rules
**Addresses:** FEATURES.md Agent 1 table stakes + differentiators (opportunity scoring, profitability estimation)
**Uses:** Groq Llama 3.3 70B (reasoning-heavy), web search tool, ProductContext blackboard
**Avoids:** Pitfall 4 (rate limiter tested with Niche Hunter's lighter LLM load first)
**Research flag:** Phase may need `/gsd-research-phase` for Amazon data sourcing strategy (keyword API, BSR estimation formula calibration).

### Phase 3: Manuscript Generator — Core Value Proposition
**Rationale:** Manuscript generation is the highest-risk agent (PDF generation + LLM quality consistency + uniqueness enforcement). Build it second while the pipeline is simple (only 2 agents so far), so PDF issues and rate limit issues are isolated before adding more complexity.
**Delivers:** KDP-compliant interior PDF generation for lined journals (first), unique AI-generated prompts per niche, template library (20-30 templates), KDP print-spec compliance, even page count enforcement
**Addresses:** FEATURES.md Agent 2 must-haves (templates, trim sizes, page count) + differentiators (AI prompts, compliance formatting)
**Uses:** PDFKit, pdf-lib, Groq Llama 3.1 8B
**Avoids:** Pitfall 1 (duplicate content — enforce ≥30% uniqueness), Pitfall 3 (PDF rejection — automated 10-point pre-flight check), Pitfall 4 (Groq rate limits — Batch API for manuscript generation)
**Research flag:** HIGH — needs `/gsd-research-phase` for: PDF template generation library patterns, KDP font embedding verification, cross-catalog uniqueness checksum approach.

### Phase 4: Quality Reviewer — Close the Guard Loop
**Rationale:** Quality Reviewer should be built BEFORE adding more creation agents, so every agent's output is validated as it enters the pipeline. Without the reviewer, you can't trust any output. Build it now to close the review loop for Phase 0→1→2.
**Delivers:** GO/NO-GO checklist: PDF specs validation, cover-spine alignment, content uniqueness check (cross-catalog), AI disclosure compliance, pricing/royalty validation, competitive positioning check
**Addresses:** FEATURES.md Agent 5 table stakes + differentiators (AI disclosure, duplicate detection, competitive check)
**Uses:** Groq Llama 3.3 70B (reasoning for compliance), PDF inspection tools, checksum/embedding comparison
**Avoids:** Pitfall 1 (duplicate content detection), Pitfall 3 (PDF pre-flight), Pitfall 5 (AI disclosure compliance — mandatory YES criterion), Pitfall 6 (metadata byte counting), Pitfall 8 (thumbnail readability check)
**Research flag:** MEDIUM — standard validation patterns. Quality checklist rules can be built from KDP published specs directly.

### Phase 5: Cover Designer + Listing Copywriter — Complete the Book
**Rationale:** Both agents run in parallel in Phase 1 of the pipeline. Build them together to test the parallel execution pattern in WorkflowEngine. Cover Designer depends on Manuscript Generator (page count for spine width), so Manuscript must be stable first. Listing Copywriter depends on Niche Hunter (keywords).
**Delivers:** Cover Designer: genre-optimized AI cover generation, KDP-compliant dimensions/spine/bleed, A/B cover variants, thumbnail readability validation. Listing Copywriter: A10-optimized title/description/bullets, backend keywords with byte counting, Rufus-optimized descriptions, listing-to-cover keyword consistency.
**Addresses:** FEATURES.md Agent 3 + Agent 4 must-haves + differentiators
**Uses:** Groq Llama 3.1 8B (both agents), Stability AI API (cover images), sharp (image compositing), Playwright (cover mockups)
**Avoids:** Pitfall 6 (metadata spam — Listing Copywriter must enforce natural language titles + byte budgets), Pitfall 8 (cover thumbnail — Cover Designer must validate at 100x150px)
**Research flag:** Cover Designer needs `/gsd-research-phase` for Stability AI API integration patterns and prompt engineering for KDP genre conventions. Listing Copywriter is well-documented — skip.

### Phase 6: Publishing + Ads Manager — Go to Market
**Rationale:** Requires all creation agents to be stable and a live book pipeline. The KDP Connector (browser automation) is technicially fragile and needs dedicated effort. Ads Manager requires live ASINs.
**Delivers:** KDP Connector module (Playwright automation with CDP workarounds), automated upload workflow, Ad campaign creation (Sponsored Products), keyword/bid suggestions, campaign portfolio management
**Addresses:** FEATURES.md Agent 6 table stakes + differentiators, Master Orchestrator publishing throttle
**Uses:** Playwright (with CDP file upload workarounds), @amazon-sp-api-release SDK, Groq Llama 3.3 70B (Ads Manager)
**Avoids:** Pitfall 2 (browser automation — dedicated KDP Connector with all workarounds), Pitfall 7 (upload rhythm — Orchestrator scheduler with 3/day max + randomized timing)
**Research flag:** HIGH — KDP browser automation is the most technically fragile part. Needs `/gsd-research-phase` to test and document Playwright anti-detection patterns specifically for KDP forms.

### Phase 7: Performance Analyst + Feedback Loop — Close the Optimization Loop
**Rationale:** Last agent because it needs real sales data (minimum 2+ weeks of live books). Can be developed independently once books are live. Completes the feedback loop.
**Delivers:** Sales dashboard, BSR tracking, AI-generated optimization recommendations, cross-book pattern detection, portfolio health scoring, weekly performance brief, niche P&L by cluster
**Addresses:** FEATURES.md Agent 7 table stakes + differentiators (AI recommendations, cross-book patterns, health scoring)
**Uses:** Groq Llama 3.3 70B, Amazon SP-API (sales data), KDP Reports scraping
**Avoids:** Pitfall 4 (rate limits — batch processing for analysis)
**Research flag:** MEDIUM — standard analytics patterns. Needs `/gsd-research-phase` for Amazon SP-API reporting integration and sales data aggregation patterns.

### Phase 8: Scale & Optimize — Batch Publishing, Multi-Niche Pipeline
**Rationale:** Single-book pipeline must be proven before adding scale. This phase adds batch operations, BullMQ job queue, parallel book pipelines, rate limit optimization, full scheduling.
**Delivers:** Batch publishing pipeline (10 books at once), BullMQ integration for durable queueing, multi-book parallel execution in WorkflowEngine, Groq Batch API pipeline, upload scheduling with KDP limit compliance, performance-based throttling (bad niche → slow down)
**Addresses:** FEATURES.md Master Orchestrator differentiators (batch publishing, parallel execution, KDP limit compliance, intelligent throttling)
**Uses:** BullMQ + Redis, Groq Batch API, multi-session Playwright
**Avoids:** Pitfall 4 (Batch API for rate limit evasion), Pitfall 7 (scheduler for upload rhythm)
**Research flag:** HIGH — BullMQ + Redis integration for batch processing needs `/gsd-research-phase`.

### Phase Ordering Rationale

- **Iterative, not waterfall:** Each phase adds one agent and validates the full pipeline up to that point. You never build 8 agents before testing — per Anti-Pattern 3 in ARCHITECTURE.md
- **Risk-first:** Manuscript Generator (PDF + LLM consistency) and KDP Connector (browser automation) are the riskiest — built early and isolated
- **Quality gate before quantity:** Quality Reviewer comes before Cover Designer and Listing Copywriter, ensuring every output is validated
- **Parallel within phases, sequential between phases:** Creation agents (Manuscript + Cover + Listing) can run in parallel once Phase 0 is proven, per the Phase Sequenced Pipeline pattern
- **Human-in-the-loop at critical boundaries:** Quality Reviewer (Phase 2) and before Publishing (Phase 3) require operator GO decision — protects account health while achieving 95% automation
- **Data-dependent agents last:** Ads Manager needs live ASIN, Performance Analyst needs sales data — cannot be developed or tested meaningfully without real books

### Research Flags

Phases needing deeper research during planning:
- **Phase 1 (Niche Hunter):** Amazon data sourcing strategy — need to identify which APIs/feeds provide BSR, search volume, competition data. May need third-party data partnerships.
- **Phase 3 (Manuscript Generator):** PDF template generation patterns, font embedding verification, cross-catalog uniqueness checksum approach. Need to decide HTML→Puppeteer PDF vs direct PDFKit approach.
- **Phase 6 (Publishing):** KDP browser automation anti-detection — need to test and document Playwright CDP workarounds specifically for KDP. This is the most technically fragile component.
- **Phase 8 (Scale):** BullMQ + Redis integration for batch processing. Need to design FlowProducer DAG for multi-book pipelines.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Foundation):** BaseAgent, GroqClient, WorkflowEngine — well-documented in ARCHITECTURE.md with complete TypeScript examples. Standard patterns from Azure Architecture Center, Anthropic, and Grizzly Peak Software.
- **Phase 4 (Quality Reviewer):** Checklist-based validation is straightforward. KDP specs are published. Standard deterministic rules.
- **Phase 5 (Listing Copywriter):** A10 optimization principles are well-documented. Byte counting, natural language titles, Rufus optimization are text generation tasks with clear rules.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All technologies validated against official docs (Groq, Node.js, PDFKit, Playwright, Amazon SP-API). Alternatives considered and ruled out with specific rationale. Version compatibility verified. |
| Features | HIGH | Competitor analysis based on direct product reviews (Book Bolt, Publisher Rocket, Inkfluence AI, KDP CoverLab). Feature priorities validated against market gaps. Sources span multiple independent reviews and official documentation. |
| Architecture | HIGH | Pattern (code-driven orchestration + LLM agents) validated by Microsoft Azure Architecture Center (Feb 2026), Anthropic (2025), and 4+ production case studies. Shared blackboard pattern has production references (Network-AI, Grizzly Peak). Anti-patterns documented with specific sources. |
| Pitfalls | HIGH | Every pitfall verified against multiple independent sources: Amazon KDP official docs, Groq official rate limits, KDP publisher post-mortems, browser automation case studies. Recovery strategies sourced from publisher community experience. |

**Overall confidence:** HIGH

### Gaps to Address

- **Amazon Data Sourcing (Niche Hunter):** No single authoritative source for Amazon search volume data. All tools estimate. Need to decide during Phase 1 implementation whether to use Amazon Product Advertising API, third-party feeds (Helium 10, DataHawk), or heuristic estimation. This impacts Niche Hunter's accuracy and should be validated early.
- **KDP Browser Automation Details:** The technical workarounds for Playwright on KDP (CDP `DOM.setFileInputFiles`, `evaluate()` vs `type()`, session rotation) are documented from community post-mortems but need first-hand testing. The KDP Connector module in Phase 6 will need dedicated experimentation before production use.
- **Groq Batch API Production Reliability:** Groq's Batch API is well-documented but relatively new. Production behavior under sustained load (100+ books/month) is not well-characterized. Monitor during Phase 3 and refine rate limiting strategy.
- **PDF Generation Approach Decision:** Template recommends PDFKit but notes that HTML→Puppeteer PDF or Typst may be better for print-spec compliance. Need to decide during Phase 3 implementation based on font embedding and margin control requirements.
- **Physical Proof Validation:** Cannot verify print quality without ordering physical proofs. Need a process for spot-checking first book in each new trim size/format combination. This is a process gap, not a code gap.

## Sources

### Primary (HIGH confidence)
- Amazon KDP Content Guidelines (kdp.amazon.com/help/topic/G200672390) — AI disclosure, content policies, formatting requirements
- Amazon KDP Cover Image Guidelines (kdp.amazon.com/en_US/help/topic/G6GTK3T3NUHKLEFX) — cover technical specs
- Amazon SP-API JavaScript SDK tutorial (developer-docs.amazon.com/sp-api) — official API integration guide
- Groq Rate Limits (console.groq.com/docs/rate-limits) — TPM/RPM limits, Flex tier, Batch API
- Groq Batch API (console.groq.com/docs/batch) — batch processing, 50% discount, 24h-7d window
- npm: groq-sdk, PDFKit, sharp, BullMQ — package docs and version compatibility
- Microsoft Azure Architecture Center — "AI Agent Orchestration Patterns" (Feb 2026) — code-driven orchestration confirmation
- Anthropic — "Building Effective Agents" (2025) — multi-agent patterns
- Coverge — "Multi-agent orchestration: patterns, pitfalls, and production reality" (Apr 2026) — anti-pattern validation
- Network-AI / Grizzly Peak Software — production TypeScript multi-agent implementations with shared blackboard
- Playwright vs Puppeteer 2026 comparison (browsaur.dev) — Playwright confirmed as 2026 standard
- github.com/ekr0/auto-kdp — reference KDP browser automation implementation

### Secondary (MEDIUM confidence)
- Book Bolt feature documentation (bookbolt.io) — competitive analysis
- Publisher Rocket feature documentation (publisherrocket.com) — competitive analysis
- BoundHive AI KDP Studio analysis (boundhive.com) — industry analysis
- BookUploadPro (Dec 2025) — KDP upload timing, review throttling analysis
- iLayoutBooks (Mar 2026) — KDP publishing cadence guidance
- S.F. Shaw (Apr 2026) — KDP A10 algorithm analysis, metadata best practices
- KDP Formatters (Mar 2026) — KDP low-content formatting guide
- Vappingo (Mar 2026) — KDP keyword tools comparison, content guidelines
- Smart Publishing Services — KDP duplicate content enforcement analysis
- selfpublishing.com (Dec 2025) — KDP account suspension post-mortems

### Tertiary (LOW confidence)
- Adsology review by Sean Dollwet (2024) — potentially dated competitive analysis
- Various AI KDP tool blogs (inkfluenceai.com, amzkdp.com, zenebookai.com) — lower authority, cross-referenced against official sources

---

*Research completed: 2026-05-11*
*Ready for roadmap: yes*
