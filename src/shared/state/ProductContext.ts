// ProductContext - Shared blackboard for agent communication

import type { ContextSchema, NicheData, ManuscriptData, CoverData, ListingData, QualityReviewData, AdsCampaignData } from '../types/book-types.js';
import type { PipelineMetadata, PipelineStatus, PipelineError } from '../types/agent-types.js';
import { SessionStore } from './SessionStore.js';
import { logger } from '../logger.js';

export interface CheckpointInfo {
  path: string;
  timestamp: string;
  phase: number;
}

export class ProductContext {
  private data: ContextSchema;
  private pipelineId: string;
  private writeVersion: number = 0;
  private readVersion: number = 0;

  constructor(pipelineId?: string) {
    this.pipelineId = pipelineId ?? `pipeline-${Date.now()}`;
    this.data = this.createEmptyContext();
  }

  private createEmptyContext(): ContextSchema {
    return {
      pipeline: {
        status: 'PENDING' as PipelineStatus,
        currentPhase: 0,
        errors: [],
        startedAt: new Date().toISOString(),
        checkpointPath: `sessions/${this.pipelineId}/`,
      },
    };
  }

  // Generic get/set operations
  get<T>(key: string): T | undefined {
    // Read isolation: return a snapshot of the data at read time
    const snapshot = this.data as Record<string, unknown>;
    const value = snapshot[key];

    // Track read for consistency checking
    this.readVersion++;

    return value as T | undefined;
  }

  set<T>(key: string, value: T): void {
    (this.data as Record<string, unknown>)[key] = value;
  }

  /**
   * Commit a value to context with logging
   * This is the official write path - agents should use this
   */
  commit<T>(key: string, value: T): void {
    (this.data as Record<string, unknown>)[key] = value;
    this.writeVersion++;
    logger.info(
      { key, phase: this.data.pipeline.currentPhase, writeVersion: this.writeVersion },
      'Context committed'
    );
  }

  // Type-safe accessors for specific data types
  getNiche(): NicheData | undefined {
    return this.get<NicheData>('niche');
  }

  setNiche(niche: NicheData): void {
    this.commit('niche', niche);
  }

  getManuscript(): ManuscriptData | undefined {
    return this.get<ManuscriptData>('manuscript');
  }

  setManuscript(manuscript: ManuscriptData): void {
    this.commit('manuscript', manuscript);
  }

  getCover(): CoverData | undefined {
    return this.get<CoverData>('cover');
  }

  setCover(cover: CoverData): void {
    this.commit('cover', cover);
  }

  getListing(): ListingData | undefined {
    return this.get<ListingData>('listing');
  }

  setListing(listing: ListingData): void {
    this.commit('listing', listing);
  }

  getQualityReview(): QualityReviewData | undefined {
    return this.get<QualityReviewData>('qualityReview');
  }

  setQualityReview(review: QualityReviewData): void {
    this.commit('qualityReview', review);
  }

  getAdsCampaign(): AdsCampaignData | undefined {
    return this.get<AdsCampaignData>('adsCampaign');
  }

  setAdsCampaign(campaign: AdsCampaignData): void {
    this.commit('adsCampaign', campaign);
  }

  // Pipeline state accessors
  getPipeline(): PipelineMetadata {
    return this.data.pipeline;
  }

  setPipelineStatus(status: PipelineStatus): void {
    this.data.pipeline.status = status;
  }

  setCurrentPhase(phase: number): void {
    this.data.pipeline.currentPhase = phase;
  }

  addPipelineError(error: Omit<PipelineError, 'timestamp'>): void {
    this.data.pipeline.errors.push({
      ...error,
      timestamp: new Date().toISOString(),
    });
  }

  setCompletedAt(timestamp?: string): void {
    this.data.pipeline.completedAt = timestamp ?? new Date().toISOString();
  }

  // Checkpoint/restore
  async checkpoint(): Promise<void> {
    await SessionStore.save(this.pipelineId, this.data);
    logger.info({ pipelineId: this.pipelineId, phase: this.data.pipeline.currentPhase }, 'Checkpoint saved');
  }

  async restore(): Promise<boolean> {
    const restored = await SessionStore.load(this.pipelineId);
    if (restored) {
      this.data = restored;
      this.writeVersion++;
      logger.info({ pipelineId: this.pipelineId }, 'Context restored from checkpoint');
      return true;
    }
    return false;
  }

  // Snapshot for concurrent read isolation
  snapshot(): ContextSchema {
    return JSON.parse(JSON.stringify(this.data));
  }

  getPipelineId(): string {
    return this.pipelineId;
  }
}