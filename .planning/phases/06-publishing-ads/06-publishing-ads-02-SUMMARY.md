# Phase 6, Plan 02 — Ads Manager

**Status:** Complete
**Tests:** 17/17 passing across 5 test files

## What was built

| Module | File | Purpose |
|--------|------|---------|
| Types | `src/ads-manager/types.ts` | SPAPIConfig, CampaignParams, AdGroup, BidRecommendation, CampaignCreateResult, enums |
| Client | `src/ads-manager/client.ts` | SP-API client wrapper with auto-token refresh, AdsClient interface |
| Bidding | `src/ads-manager/bidding.ts` | calculateOptimalBid (price × ACoS cap), getBidRecommendations |
| Keywords | `src/ads-manager/keywords.ts` | extractKeywords from BookData, duplicate removal, 249-byte limit, getKeywordSuggestions |
| Campaigns | `src/ads-manager/campaigns.ts` | CRUD: createCampaign, createAdGroup, createKeywords, createProductAd, enableCampaign |
| Entry point | `src/ads-manager/index.ts` | launchCampaign orchestrator, activateCampaign (user-verified enable) |
| Agent | `src/agents/ads-manager-agent.ts` | AdsManagerAgent extends BaseAgent, reads ProductContext, writes campaignResult |

## Key design decisions

- Campaigns start **PAUSED** — user must verify before `enableCampaign()` is called
- Bid cap = `min(suggestedBid, bookPrice × 0.30)` (target 30% ACoS)
- Keywords extracted from BookData.keywords + title + subtitle words, deduped, byte-limited to 249
- SP-API calls simulated — production integration requires actual credentials

## Dependencies

- Phase 1: BaseAgent, ProductContext, pino logger
- Phase 6 Plan 01: BookData type from kdp-connector
- External: SP-API credentials (.env)
