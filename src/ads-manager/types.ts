/**
 * Ads Manager — TypeScript types
 * Phase 6, Wave 2: Ads Manager (SP-API)
 */

export interface SPAPIConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  awsAccessKey: string;
  awsSecretKey: string;
  roleArn: string;
  region: 'na' | 'eu' | 'fe';
}

export interface CampaignParams {
  name: string;
  bookAsin: string;
  keywords: string[];
  bookPrice: number;
  dailyBudget: number;
}

export interface AdGroup {
  adGroupId: string;
  campaignId: string;
  name: string;
  defaultBid: number;
}

export interface BidRecommendation {
  suggestedBid: number;
  suggestedKeyword: string;
  competitionLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface CampaignCreateResult {
  campaignId: string;
  adGroupId: string;
  keywords: string[];
  bids: Record<string, number>;
}

export enum KeywordMatchType {
  EXACT = 'EXACT',
  PHRASE = 'PHRASE',
  BROAD = 'BROAD',
}

export enum TargetingType {
  MANUAL = 'MANUAL',
  AUTO = 'AUTO',
}
