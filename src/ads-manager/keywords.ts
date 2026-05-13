/**
 * Keyword extraction and suggestion for Ads Manager
 * Phase 6, Wave 2: Ads Manager — keywords module
 */
import type { BookData } from '../kdp-connector/types.js';

const MAX_KEYWORD_BYTES = 249;
const STOP_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they']);

/** Extract keywords from BookData keywords + title + subtitle words */
export function extractKeywords(book: BookData): string[] {
  const keywords: string[] = [...book.keywords];

  // Extract words from title
  const titleWords = book.title
    .split(/[\s,.\-:;!?()]+/)
    .map(w => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));

  for (const word of titleWords) {
    if (!keywords.includes(word)) {
      keywords.push(word);
    }
  }

  // Extract words from subtitle
  if (book.subtitle) {
    const subtitleWords = book.subtitle
      .split(/[\s,.\-:;!?()]+/)
      .map(w => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
      .filter(w => w.length > 2 && !STOP_WORDS.has(w));

    for (const word of subtitleWords) {
      if (!keywords.includes(word)) {
        keywords.push(word);
      }
    }
  }

  // Remove duplicates (case-insensitive)
  const seen = new Set<string>();
  const deduped = keywords.filter(k => {
    const lower = k.toLowerCase();
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });

  // Byte-limit each keyword field (≤249 bytes)
  return deduped.map(k => truncateToBytes(k, MAX_KEYWORD_BYTES));
}

/** Truncate string to max bytes */
function truncateToBytes(str: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(str);
  if (encoded.length <= maxBytes) return str;
  let result = '';
  for (const byte of encoded) {
    if (result.length + 1 > maxBytes) break;
    result += String.fromCharCode(byte);
  }
  // Decode back — might have partial char at end, just trim
  try {
    return new TextDecoder().decode(encoder.encode(result)).slice(0, -1);
  } catch {
    return result;
  }
}

/** Get keyword suggestions from Amazon (SP-API) */
export async function getKeywordSuggestions(
  _client: unknown,
  _asins: string[]
): Promise<string[]> {
  // In production: calls SP-API keywordSuggestions endpoint
  // Returns: suggested keywords from Amazon based on ASINs
  return [];
}
