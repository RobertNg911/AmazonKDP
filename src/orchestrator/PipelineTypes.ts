import { z } from 'zod';

// ============================================================================
// Pipeline Phase & Status Enums
// ============================================================================

export enum PipelinePhase {
  PENDING = 'PENDING',
  NICHE_RESEARCH = 'NICHE_RESEARCH',
  CREATION = 'CREATION',
  QUALITY_REVIEW = 'QUALITY_REVIEW',
  ADS_SETUP = 'ADS_SETUP',
  PUBLISHING = 'PUBLISHING',
  PAUSED_HUMAN_REVIEW = 'PAUSED_HUMAN_REVIEW',
  COMPLETE = 'COMPLETE',
  FAILED = 'FAILED',
}

export type PipelineStatus = 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

// ============================================================================
// Agent Types
// ============================================================================

export const AGENT_TYPES = [
  'niche-hunter',
  'manuscript-gen',
  'cover-designer',
  'listing-copywriter',
  'quality-reviewer',
  'kdp-connector',
  'ads-manager',
] as const;

export type AgentType = (typeof AGENT_TYPES)[number];

export const DEFAULT_CONCURRENCY: Record<AgentType, number> = {
  'niche-hunter': 5,
  'manuscript-gen': 2,
  'cover-designer': 3,
  'listing-copywriter': 5,
  'quality-reviewer': 3,
  'kdp-connector': 1,
  'ads-manager': 2,
};

// ============================================================================
// Pipeline State Interfaces
// ============================================================================

export interface PipelineError {
  jobId: string;
  agent: string;
  message: string;
  timestamp: string;
}

export interface Checkpoint {
  phase: PipelinePhase;
  completedAt: string;
  bookId: string;
}

export interface PipelineState {
  jobId: string;
  bookId: string;
  phase: PipelinePhase;
  status: PipelineStatus;
  startedAt: string;
  completedAt?: string;
  contextSnapshot: Record<string, unknown>;
  errors: PipelineError[];
  checkpoints: Checkpoint[];
}

// ============================================================================
// Job Data Interfaces per Agent
// ============================================================================

export interface NicheHunterJobData {
  jobId: string;
  bookId: string;
  niche: string;
  nicheFilter?: string;
}

export interface ManuscriptGenJobData {
  jobId: string;
  bookId: string;
  niche: string;
  nicheResearchOutput: NicheResearchOutput;
}

export interface NicheResearchOutput {
  niche: string;
  subNiches: string[];
  keywords: string[];
  competitionScore: number;
}

export interface CoverDesignerJobData {
  jobId: string;
  bookId: string;
  bookTitle: string;
  interiorSpec: InteriorSpec;
}

export interface InteriorSpec {
  pageCount: number;
  format: string;
}

export interface ListingCopywriterJobData {
  jobId: string;
  bookId: string;
  title: string;
  keywords: string[];
}

export interface QualityReviewerJobData {
  jobId: string;
  bookId: string;
  manuscriptPath?: string;
  coverPath?: string;
  listingData?: ListingData;
}

export interface ListingData {
  title: string;
  description: string;
  keywords: string[];
  categories: string[];
}

export interface KdpConnectorJobData {
  jobId: string;
  bookId: string;
  manuscriptPath: string;
  coverPath: string;
  listingData: ListingData;
  kdpAccountId?: string;
}

export interface AdsManagerJobData {
  jobId: string;
  bookId: string;
  asin: string;
  initialBudget?: number;
}

// ============================================================================
// Zod Schemas
// ============================================================================

export const PipelinePhaseSchema = z.nativeEnum(PipelinePhase);
export const AgentTypeSchema = z.enum(AGENT_TYPES);
export const PipelineStatusSchema = z.enum(['RUNNING', 'PAUSED', 'FAILED', 'COMPLETE']);

export const CheckpointSchema = z.object({
  phase: PipelinePhaseSchema,
  completedAt: z.string(),
  bookId: z.string(),
});

export const PipelineErrorSchema = z.object({
  jobId: z.string(),
  agent: z.string(),
  message: z.string(),
  timestamp: z.string(),
});

export const PipelineStateSchema = z.object({
  jobId: z.string(),
  bookId: z.string(),
  phase: PipelinePhaseSchema,
  status: PipelineStatusSchema,
  startedAt: z.string(),
  completedAt: z.string().optional(),
  contextSnapshot: z.record(z.unknown()),
  errors: z.array(PipelineErrorSchema),
  checkpoints: z.array(CheckpointSchema),
});

// ============================================================================
// WorkflowEngine Types
// ============================================================================

/**
 * WorkflowEngine-specific status (extends base PipelineStatus with PENDING)
 */
export type WorkflowStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

/**
 * Error record for WorkflowEngine pipeline execution
 */
export interface WorkflowError {
  phase: number;
  agent?: string;
  message: string;
  timestamp: string;
  recoverable: boolean;
}

/**
 * Checkpoint info for listing saved checkpoint files
 */
export interface CheckpointInfo {
  path: string;
  timestamp: string;
  phase: number;
}

/**
 * WorkflowEngine pipeline state
 */
export interface WorkflowState {
  id: string;
  status: WorkflowStatus;
  currentPhase: number;
  errors: WorkflowError[];
  startedAt: string;
  completedAt?: string;
  checkpointPath: string;
  contextData?: Record<string, unknown>;
}

/**
 * Phase execution callback hooks
 */
export interface PhaseCallbacks {
  onPhaseStart?: (phase: number, name: string) => void;
  onPhaseComplete?: (phase: number, name: string) => void;
  onAgentStart?: (agent: string) => void;
  onAgentComplete?: (agent: string, result: unknown) => void;
  onStatusChange?: (status: WorkflowStatus) => void;
}

// ============================================================================
// Health Monitor Types
// ============================================================================

export interface AgentHealthMetrics {
  successCount: number;
  failureCount: number;
  lastSuccess?: string;
  lastFailure?: string;
  avgLatencyMs: number;
}

export type AgentHealthReport = Record<AgentType, AgentHealthMetrics>;

// ============================================================================
// Queue Map Types
// ============================================================================

export type AgentQueueMap = Record<AgentType, unknown>;

// ============================================================================
// Type Exports
// ============================================================================

export type { NicheHunterJobData, ManuscriptGenJobData, CoverDesignerJobData, ListingCopywriterJobData, QualityReviewerJobData, KdpConnectorJobData, AdsManagerJobData };