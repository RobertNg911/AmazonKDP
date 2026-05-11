// Shared type definitions for all agents and pipeline components

export interface AgentConfig {
  name: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface AgentResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  duration: number;
}

export type PipelineStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

export interface PipelineMetadata {
  status: PipelineStatus;
  currentPhase: number;
  errors: PipelineError[];
  startedAt: string;
  completedAt?: string;
  checkpointPath: string;
}

export interface PipelineError {
  phase: number;
  agent?: string;
  message: string;
  timestamp: string;
  recoverable: boolean;
}