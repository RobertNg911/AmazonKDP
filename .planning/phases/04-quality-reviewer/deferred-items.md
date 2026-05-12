# Deferred Items — Phase 04 Quality Reviewer

Items discovered during execution that are out of scope for individual plans,
logged for future gap-closure plans or maintenance.

## [GAP-04] Test Fixture Creation

### 1. DPI validation test still fails
- **Test:** pdf-validator.test.ts — "should fail DPI below 300"
- **Issue:** Generated fixture low-dpi.pdf has no embedded images, so checkDPI() returns null and no DPI error is produced
- **Root cause:** pdf-lib doesn't easily support embedding low-res images for testing; DPI validation is best-effort
- **Status:** Pre-existing gap (from GAP-01); test expectations cannot be met without a fixture containing actual low-res images
- **Recommendation:** Either (a) embed a low-res JPEG in a future fixture script using pdf-lib's mbedJpg(), or (b) update the test expectation to accept the best-effort nature

### 2. Uniqueness score tests are fragile
- **Tests:** uniqueness-validator.test.ts — "should score 30% for 30% different content" / "should score 70% for 70% different content"
- **Issue:** Tests pre-populate catalog with short hash strings ('abc'), then compare against full SHA-256 hashes from fixture files. Since dimension-based hashing produces identical hashes for all 6x9 28-page fixtures, and short vs long hash comparison is character-position-sensitive, scores are unpredictable
- **Root cause:** UniquenessValidator uses page-dimension hashing (not content-based hashing), so all 6x9 28-page fixtures produce identical hashes
- **Status:** Known limitation of the MVP approach (documented in code comments)
- **Recommendation:** Either fix the uniqueness tests to use realistic catalog entries, or upgrade the hashing approach to actual content comparison

### 3. No-bleed check fails on content-reach test
- **Test:** pdf-validator.test.ts — "should fail bleed below 0.125" when content reaches edge"
- **Current:** The no-bleed fixture has text content centered (no edge-to-edge content). The bleed check looks for XObject images at near-full-page size, so it correctly returns false → bleed error is pushed
- **Note:** This test actually PASSES because the bleed check looks for images, and text-only PDFs have no images. The "Bleed insufficient" error is correctly generated.
