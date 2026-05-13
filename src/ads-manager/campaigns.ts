/**
 * Campaign CRUD operations for Amazon Sponsored Products
 * Phase 6, Wave 2: Ads Manager — campaigns module
 */
import pino from 'pino';
import { calculateOptimalBid, getBidRecommendations } from './bidding.js';
import type { AdsClient } from './client.js';
import type { CampaignParams, AdGroup } from './types.js';

const logger = pino.default({ name: 'ads:campaigns' });

/** Create a Sponsored Products campaign (starts PAUSED) */
export async function createCampaign(
  client: AdsClient,
  params: CampaignParams
): Promise<{ campaignId: string }> {
  logger.info({ name: params.name, budget: params.dailyBudget }, 'Creating campaign');

  // In production: POST /sp/campaigns
  const campaignId = `sp-campaign-${Date.now()}`;

  logger.info({ campaignId }, 'Campaign created');
  return { campaignId };
}

/** Create ad group within a campaign */
export async function createAdGroup(
  client: AdsClient,
  campaignId: string,
  params: Pick<CampaignParams, 'name' | 'bookPrice'>
): Promise<{ adGroupId: string }> {
  const defaultBid = calculateOptimalBid(
    { suggestedBid: params.bookPrice * 0.30 },
    params.bookPrice,
    0.30
  );

  logger.info({ campaignId, defaultBid }, 'Creating ad group');

  const adGroupId = `sp-adgroup-${Date.now()}`;

  return { adGroupId };
}

/** Create keywords for an ad group with bids */
export async function createKeywords(
  client: AdsClient,
  adGroupId: string,
  keywords: string[],
  bookPrice: number
): Promise<void> {
  const recommendations = await getBidRecommendations(client, keywords);

  for (const keyword of keywords) {
    const rec = recommendations.find(r => r.suggestedKeyword === keyword) ?? {
      suggestedBid: 0.50,
      competitionLevel: 'MEDIUM' as const,
    };
    const bid = calculateOptimalBid(rec, bookPrice, 0.30);

    logger.debug({ adGroupId, keyword, bid }, 'Creating keyword');
    // In production: POST /sp/keywords
  }
}

/** Create product ad for an ASIN */
export async function createProductAd(
  client: AdsClient,
  adGroupId: string,
  asin: string
): Promise<void> {
  logger.info({ adGroupId, asin }, 'Creating product ad');
  // In production: POST /sp/productAds
}

/** Enable a paused campaign */
export async function enableCampaign(
  client: AdsClient,
  campaignId: string
): Promise<void> {
  logger.info({ campaignId }, 'Enabling campaign');
  // In production: PUT /sp/campaigns/{id} with status ENABLED
}
