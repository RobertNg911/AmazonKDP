// Agent type definitions

import type { ZodType } from 'zod';

// ============================================================================
// Agent Config & Result
// ============================================================================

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

// ============================================================================
// Agent Base Interface
// ============================================================================

export interface BaseAgentInterface<TInput, TOutput> {
  config: AgentConfig;
  systemPrompt: string;
  outputSchema: ZodType<TOutput>;
  init(context: unknown): Promise<void>;
  validate(input: TInput): Promise<TInput>;
  execute(input: TInput): Promise<TOutput>;
  cleanup(): Promise<void>;
}

// ============================================================================
// Phase Definition
// ============================================================================

export interface PhaseDefinition {
  id: number;
  name: string;
  agents: string[];
  parallel: boolean;
  checkpoint: 'required' | 'optional' | 'none';
}

// Standard phases
export const PIPELINE_PHASES: PhaseDefinition[] = [
  { id: 0, name: 'Niche Research', agents: ['niche-hunter'], parallel: false, checkpoint: 'required' },
  { id: 1, name: 'Creation', agents: ['manuscript-generator', 'cover-designer', 'listing-copywriter'], parallel: true, checkpoint: 'required' },
  { id: 2, name: 'Quality Review', agents: ['quality-reviewer'], parallel: false, checkpoint: 'required' },
  { id: 3, name: 'Publishing', agents: ['kdp-connector'], parallel: false, checkpoint: 'optional' },
  { id: 4, name: 'Ads', agents: ['ads-manager'], parallel: false, checkpoint: 'optional' },
];