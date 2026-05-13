/**
 * Ads Manager Agent
 * Phase 6, Wave 2: Extends BaseAgent, orchestrates ad campaign setup
 */
import { BaseAgent } from './base-agent.js';
import { launchCampaign, createAdsClient } from '../ads-manager/index.js';
import type { SPAPIConfig } from '../ads-manager/types.js';
import { ProductContext } from '../shared/product-context.js';
import pino from 'pino';
import { config as loadEnv } from 'dotenv';

loadEnv();

const logger = pino.default({ name: 'agent:ads-manager' });

export class AdsManagerAgent extends BaseAgent {
  private config!: SPAPIConfig;

  constructor() {
    super({ name: 'AdsManagerAgent' });
  }

  protected override async onInit(): Promise<void> {
    this.config = {
      clientId: process.env.SP_API_CLIENT_ID ?? '',
      clientSecret: process.env.SP_API_CLIENT_SECRET ?? '',
      refreshToken: process.env.SP_API_REFRESH_TOKEN ?? '',
      awsAccessKey: process.env.AWS_ACCESS_KEY_ID ?? '',
      awsSecretKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
      roleArn: process.env.SP_API_ROLE_ARN ?? '',
      region: (process.env.SP_API_REGION as 'na' | 'eu' | 'fe') ?? 'na',
    };

    if (!this.config.clientId || !this.config.refreshToken) {
      throw new Error('SP-API credentials required (SP_API_CLIENT_ID, SP_API_REFRESH_TOKEN, etc.)');
    }

    logger.info({ region: this.config.region }, 'Ads Manager initialized');
  }

  protected override async onRun(input?: unknown): Promise<void> {
    const context = input as ProductContext | undefined;
    if (!context?.bookData) {
      throw new Error('ProductContext with bookData required');
    }

    // Extract ASIN from upload result
    const asin = context.uploadResult?.asin;
    if (!asin) {
      throw new Error('ASIN required — run KDP Connector first');
    }

    const result = await launchCampaign(context.bookData, asin, this.config);
    context.campaignResult = result;

    this.logger.info({ campaignId: result.campaignId }, 'Ad campaign launched');
  }

  protected override async onCleanup(): Promise<void> {
    logger.info('Ads Manager cleanup complete');
  }
}
