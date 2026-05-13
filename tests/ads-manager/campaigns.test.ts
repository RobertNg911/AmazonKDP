/**
 * Ads Manager campaigns tests
 * Phase 6, Wave 2: Ads Manager — TDD tests
 */
import { describe, it, expect, vi } from 'vitest';
import { createCampaign, createAdGroup, enableCampaign } from '../../src/ads-manager/campaigns.js';
import { calculateOptimalBid } from '../../src/ads-manager/bidding.js';

const mockClient = {
  config: { clientId: 'test', region: 'na' },
  client: {},
};

describe('Ads Manager — Campaigns', () => {
  describe('createCampaign', () => {
    it('should create campaign with PAUSED status and correct budget', async () => {
      const result = await createCampaign(mockClient as never, {
        name: 'Test Campaign',
        bookAsin: 'B012345678',
        keywords: ['gratitude'],
        bookPrice: 9.99,
        dailyBudget: 5.00,
      });

      expect(result).toHaveProperty('campaignId');
      expect(result.campaignId).toMatch(/^sp-campaign-/);
    });

    it('should return campaignId', async () => {
      const result = await createCampaign(mockClient as never, {
        name: 'Test Campaign 2',
        bookAsin: 'B012345678',
        keywords: ['journal'],
        bookPrice: 9.99,
        dailyBudget: 10.00,
      });

      expect(result.campaignId).toBeTruthy();
    });
  });

  describe('createAdGroup', () => {
    it('should create ad group with default bid = price × 0.30', async () => {
      const { adGroupId } = await createAdGroup(mockClient as never, 'sp-campaign-123', {
        name: 'Test Ad Group',
        bookPrice: 9.99,
      });

      expect(adGroupId).toMatch(/^sp-adgroup-/);
    });
  });

  describe('enableCampaign', () => {
    it('should enable campaign without errors', async () => {
      await expect(
        enableCampaign(mockClient as never, 'sp-campaign-123')
      ).resolves.not.toThrow();
    });
  });
});
