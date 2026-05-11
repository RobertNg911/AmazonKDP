/**
 * KDP Connector Agent
 * Phase 6, Wave 1: Extends BaseAgent, orchestrates upload flow
 */
import { BaseAgent } from '../agents/base-agent.js';
import { uploadToKDP, scheduleUpload, getUploadStatus } from '../kdp-connector/index.js';
import type { BookData, KDPConfig, UploadResult } from '../kdp-connector/types.js';
import { ProductContext } from '../shared/product-context.js';
import pino from 'pino';
import { config as loadEnv } from 'dotenv';

loadEnv();

const logger = pino.default({ name: 'agent:kdp-connector' });

export class KDPConnectorAgent extends BaseAgent {
  private config!: KDPConfig;
  private productContext!: ProductContext;

  constructor() {
    super({ name: 'KDPConnectorAgent' });
  }

  protected override async onInit(): Promise<void> {
    const email = process.env.KDP_EMAIL;
    const password = process.env.KDP_PASSWORD;

    if (!email || !password) {
      throw new Error('KDP_EMAIL and KDP_PASSWORD must be set in environment');
    }

    this.config = {
      email,
      password,
      region: (process.env.KDP_REGION as 'en_US' | 'en_GB' | 'de') ?? 'en_US',
      headless: process.env.KDP_HEADLESS !== 'true',
    };

    logger.info({ region: this.config.region }, 'KDP connector initialized');
  }

  protected override async onRun(input?: unknown): Promise<void> {
    const context = input as ProductContext | undefined;
    if (!context?.bookData) {
      throw new Error('ProductContext with bookData required');
    }

    this.productContext = context;
    const { bookData } = context;

    // Check scheduler status
    const status = await getUploadStatus();
    logger.info(status, 'Upload scheduler status');

    // Schedule and upload
    const schedule = await scheduleUpload(bookData);
    if (schedule.status === 'queued') {
      logger.info('Book queued for tomorrow');
      return;
    }

    if (schedule.status === 'pending' && schedule.waitMinutes) {
      logger.info({ waitMinutes: schedule.waitMinutes }, 'Upload pending — waiting');
    }

    // Upload to KDP
    const result = await uploadToKDP(bookData, this.config);
    (context as ProductContext & { uploadResult?: UploadResult }).uploadResult = result;

    if (!result.success) {
      throw new Error(`KDP upload failed: ${result.error}`);
    }
  }

  protected override onGetResult(): UploadResult | undefined {
    return this.productContext?.uploadResult;
  }

  protected override async onCleanup(): Promise<void> {
    logger.info('KDP connector cleanup complete');
  }
}
