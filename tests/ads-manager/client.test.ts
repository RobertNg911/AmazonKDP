/**
 * Ads Manager client tests
 * Phase 6, Wave 2: Ads Manager — TDD tests
 */
import { describe, it, expect, vi } from 'vitest';

describe('Ads Manager — Client', () => {
  describe('createAdsClient', () => {
    it('should accept SPAPIConfig and return client with auth', async () => {
      const { createAdsClient } = await import('../../src/ads-manager/client.js');
      const config = {
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
        refreshToken: 'test-refresh-token',
        awsAccessKey: 'test-aws-key',
        awsSecretKey: 'test-aws-secret',
        roleArn: 'arn:aws:iam::123456789:role/SPAPI',
        region: 'na' as const,
      };

      const client = createAdsClient(config);
      expect(client).toHaveProperty('config');
      expect(client.config.clientId).toBe('test-client-id');
      expect(client.config.region).toBe('na');
    });
  });
});
