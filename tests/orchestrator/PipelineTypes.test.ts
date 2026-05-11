import { describe, it, expect } from 'vitest';
import {
  PipelinePhase,
  PipelineState,
  PipelineStateSchema,
  PipelinePhaseSchema,
  PipelineErrorSchema,
  CheckpointSchema,
  AGENT_TYPES,
  DEFAULT_CONCURRENCY,
  AgentTypeSchema,
} from '../../src/orchestrator/PipelineTypes.js';

describe('PipelineTypes', () => {
  describe('PipelinePhase enum', () => {
    it('should have all 8 required phase values', () => {
      expect(PipelinePhase.PENDING).toBe('PENDING');
      expect(PipelinePhase.NICHE_RESEARCH).toBe('NICHE_RESEARCH');
      expect(PipelinePhase.CREATION).toBe('CREATION');
      expect(PipelinePhase.QUALITY_REVIEW).toBe('QUALITY_REVIEW');
      expect(PipelinePhase.ADS_SETUP).toBe('ADS_SETUP');
      expect(PipelinePhase.PUBLISHING).toBe('PUBLISHING');
      expect(PipelinePhase.PAUSED_HUMAN_REVIEW).toBe('PAUSED_HUMAN_REVIEW');
      expect(PipelinePhase.COMPLETE).toBe('COMPLETE');
      expect(PipelinePhase.FAILED).toBe('FAILED');
    });
  });

  describe('PipelineStateSchema', () => {
    it('should parse a valid state object', () => {
      const validState = {
        jobId: 'job-123',
        bookId: 'book-456',
        phase: PipelinePhase.PENDING,
        status: 'RUNNING',
        startedAt: '2026-05-11T10:00:00Z',
        contextSnapshot: { niche: 'journal' },
        errors: [],
        checkpoints: [],
      };
      const result = PipelineStateSchema.safeParse(validState);
      expect(result.success).toBe(true);
    });

    it('should reject state missing required fields', () => {
      const invalidState = { jobId: 'job-123' };
      const result = PipelineStateSchema.safeParse(invalidState);
      expect(result.success).toBe(false);
    });

    it('should reject state with invalid phase', () => {
      const invalidState = {
        jobId: 'job-123',
        bookId: 'book-456',
        phase: 'INVALID',
        status: 'RUNNING',
        startedAt: '2026-05-11T10:00:00Z',
        contextSnapshot: {},
        errors: [],
        checkpoints: [],
      };
      const result = PipelineStateSchema.safeParse(invalidState);
      expect(result.success).toBe(false);
    });
  });

  describe('PipelineError shape', () => {
    it('should validate pipeline error structure', () => {
      const error = {
        jobId: 'job-123',
        agent: 'manuscript-gen',
        message: 'Generation failed',
        timestamp: '2026-05-11T10:00:00Z',
      };
      const result = PipelineErrorSchema.safeParse(error);
      expect(result.success).toBe(true);
    });
  });

  describe('CheckpointSchema', () => {
    it('should validate checkpoint structure', () => {
      const checkpoint = {
        phase: PipelinePhase.NICHE_RESEARCH,
        completedAt: '2026-05-11T10:30:00Z',
        bookId: 'book-456',
      };
      const result = CheckpointSchema.safeParse(checkpoint);
      expect(result.success).toBe(true);
    });
  });

  describe('AGENT_TYPES', () => {
    it('should contain all 7 agent types', () => {
      expect(AGENT_TYPES).toHaveLength(7);
      expect(AGENT_TYPES).toContain('niche-hunter');
      expect(AGENT_TYPES).toContain('manuscript-gen');
      expect(AGENT_TYPES).toContain('cover-designer');
      expect(AGENT_TYPES).toContain('listing-copywriter');
      expect(AGENT_TYPES).toContain('quality-reviewer');
      expect(AGENT_TYPES).toContain('kdp-connector');
      expect(AGENT_TYPES).toContain('ads-manager');
    });
  });

  describe('DEFAULT_CONCURRENCY', () => {
    it('should have concurrency values for all agent types', () => {
      for (const agentType of AGENT_TYPES) {
        expect(DEFAULT_CONCURRENCY[agentType]).toBeDefined();
        expect(DEFAULT_CONCURRENCY[agentType]).toBeGreaterThan(0);
      }
    });

    it('should have expected concurrency values', () => {
      expect(DEFAULT_CONCURRENCY['niche-hunter']).toBe(5);
      expect(DEFAULT_CONCURRENCY['manuscript-gen']).toBe(2);
      expect(DEFAULT_CONCURRENCY['cover-designer']).toBe(3);
      expect(DEFAULT_CONCURRENCY['listing-copywriter']).toBe(5);
      expect(DEFAULT_CONCURRENCY['quality-reviewer']).toBe(3);
      expect(DEFAULT_CONCURRENCY['kdp-connector']).toBe(1);
      expect(DEFAULT_CONCURRENCY['ads-manager']).toBe(2);
    });
  });

  describe('AgentTypeSchema', () => {
    it('should validate valid agent types', () => {
      for (const agentType of AGENT_TYPES) {
        const result = AgentTypeSchema.safeParse(agentType);
        expect(result.success).toBe(true);
      }
    });

    it('should reject invalid agent types', () => {
      const result = AgentTypeSchema.safeParse('invalid-agent');
      expect(result.success).toBe(false);
    });
  });
});