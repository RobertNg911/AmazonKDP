# Requirements — Amazon KDP Automation System

## v1 Requirements

### Foundation
- [x] **FND-01**: BaseAgent abstract class với lifecycle hooks (init, run, cleanup)
- [x] **FND-02**: GroqClient wrapper với token-aware rate limiting (30 RPM / 6K TPM)
- [x] **FND-03**: WorkflowEngine — deterministic state machine cho agent pipeline
- [x] **FND-04**: CLI scaffolding — run single agent, run full pipeline
- [x] **FND-05**: Shared ProductContext (Blackboard pattern) — agents đọc/ghi central state
- [x] **FND-06**: Logging & error handling framework

### Niche Hunter (Agent 1)
- [x] **NCH-01**: Research Amazon BSR (Best Sellers Rank) theo category
- [x] **NCH-02**: Analyze search volume & competition metrics
- [x] **NCH-03**: Output top 20 niches có tiềm năng với scoring
- [x] **NCH-04**: Validate niche profitability (royalty estimation, competition density)

### Manuscript Generator (Agent 2)
- [ ] **MGN-01**: Generate journal interiors (lined, dotted, blank, grid, planner pages)
- [ ] **MGN-02**: Generate activity book pages (mazes, word search, sudoku, crosswords)
- [ ] **MGN-03**: PDFKit output — KDP-compliant trim size, margins, bleed, DPI
- [ ] **MGN-04**: Per-book uniqueness enforcement (≥30% unique interior content)
- [ ] **MGN-05**: Font embedding (including non-Latin if targeting international)

### Cover Designer (Agent 3)
- [ ] **CVR-01**: Prompt generation → Stability AI API for cover images
- [ ] **CVR-02**: KDP-compliant cover dimensions (front + back + spine)
- [ ] **CVR-03**: Thumbnail readability validation (100×150px test)
- [ ] **CVR-04**: Spine width calculation based on page count + paper type

### Listing Copywriter (Agent 4)
- [ ] **LST-01**: Title generation — natural language, SEO tối ưu cho A10/Rufus
- [ ] **LST-02**: Subtitle, bullet points, product description
- [ ] **LST-03**: Backend keyword fields (7 fields, byte-limited)
- [ ] **LST-04**: AI disclosure metadata compliance (Amazon 2025+ policy)
- [ ] **LST-05**: Category & browse node recommendations

### Quality Reviewer (Agent 5)
- [ ] **QRV-01**: PDF spec validation (trim size, margins, bleed, DPI)
- [ ] **QRV-02**: Content uniqueness check (≥30% threshold)
- [ ] **QRV-03**: AI disclosure compliance verification
- [ ] **QRV-04**: Cover thumbnail readability check
- [ ] **QRV-05**: Metadata & listing compliance check
- [ ] **QRV-06**: GO / NO GO decision with detailed report

### KDP Connector (Publishing)
- [ ] **KDP-01**: Playwright-based browser automation for book upload
- [ ] **KDP-02**: CDP-level DOM manipulation (bypass KDP anti-bot)
- [ ] **KDP-03**: Handle KDP form workflows (title, description, pricing, categories)
- [ ] **KDP-04**: Upload rhythm scheduling (max 3 books/day, randomized timing)
- [ ] **KDP-05**: Error recovery & retry logic for upload failures

### Ads Manager (Agent 6)
- [ ] **ADS-01**: Amazon Ads API integration (SP campaigns)
- [ ] **ADS-02**: Keyword research & suggestion từ listing content
- [ ] **ADS-03**: Campaign structure creation (auto + manual targeting)
- [ ] **ADS-04**: Bid suggestion based on competition & margin

### Performance Analyst (Agent 7)
- [ ] **PRF-01**: Amazon SP-API integration for sales data
- [ ] **PRF-02**: KDP Reports data extraction
- [ ] **PRF-03**: Weekly performance dashboard & optimization plan
- [ ] **PRF-04**: Agent 1-7 data correlation (which niches/books perform)

### Master Orchestrator (Agent 8)
- [ ] **ORD-01**: Sequential single-book pipeline (Niche → Manuscript → Cover → Listing → Review → Publish)
- [ ] **ORD-02**: BullMQ-based batch pipeline for multi-book parallel execution
- [ ] **ORD-03**: Agent health monitoring & retry logic
- [ ] **ORD-04**: State persistence & resume capability
- [ ] **ORD-05**: CLI command: `kdp publish --niche "journal" --count 5`

## v2 Requirements (Deferred)

- Web UI dashboard for monitoring & manual override
- Multi-account KDP orchestration
- Hardcover format support
- Non-English market publishing (Amazon EU, JP)
- A+ Content generation
- Print-on-demand beyond KDP (IngramSpark)

## Out of Scope

- High-content books (fiction, non-fiction) — low-content only
- Real-time sales bidding — weekly optimization đủ cho phase đầu
- Mobile app — CLI-only, có thể thêm UI sau

## Traceability

| REQ-ID | Phase | Notes |
|--------|-------|-------|
| FND-01..06 | 1 | Foundation |
| NCH-01..04 | 2 | Niche Hunter |
| MGN-01..05 | 3 | Manuscript Generator |
| QRV-01..06 | 4 | Quality Reviewer |
| CVR-01..04 | 5 | Cover Designer |
| LST-01..05 | 5 | Listing Copywriter |
| KDP-01..05 | 6 | KDP Connector + Publishing |
| ADS-01..04 | 6 | Ads Manager |
| PRF-01..04 | 7 | Performance Analyst |
| ORD-01..05 | 8 | Master Orchestrator |

---
*Last updated: 2026-05-11 after research synthesis*
