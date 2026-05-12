# Phase 2: Niche Hunter — Context

**Gathered:** 2026-05-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Research and validate profitable low-content book niches. Output structured, scored niche data for downstream agents (Manuscript Generator, Cover Designer, etc.) to consume. Niche Hunter is a data analysis tool — users CALL it for results and READ structured output. This phase focuses on the analysis engine, CLI interface, and pipeline integration.

</domain>

<decisions>
## Implementation Decisions

### Data Sourcing
- Primary data source: **LLM-generated research** (Groq AI generates niche analysis with reasoning — no external API needed)
- Seed method: **Built-in seed list** (~20 curated niches), user can override via config
- BSR estimation: **Approximation** from search volume (no Amazon PA API)
- Keyword data: **Amazon search suggestions** — scrape Amazon autocomplete for real keyword discovery
- Scraping strategy: **Pre-computed keyword map** (build offline, update periodically)
- Categories: **Configurable defaults** — default to all low-content, filterable via `--category` flag
- Cache: **7-day TTL cache** per niche — avoid re-analyzing frequently
- Niche count: **20 seed niches** per run (current behavior)

### Scoring Methodology
- Scoring engine: **Rule-based with configurable weights** (not LLM-driven)
- Factors: **4 current factors** (demand 30%, competition 30%, profitability 25%, trend 15%) — weights configurable
- Recommendation tiers: **5-tier system** — Excellent ≥85, Good 70-84, Fair 50-69, Poor 30-49, Avoid <30
- Competition analysis: **Weighted** — competitor count + avg review count + review velocity + market share (not just inverted scoring)

### Output Richness & Structure
- Fields per niche: **Current 7 fields** — niche name, category, keywords, competition level, BSR range, opportunity score, royalty estimate
- Sort/filter: **Sort + filter options** via CLI flags (`--sort`, `--min-score`, `--category`)
- Output format: **Summary report + list** — Markdown report with run metadata + full niche list
- Downstream feed: **ProductContext only** (consistent with architecture — no direct file output)
- File export: `--output results.json` and `--output results.md` for saved results
- Persistence: `kdp niches list` and `kdp niches show <id>` commands for cached results

### CLI & Workflow Integration
- CLI interface: **Standalone entry point** (`node dist/agents/niche-hunter/index.js --max=N`) for now
- Batch processing: **Batch all seeds** — single run analyzes all 20 seeds
- Error handling: **Retry with backoff** — up to 3 retries with exponential backoff per niche
- Pipeline: **Full WorkflowEngine integration** — registered in pipeline phases
- Dry-run: `--dry-run` flag to validate config without API calls
- Pipeline output: **Top 3-5 niches** passed downstream via ProductContext

### Architecture
- Integrate with **existing NicheHunterAgent** that extends `BaseAgent` (reference agent from Phase 1)
- All 4 services (BSR analyzer, keyword research, opportunity scorer, royalty estimator) remain as-is
- Amazon search suggestion scraper built as new service

### OpenCode's Discretion
- Exactly download/parse approach for Amazon autocomplete scraping
- Cache storage format (JSON file vs SQLite)
- CLI table formatting
- Cached results display design for `kdp niches list/show`
- Report Markdown template design

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/agents/niche-hunter/NicheHunterAgent.ts` — BaseAgent subclass with LLM + mock fallback. Extend for real implementation.
- `src/agents/niche-hunter/index.ts` — Standalone agent with all 4 services. Has CLI entry point, default seed list, category detection, and full analysis pipeline.
- `src/agents/niche-hunter/services/*` — 4 services (BSR analyzer, keyword research, opportunity scorer, royalty estimator) all implemented with tests.
- `src/agents/niche-hunter/types/index.ts` — Comprehensive type definitions for all services and agent output.
- `src/agents/niche-hunter/prompts.ts` — LLM system prompt for Groq-based niche analysis.

### Established Patterns
- All agents extend `BaseAgent<TInput, TOutput>` with lifecycle hooks, no constructor side-effects
- Vitest for testing, TypeScript strict mode
- Pino structured logging
- Commander.js CLI framework (used in foundation `kdp` CLI)
- GroqClient for LLM calls with token-aware rate limiting
- ProductContext for cross-agent state sharing

### Integration Points
- `src/agents/register.ts` — Agent registry where NicheHunterAgent is registered
- `src/orchestrator/WorkflowEngine.ts` — Pipeline phases where Niche Hunter slot exists
- `src/shared/state/ProductContext.ts` — Write niche analysis results for downstream agents
- `src/cli/index.ts` — `kdp` CLI can be extended with `kdp niches` subcommands

</code_context>

<specifics>
## Specific Ideas

- "I like how the current batch approach works — single run, output all results"
- Output should feel like a research report, not just raw data
- Tiers make it easy to scan: Excellent ones stand out immediately

</specifics>

<deferred>
## Deferred Ideas

- Helium 10 / Publisher Rocket API integration — when accuracy requirements exceed LLM estimates
- Historical BSR trend tracking — future enhancement for seasonality analysis
- Competitor deep-dive (per-ASIN analysis) — would add significant complexity

</deferred>

---

*Phase: 02-niche-hunter*
*Context gathered: 2026-05-12*
