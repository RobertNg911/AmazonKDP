---
phase: 05
slug: cover-listing
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-05-12
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npx vitest run src/agents/CoverDesigner.test.ts src/agents/ListingCopywriter.test.ts` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run <task-test-file>`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | CVR-01 | unit | `npx vitest run src/shared/llm/PollinationsAIClient.test.ts` | ❌ W0 | ⬜ pending |
| 05-01-02 | 01 | 1 | CVR-02, CVR-04 | unit | `npx vitest run src/config/kdp-cover-specs.test.ts` | ❌ W0 | ⬜ pending |
| 05-01-03 | 01 | 1 | CVR-01, CVR-02, CVR-03 | unit | `npx vitest run src/agents/CoverDesigner.test.ts` | ❌ W0 | ⬜ pending |
| 05-02-01 | 02 | 2 | LST-03 | unit | `npx vitest run src/tools/keyword-optimizer.test.ts` | ❌ W0 | ⬜ pending |
| 05-02-02 | 02 | 2 | LST-04 | unit | `npx vitest run src/tools/ai-disclosure-checker.test.ts` | ❌ W0 | ⬜ pending |
| 05-02-03 | 02 | 2 | LST-01, LST-02 | unit | `npx vitest run src/agents/ListingCopywriter.test.ts` | ❌ W0 | ⬜ pending |
| 05-02-04 | 02 | 2 | LST-05 | unit | `npx vitest run src/tools/listing-consistency-checker.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/shared/llm/PollinationsAIClient.test.ts` — stubs for CVR-01
- [ ] `src/config/kdp-cover-specs.test.ts` — stubs for CVR-02, CVR-04
- [ ] `src/agents/CoverDesigner.test.ts` — stubs for CVR-01, CVR-02, CVR-03
- [ ] `src/tools/keyword-optimizer.test.ts` — stubs for LST-03
- [ ] `src/tools/ai-disclosure-checker.test.ts` — stubs for LST-04
- [ ] `src/agents/ListingCopywriter.test.ts` — stubs for LST-01, LST-02
- [ ] `src/tools/listing-consistency-checker.test.ts` — stubs for LST-05
- [ ] `src/config/kdp-cover-specs.ts` — fix import paths (`'../shared/types/...'`)
- [ ] `src/shared/llm/PollinationsAIClient.ts` — new Pollinations.ai client

*Existing infrastructure (vitest, GroqClient) covers core dependencies.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Cover image visually renders correctly | CVR-01 | Visual quality assessment | Run CoverDesigner, inspect `output/covers/*.png` for correct front+spine+back composition |
| Cover title readable at thumbnail | CVR-03 | Edge cases in OCR | Generate cover with long title, check thumbnail validation output |
| Listing text reads naturally (not keyword-stuffed) | LST-01 | Subjective quality | Review generated listing text for readability and natural language |

*All other phase behaviors have automated verification.*

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
