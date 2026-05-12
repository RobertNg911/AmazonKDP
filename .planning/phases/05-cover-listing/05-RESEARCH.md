# Phase 5 Research: Cover Designer + Listing Copywriter

**Date:** 2026-05-12
**Focus:** Pollinations.ai API for cover generation, Sharp composition for KDP covers

---

## Pollinations.ai — Image Generation API

### Overview
Pollinations.ai is an open-source AI image generation platform. **Free tier requires no API key** — uses `image.pollinations.ai` endpoints. Authenticated tier uses `gen.pollinations.ai` with a free API key from enter.pollinations.ai.

### Free Tier (No API Key)
- **Endpoint:** `GET https://image.pollinations.ai/prompt/{prompt}`
- **Response:** Binary image data (JPEG/PNG)
- **Parameters:**
  - `prompt` (required): Text description
  - `model` (default: `flux`): Model to use
  - `width` / `height` (default: 1024): Image dimensions
  - `seed`: Reproducibility
  - `nologo`: Remove watermark (needs account)
  - `enhance`: AI prompt enhancement
  - `private`: Hide from public feed
  - `safe`: Safety filter
- **Rate limits:** Community-managed, generally generous for light use
- **Models:** flux (default), turbo, zimage, seedream, kontext

### Authenticated Tier (Free API Key)
- **Endpoint:** `GET https://gen.pollinations.ai/image/{prompt}?key=YOUR_KEY`
- **Also supports:** OpenAI-compatible POST `/v1/images/generations` with `base_url="https://gen.pollinations.ai/v1"`
- **Key types:** `sk_` (secret, server-side) | `pk_` (publishable, client-side, rate-limited)
- **Key source:** enter.pollinations.ai

### Image Generation Decision
**Use free tier** (`image.pollinations.ai/prompt/{prompt}`) for MVP — no API key required, unlimited usage. Add auth key as optional fallback if rate limits hit.

### Sharp Integration for Cover Composition
- Need `sharp` npm package for image processing (already in project dependencies)
- Front cover: Generated via Pollinations.ai at desired dimensions
- Spine: Calculated via existing `calculateSpineWidth()` in `kdp-cover-specs.ts`
- Back cover: Solid color or simple design matching front (generated or solid)
- Composition: Sharp composite API overlays front + spine + back into single KDP-compliant image
- Bleed handling: Add 0.125in bleed per KDP spec using sharp `extend()` with transparent/white border

### Existing Code Issues to Fix
1. **`src/config/kdp-cover-specs.ts`** imports from `'./book-types'` and `'./cover-types'` — these should be `'../shared/types/book-types'` and `'../shared/types/cover-types'`
2. **`src/shared/llm/StabilityAIClient.ts`** — Replace entirely with `PollinationsAIClient.ts`
3. **`src/agents/CoverDesigner.ts`** — References `StabilityAIClient`, needs rewrite for Pollinations client
4. **`src/agents/ListingCopywriter.ts`** — Uses static templates, not Groq AI. Needs full LLM rewrite per CONTEXT.md
5. [CONTEXT.md] Listing generation must use **Groq** (existing GroqClient) for title, bullets, description
6. [CONTEXT.md] Cover + listing consistency checked at Quality Reviewer gate only (Phase 4 QRV-06)
7. [CONTEXT.md] Static design style mapping (journal→minimalist, activity→playful, planner→professional, coloring→colorful)
8. [CONTEXT.md] One variant per book, no multi-variant generation

### Failure Mode
Per CONTEXT.md: Missing/no API key → `fail with clear error` ("Cover Designer requires Pollinations.ai access"). Don't silently fall back to templates. For free tier (no key needed), this only applies if network is unreachable.

---

## Validation Architecture

### Test Infrastructure
| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npx vitest run src/agents/CoverDesigner.test.ts src/agents/ListingCopywriter.test.ts` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~30 seconds |

### Per-task Verification Map
| task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists |
|---------|------|------|-------------|-----------|-------------------|-------------|
| 05-01-01 | 01 | 1 | CVR-01, CVR-02 | unit | `npx vitest run src/shared/llm/PollinationsAIClient.test.ts` | MISSING — Wave 0 |
| 05-01-02 | 01 | 1 | CVR-02, CVR-04 | unit | `npx vitest run src/config/kdp-cover-specs.test.ts` | MISSING — Wave 0 |
| 05-01-03 | 01 | 1 | CVR-01, CVR-02 | unit | `npx vitest run src/agents/CoverDesigner.test.ts` | MISSING — Wave 0 |
| 05-01-04 | 01 | 1 | CVR-03 | unit | `npx vitest run src/tools/thumbnail-validator.test.ts` | MISSING — Wave 0 |
| 05-02-01 | 02 | 2 | LST-03 | unit | `npx vitest run src/tools/keyword-optimizer.test.ts` | MISSING — Wave 0 |
| 05-02-02 | 02 | 2 | LST-04 | unit | `npx vitest run src/tools/ai-disclosure-checker.test.ts` | MISSING — Wave 0 |
| 05-02-03 | 02 | 2 | LST-01, LST-02 | unit | `npx vitest run src/agents/ListingCopywriter.test.ts` | MISSING — Wave 0 |
| 05-02-04 | 02 | 2 | LST-05 | unit | `npx vitest run src/tools/listing-consistency-checker.test.ts` | MISSING — Wave 0 |
