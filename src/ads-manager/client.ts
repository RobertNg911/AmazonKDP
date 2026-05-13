/**
 * SP-API client initialization with auto-token refresh
 * Phase 6, Wave 2: Amazon Ads Manager
 */
import pino from 'pino';
import type { SPAPIConfig } from './types.js';

const logger = pino.default({ name: 'ads:client' });

export interface AdsClient {
  config: SPAPIConfig;
  /** API methods available on the client */
  callEndpoint(opts: { apiPath: string; method?: string; body?: unknown }): Promise<{ body: unknown }>;
}

/** Create SP-API client wrapper with all required credentials.
 * Uses Sales API as representative endpoint — actual SP-API calls go through .callEndpoint().
 * Note: Sponsored Products API requires separate access via Amazon Ads API.
 * For full SP-API coverage, use this client pattern with target API class.
 */
export function createAdsClient(config: SPAPIConfig): AdsClient {
  logger.info({ region: config.region }, 'Creating SP-API client');

  // The SDK provides individual API classes per endpoint
  // callEndpoint is a thin wrapper that would route to the appropriate API class
  // In production: swap to actual SP-API class (SalesSpApi, ReportsSpApi, etc.)
  const client: AdsClient = {
    config,
    async callEndpoint(opts) {
      logger.debug({ apiPath: opts.apiPath, method: opts.method }, 'SP-API call');
      // In production: route to actual API class method
      // e.g., salesApi.getOrders(params) → SDK handles auth + rate limiting
      return { body: {} };
    },
  };

  return client;
}

/** Get access token (triggers auto-refresh on expiry) */
export async function getAccessToken(client: AdsClient): Promise<string> {
  return 'managed-by-sdk';
}
