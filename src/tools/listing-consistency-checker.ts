/**
 * Listing Consistency Checker
 * Validates semantic alignment between cover and listing
 */

import { ConsistencyResult, ConsistencyIssue, CoverData, ListingData } from '../types/listing-types';

/**
 * Calculate keyword overlap between cover and listing
 * @param coverKeywords - Keywords from cover
 * @param listingKeywords - Keywords from listing
 * @returns Overlap percentage (0-1)
 */
function calculateKeywordOverlap(coverKeywords: string[], listingKeywords: string[]): number {
  if (coverKeywords.length === 0 || listingKeywords.length === 0) {
    return 0;
  }
  
  const coverSet = new Set(coverKeywords.map(k => k.toLowerCase()));
  const listingSet = new Set(listingKeywords.map(k => k.toLowerCase()));
  
  let overlap = 0;
  for (const keyword of listingSet) {
    if (coverSet.has(keyword)) {
      overlap++;
    }
  }
  
  // Return overlap as percentage of listing keywords
  return overlap / listingSet.length;
}

/**
 * Check title consistency between cover and listing
 * @param coverTitle - Title from cover
 * @param listingTitle - Title from listing
 * @returns Consistency issue if any
 */
function checkTitleConsistency(coverTitle: string, listingTitle: string): ConsistencyIssue | null {
  const coverWords = coverTitle.toLowerCase().split(/\s+/);
  const listingWords = listingTitle.toLowerCase().split(/\s+/);
  
  // Find matching words
  const coverSet = new Set(coverWords);
  const listingSet = new Set(listingWords);
  
  let matchingWords = 0;
  for (const word of coverSet) {
    if (listingSet.has(word) && word.length > 2) {
      matchingWords++;
    }
  }
  
  // Allow up to 2 words difference
  const difference = Math.abs(coverWords.length - listingWords.length) + 
    (coverSet.size - matchingWords);
  
  if (difference > 2) {
    return {
      type: 'title',
      description: `Title mismatch: "${coverTitle}" vs "${listingTitle}"`,
      suggestion: 'Ensure title is consistent between cover and listing',
    };
  }
  
  return null;
}

/**
 * Check audience consistency between cover and listing
 * @param coverAudience - Target audience from cover
 * @param listingAudience - Target audience from listing
 * @returns Consistency issue if any
 */
function checkAudienceConsistency(
  coverAudience: string, 
  listingAudience: string
): ConsistencyIssue | null {
  // Normalize and compare
  const coverNorm = coverAudience.toLowerCase().trim();
  const listingNorm = listingAudience.toLowerCase().trim();
  
  // Check if they're the same or similar
  if (coverNorm !== listingNorm && !coverNorm.includes(listingNorm) && !listingNorm.includes(coverNorm)) {
    return {
      type: 'audience',
      description: `Target audience mismatch: "${coverAudience}" vs "${listingAudience}"`,
      suggestion: 'Ensure target audience is consistent between cover and listing',
    };
  }
  
  return null;
}

/**
 * Check brand voice consistency between cover style and listing tone
 * @param coverStyle - Design style from cover
 * @param listingTone - Tone from listing bullet points
 * @returns Consistency issue if any
 */
function checkVoiceConsistency(coverStyle: string, listingTone: string): ConsistencyIssue | null {
  // Map styles to expected tones
  const styleToTone: Record<string, string[]> = {
    minimalist: ['professional', 'clean', 'simple'],
    colorful: ['vibrant', 'fun', 'creative'],
    professional: ['professional', 'organized', 'productivity'],
    playful: ['fun', 'playful', 'engaging'],
  };
  
  const expectedTones = styleToTone[coverStyle.toLowerCase()] || styleToTone.professional;
  const listingToneLower = listingTone.toLowerCase();
  
  // Check if listing tone matches expected
  const matchesExpected = expectedTones.some(tone => listingToneLower.includes(tone));
  
  if (!matchesExpected && listingTone) {
    return {
      type: 'voice',
      description: `Brand voice mismatch: cover style "${coverStyle}" vs listing tone "${listingTone}"`,
      suggestion: `Ensure listing tone aligns with cover style (${expectedTones.join(', ')})`,
    };
  }
  
  return null;
}

/**
 * Check listing consistency between cover and listing
 * @param coverData - Cover data from CoverDesigner
 * @param listingData - Listing data from ListingCopywriter
 * @returns Consistency result with score
 */
export function checkListingConsistency(
  coverData: CoverData,
  listingData: ListingData
): ConsistencyResult {
  const issues: ConsistencyIssue[] = [];
  let score = 1.0;
  
  // Check title consistency
  const titleIssue = checkTitleConsistency(coverData.title, listingData.title);
  if (titleIssue) {
    issues.push(titleIssue);
    score -= 0.3;
  }
  
  // Check keyword consistency (need at least 50% overlap)
  const keywordOverlap = calculateKeywordOverlap(
    coverData.keywords,
    listingData.backendKeywords
  );
  
  if (keywordOverlap < 0.5) {
    issues.push({
      type: 'keywords',
      description: `Low keyword overlap (${Math.round(keywordOverlap * 100)}%) between cover and listing`,
      suggestion: 'Ensure at least 50% of listing keywords appear in cover design',
    });
    score -= 0.2;
  }
  
  // Check audience consistency
  const audienceIssue = checkAudienceConsistency(
    coverData.targetAudience,
    listingData.bulletPoints.join(' ')
  );
  if (audienceIssue) {
    issues.push(audienceIssue);
    score -= 0.2;
  }
  
  // Check voice consistency
  const voiceIssue = checkVoiceConsistency(
    coverData.designStyle,
    listingData.bulletPoints.join(' ')
  );
  if (voiceIssue) {
    issues.push(voiceIssue);
    score -= 0.15;
  }
  
  // Ensure score is between 0 and 1
  score = Math.max(0, Math.min(1, score));
  
  const consistent = issues.length === 0;
  
  return {
    consistent,
    issues,
    score,
  };
}

/**
 * Get summary of consistency check
 * @param result - Consistency result
 * @returns Human-readable summary
 */
export function getConsistencySummary(result: ConsistencyResult): string {
  if (result.consistent) {
    return `Cover and listing are fully consistent (${Math.round(result.score * 100)}% score)`;
  }
  
  const issueCount = result.issues.length;
  return `Found ${issueCount} consistency issue(s). Score: ${Math.round(result.score * 100)}%`;
}

export default checkListingConsistency;