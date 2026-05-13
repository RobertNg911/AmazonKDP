/**
 * Ads Manager — Main entry point
 * Phase 6, Wave 2: Orchestrates full ad campaign setup
 */
import { createAdsClient } from './client.js';
import { extractKeywords } from './keywords.js';
import { createCampaign, createAdGroup, createKeywords, createProductAd, enableCampaign } from './campaigns.js';
import { calculateOptimalBid, getBidRecommendations } from './bidding.js';
import type { SPAPIConfig, CampaignParams, CampaignCreateResult } from './types.js';
import type { BookData } from '../kdp-connector/types.js';
import pino from 'pino';

const logger = pino.default({ name: 'ads:manager' });

/** Launch a Sponsored Products campaign for a published book */
export async function launchCampaign(
  book: BookData,
  asin: string,
  config: SPAPIConfig
): Promise<CampaignCreateResult> {
  logger.info({ title: book.title, asin }, 'Launching campaign');

  const client = createAdsClient(config);

  // Extract keywords from book data
  const keywords = extractKeywords(book);
  logger.info({ keywordCount: keywords.length }, 'Keywords extracted');

  // Create campaign (starts PAUSED for verification)
  const { campaignId } = await createCampaign(client, {
    name: `${book.title} - SP Campaign`,
    bookAsin: asin,
    keywords,
    bookPrice: book.price,
    dailyBudget: 5.00, // Conservative initial budget
  });

  // Create ad group
  const { adGroupId } = await createAdGroup(client, campaignId, {
    name: `${book.title} Ad Group`,
    bookPrice: book.price,
  });

  // Add keywords with bids
  await createKeywords(client, adGroupId, keywords, book.price);

  // Create product ad for ASIN
  await createProductAd(client, adGroupId, asin);

  // Calculate all bids for result
  const recommendations = await getBidRecommendations(client, keywords);
  const bids: Record<string, number> = {};
  for (const keyword of keywords) {
    const rec = recommendations.find(r => r.suggestedKeyword === keyword) ?? { suggestedBid: 0.50 };
    bids[keyword] = calculateOptimalBid(rec, book.price, 0.30);
  }

  logger.info({ campaignId, adGroupId, keywordCount: keywords.length }, 'Campaign launched (PAUSED)');

  return { campaignId, adGroupId, keywords, bids };
}

/** Enable a campaign (call after user verification) */
export async function activateCampaign(
  config: SPAPIConfig,
  campaignId: string
): Promise<void> {
  const client = createAdsClient(config);
  await enableCampaign(client, campaignId);
  logger.info({ campaignId }, 'Campaign activated');
}

export { createAdsClient };
