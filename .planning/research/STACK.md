# Stack Research

**Domain:** KDP Low-Content Book Automation
**Researched:** 2026-05-11
**Confidence:** HIGH

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Node.js | 22 LTS (22.x) | Runtime | Current LTS with long-term support (non-EOL), native ESM, fetch API, improved performance for I/O-heavy book generation pipelines |
| TypeScript | 5.7+ | Language | Strict typing catches dimension/coordinate bugs in KDP layout math, `groq-sdk` and `@amazon-sp-api-release` ship native types |
| Groq AI (via `groq-sdk`) | 1.1.2+ | LLM Inference | 500+ tokens/sec inference is 10x faster than cloud GPU providers (critical for batch book generation); Llama 3.1 8B at $0.05/M input tokens is the cheapest production-grade LLM API available; OpenAI-compatible SDK makes migration trivial |
| Redis | 7.2+ | Queue Backend | Required by BullMQ for job persistence, exactly-once semantics, and cross-worker coordination; sub-millisecond latency for job state |
| BullMQ | 5.76+ | Job Queue / Orchestration | Actively maintained (5.1M weekly downloads), TypeScript-first, supports parent-child job flows (a.k.a. FlowProducer for DAGs), priority queues, repeatable (cron) jobs, sandboxed workers; the de facto standard for Node.js job queues in 2026 |

### PDF Generation (Book Interiors)

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| PDFKit | 0.18.0+ | Programmatic PDF generation | Battle-tested (11M+ weekly downloads), fine-grained control over page layout, supports font embedding, vector graphics, images, multi-page documents; ideal for journal interiors (lined/dotted pages), activity books (puzzles/mazes require precise coordinate control), and coloring books (image placement + borders) |
| sharp | 0.34.5+ | Image compositing & manipulation | The standard for Node.js image processing (32K stars, 31M weekly downloads), 4-5x faster than ImageMagick; used to composite cover wraps (front + spine + back), resize generated AI images to KDP cover dimensions, convert color spaces, and embed barcode placeholders |
| pdf-lib | (utility only) | PDF metadata & merging | Lightweight library for merging PDFKit outputs into a complete manuscript, setting PDF metadata (title, author, subject), and adding bookmarks/outlines; no native dependencies, works in pure JS |

### Image Generation & Cover Design

| Service/API | Version | Purpose | Why Recommended |
|-------------|---------|---------|-----------------|
| Stability AI (Stable Image API) | v2beta API | AI cover art generation | Stable Diffusion 3.5 provides controllable, high-quality image generation at $0.03/image (Core) to $0.08/image (Ultra); supports 1024x1024 output that can be composited into book covers; REST API with Node.js SDK (`stability-ai` npm package, v2.x) |
| Playwright | 1.52+ | Cover HTML-to-image rendering | For generating text-overlay mockups and proof covers before final compositing (render cover templates as HTML, screenshot for preview) |

### Amazon API Integration

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| `@amazon-sp-api-release/amazon-sp-api-sdk-js` | 1.7.3+ | Amazon SP-API | Official Amazon SDK for Selling Partner API (1.7.3 released Mar 2026); handles LWA authentication, auto-token refresh, rate limiting, retry logic; used for ads management (Sponsored Products API), inventory, sales reporting |
| Playwright | 1.52+ | KDP web interface automation | **KDP has no official API** — all book submission (upload manuscript, set pricing, publish) must go through the KDP website. Playwright is the 2026 standard for browser automation (7M weekly downloads, surpasses Puppeteer). Key advantages: auto-waiting eliminates flaky scripts, `fill()` replaces `type()`, browser contexts enable parallel book uploads without separate browser instances |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `groq-sdk` | 1.1.2 | Groq AI API client | Every AI agent needs it — the only Groq SDK (officially maintained, 710K weekly downloads) |
| `zod` | 3.23+ | Schema validation & type inference | Validate LLM outputs (JSON mode) for structured responses from niche research, listing copy, quality checks; transforms raw Groq responses into typed objects |
| `pino` | 9.x | Structured logging | Fast, low-overhead structured logger for debugging agent pipelines and auditing book generation history (writes JSON lines, integrates with log aggregators) |
| `dotenv` | 16.x | Environment config | Manage API keys and credentials (Groq API key, SP-API credentials, Stability AI key) |
| `node-cron` | 3.x | Time-based scheduling | Daily/weekly scheduling for niche research, ads review, performance analysis agents (agents 1, 6, 7) |
| `date-fns` | 4.x | Date manipulation | Date calculations for book metadata (publication dates, ad campaign scheduling, performance reporting) |
| `tsx` | 4.x (dev) | TypeScript execution | Run TypeScript agent scripts directly without build step during development (`npx tsx src/agents/niche-hunter.ts`) |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| `tsx` | TypeScript execution for development | Faster than `ts-node`, supports ESM natively |
| `vitest` | Testing framework | Compatible with Jest API but faster, native TypeScript/ESM support |
| `biome` | Linting & formatting | Faster than ESLint + Prettier combined, zero-config |
| `nodemon` | Auto-restart on file changes | Watch mode for agent development |
| `RedisInsight` | Redis GUI | Monitor BullMQ queues, inspect job states during development |
| `Bull Board` | BullMQ UI dashboard | Web-based admin UI for queues — monitor jobs, retry failures, inspect data |

## Installation

```bash
# Core dependencies
npm install groq-sdk zod pino dotenv node-cron date-fns

# PDF & Image processing
npm install pdfkit sharp pdf-lib

# Queue system
npm install bullmq ioredis

# Browser automation (KDP submission + cover rendering)
npm install playwright
npx playwright install chromium

# Amazon SP-API
npm install @amazon-sp-api-release/amazon-sp-api-sdk-js

# Dev dependencies
npm install -D typescript tsx vitest biome @types/node
```

## Groq Model Allocation by Agent

| Agent | Recommended Model | Cost (Input/Output per 1M tokens) | Rationale |
|-------|-------------------|------------------------------------|-----------|
| Niche Hunter | Llama 3.3 70B Versatile | $0.59 / $0.79 | Needs complex reasoning for market analysis, trend validation, and competitive assessment |
| Manuscript Generator | Llama 3.1 8B Instant | $0.05 / $0.08 | Low-content books have simple, repetitive patterns; 8B is sufficient for journal prompts, activity instructions |
| Cover Designer | Llama 3.1 8B Instant | $0.05 / $0.08 | Writes image generation prompts (not the actual design); 8B handles prompt engineering well |
| Listing Copywriter | Llama 3.1 8B Instant | $0.05 / $0.08 | SEO title/description writing is a straightforward text generation task |
| Quality Reviewer | Llama 3.3 70B Versatile | $0.59 / $0.79 | Needs careful reasoning to check for errors, inconsistencies, and KDP compliance before GO/NO-GO decision |
| Ads Manager | Llama 3.3 70B Versatile | $0.59 / $0.79 | Keyword research and bid optimization require understanding of competitive landscape |
| Performance Analyst | Llama 3.3 70B Versatile | $0.59 / $0.79 | Data analysis and trend interpretation need advanced reasoning |
| Master Orchestrator | Llama 3.1 8B Instant | $0.05 / $0.08 | Orchestration is routing/coordination, not heavy reasoning; 8B keeps costs low for the most-called agent |

**Cost-saving recommendation:** Use the Batch API (50% discount) for niche research and manuscript generation when processing multiple books at once. Batch processing has a 24h-7d window but costs half as much.

## Alternatives Considered

| Category | Recommended | Alternative | Why Not Alternative |
|----------|-------------|-------------|---------------------|
| PDF Generation | PDFKit | pdfmake | pdfmake is good for text-heavy reports but struggles with custom layouts (lined pages, mazes, dot grids). PDFKit gives pixel-level control for activity book elements |
| PDF Generation | PDFKit | modern-pdf-lib | Promising (TypeScript-native, WASM-accelerated) but too new — only 4 releases, no KDP-specific usage in the wild. PDFKit has 15+ years of battle-testing |
| PDF Generation | PDFKit | podpdf | ~9KB and ultrafast, but no PNG support in base edition, zero KDP-specific tooling, too risky for production |
| Image Generation | Stability AI | DALL-E 3 (OpenAI) | DALL-E is $0.04-$0.08/image for 1024x1024 but gives less control over specific dimensions needed for KDP covers (custom aspect ratios). Stability AI's APIs support direct dimension parameters |
| Image Generation | Stability AI | Replicate | Replicate charges per-second of compute, unpredictable costs for batch generation. Stability AI's fixed per-image pricing is more predictable for budgeting |
| Image Generation | Stability AI | Midjourney | No official API — only Discord-based, impossible to automate in a headless pipeline |
| Browser Automation | Playwright | Puppeteer | Puppeteer is in maintenance mode (bug fixes only); Playwright has auto-waiting, better browser context isolation, built-in `fill()` for form inputs. For KDP form-heavy workflows, Playwright reduces flakiness significantly |
| Amazon API | `@amazon-sp-api-release/amazon-sp-api-sdk-js` | `@selling-partner-api/sdk` (community) | Community SDK is well-typed but may lag behind Amazon API changes. Official Amazon SDK has better support and automatic updates |
| Queue System | BullMQ | LangChain/LangGraph | LangGraph is overkill for this use case — we have 8 specialized agents with clear inputs/outputs, not complex agentic reasoning loops. BullMQ's FlowProducer handles the pipeline DAG more simply and with lower latency |
| Queue System | BullMQ | Agenda (MongoDB) | Adding MongoDB just for job persistence adds operational complexity. Redis is already simpler (single binary, in-memory) and BullMQ is more performant |
| Image Manipulation | sharp | jimp (pure JS) | jimp is 10x slower for batch operations. With 20-100 books/month × multiple images each, sharp's libvips acceleration is necessary |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| **Puppeteer** for new code | Maintenance mode since 2025, bug fixes only, no auto-waiting, no multi-browser support; 2026 articles consistently recommend Playwright for new projects | Playwright 1.52+ |
| **Bull** (not BullMQ) | Maintenance mode since 2023, bug fixes only, JavaScript (not TS), fewer features (no FlowProducer, no parent-child dependencies) | BullMQ 5.x |
| **html-pdf / wkhtmltopdf** | Deprecated (wkhtmltopdf EOL 2023), requires Qt system dependency, inconsistent KDP-compliant output | PDFKit 0.18.x |
| **jimp** for image processing | Pure JavaScript, 10x slower than sharp, crashes on batch processing of 300 DPI images | sharp 0.34.x |
| **Cheerio / jsdom** for KDP scraping | KDP pages are React/AJAX-heavy, require JavaScript execution; Cheerio can't handle dynamic content | Playwright (full browser) |
| **OpenAI API** for LLM | 10-20x more expensive than Groq for equivalent open models (GPT-4o mini: $0.15/M input vs Llama 3.1 8B: $0.05/M input) | Groq AI (via `groq-sdk`) |
| **Selenium** for browser automation | Heavy (requires Java/Selenium Grid), slower startup, more complex API for form filling | Playwright 1.52+ |
| **node-canvas** for cover images | C++ native compilation issues on Windows, heavy memory usage, no hardware acceleration | sharp 0.34.x + Stability AI |
| **@langchain/langchain** full framework | Heavy abstraction layer, adds ~200 extra dependencies, couples you to their model/tool abstractions; for 8 deterministic agents with clear roles, direct `groq-sdk` + BullMQ is simpler and more maintainable | Custom agent dispatcher + `groq-sdk` |

## Stack Patterns by Variant

**If running on single machine (MVP/early stage):**
- Use BullMQ with a local Redis instance (Docker: `docker run -d -p 6379:6379 redis:7-alpine`)
- All agents run in the same Node.js process using BullMQ workers
- Covers generated via Stability AI API (no GPU needed locally)
- Playwright connects to local Chromium

**If scaling to multiple machines:**
- Move Redis to a managed service (Upstash, Redis Enterprise, or ElastiCache)
- Deploy BullMQ workers as separate processes (one per CPU core or as Docker containers)
- Keep Playwright in a dedicated "browser" service with persistent browser context
- Use BullMQ's sandboxed workers (`worker.process()` with separate files) for crash isolation

**If minimizing costs (<$5K/month target):**
- Use Groq Batch API for manuscript generation (50% discount, 24h window is fine for books)
- Generate covers with Stable Image Core ($0.03/image) instead of Ultra ($0.08)
- Use Llama 3.1 8B for all agents except Niche Hunter and Quality Reviewer
- Cache niche research results locally to avoid redundant API calls
- Use BullMQ's job deduplication to avoid duplicate book generation

**If Amazon SP-API is not yet needed (early phase):**
- Skip SP-API SDK entirely — all interaction is via Playwright → KDP website
- Sales data can be scraped from KDP Reports dashboard via Playwright
- Add SP-API later when automating ads management and bulk reporting

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| PDFKit 0.18.x | Node.js 18+ | Works with all modern Node versions |
| sharp 0.34.x | Node.js ^18.17.0 or >=20.3.0 | Prebuilt binaries for Windows/macOS/Linux |
| BullMQ 5.x | Redis 6.2+ (recommended: 7.x) | Redis 6.2 required for some commands |
| ioredis 5.x | Redis 6+ | Default client for BullMQ |
| Playwright 1.52+ | Node.js 16+ | Chromium browser installed separately via `npx playwright install chromium` |
| `groq-sdk` 1.x | Node.js 20+ LTS | 0 dependencies, TypeScript 4.9+ |
| `@amazon-sp-api-release/amazon-sp-api-sdk-js` 1.7.x | Node.js 14+ | Requires Java for initial codegen (setup only) |

## Sources

- [Context7: Groq TypeScript SDK](https://github.com/groq/groq-typescript) — v1.1.2 confirmed, chat completions API, audio support
- [Context7: Groq pricing](https://groq.com/pricing) — Llama 3.1 8B $0.05/$0.08, Llama 3.3 70B $0.59/$0.79, Batch API 50% discount
- [Context7: Groq Batch API](https://console.groq.com/docs/batch) — batch processing details, model availability
- [npm: PDFKit 0.18.0](https://www.npmjs.com/package/pdfkit) — latest release Mar 2026, active development
- [npm: sharp 0.34.5](https://www.npmjs.com/package/sharp) — 31M weekly downloads, libvips-based
- [GitHub: BullMQ](https://github.com/taskforcesh/bullmq) — active development (812 releases, 8.6K stars)
- [npm: @amazon-sp-api-release/amazon-sp-api-sdk-js](https://www.npmjs.com/package/@amazon-sp-api-release/amazon-sp-api-sdk-js) — v1.7.3 (Mar 2026), official Amazon SDK
- [Playwright vs Puppeteer 2026 comparison](https://browsaur.dev/blog/puppeteer-vs-playwright-2026) — confirmed Playwright is recommended for new projects in 2026
- [Job Queues in Production 2026](https://dev.to/axiom_agent/nodejs-job-queues-in-production-bullmq-bull-and-worker-threads-3c35) — BullMQ confirmed as 2026 standard
- [Stability AI pricing](https://platform.stability.ai/pricing) — Stable Image Core $0.03/image, Ultra $0.08/image (per credits as of May 2026)
- [KDP Cover Requirements](https://www.kdpeasy.com/guides/kdp-cover-requirements) — Technical specs for KDP covers (bleed, trim sizes, DPI)
- [Amazon KDP Help: Cover Image Guidelines](https://kdp.amazon.com/en_US/help/topic/G6GTK3T3NUHKLEFX) — Official KDP cover requirements
- [Amazon SP-API JavaScript SDK tutorial](https://developer-docs.amazon.com/sp-api/docs/tutorial-automate-your-sp-api-calls-using-javascript-sdk-for-node-js) — Official SP-API integration guide
- [GitHub: auto-kdp](https://github.com/ekr0/auto-kdp) — Reference implementation for KDP browser automation (Puppeteer-based)

---

*Stack research for: Amazon KDP Low-Content Book Automation with Node.js + Groq AI*
*Researched: 2026-05-11*
