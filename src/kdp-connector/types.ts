/**
 * KDP Connector — TypeScript types
 * Phase 6, Wave 1: KDP Connector (Playwright CDP)
 */

export interface BookData {
  title: string;
  subtitle: string;
  description: string;
  manuscriptPath: string;
  coverPath: string;
  price: number;
  categories: string[];
  keywords: string[];
  aiDisclosure: boolean; // Amazon 2025+ policy: must be true
}

export interface KDPConfig {
  email: string;
  password: string;
  region: 'en_US' | 'en_GB' | 'de';
  headless: boolean;
}

export interface UploadResult {
  success: boolean;
  bookUrl?: string;
  asin?: string;
  error?: string;
  uploadAttempts: number;
}

export interface KDPUploadOptions {
  config: KDPConfig;
  uploadTimeoutMs?: number;
  processingTimeoutMs?: number;
}

export type UploadStatus = 'queued' | 'uploading' | 'processing' | 'complete' | 'failed';

export interface UploadSchedule {
  queue: BookData[];
  lastUpload: Date | null;
  todayCount: number;
  scheduledUploads: ScheduledUpload[];
}

export interface ScheduledUpload {
  book: BookData;
  scheduledAt: Date;
  status: UploadStatus;
}

export interface BrowserContext {
  browser: unknown;
  context: unknown;
  page: unknown;
}
