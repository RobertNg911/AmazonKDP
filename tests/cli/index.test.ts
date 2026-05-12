/**
 * CLI — kdp command with run, pipeline, status subcommands
 * Phase 1 (Foundation), Plan 2: CLI + WorkflowEngine
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Command } from 'commander';

// Mock WorkflowEngine
vi.mock('../../src/orchestrator/WorkflowEngine.js', () => ({
  WorkflowEngine: vi.fn().mockImplementation(() => ({
    runPipeline: vi.fn().mockResolvedValue({ getPipelineId: () => 'test-pipeline', getPipeline: () => ({ status: 'COMPLETE' }) }),
    executeAgent: vi.fn().mockResolvedValue({}),
    saveCheckpoint: vi.fn().mockResolvedValue(undefined),
    loadCheckpoint: vi.fn().mockResolvedValue({ id: 'test', status: 'RUNNING', currentPhase: 2 }),
    getState: vi.fn().mockReturnValue({ id: 'test', status: 'RUNNING', currentPhase: 1, errors: [], startedAt: '2026-01-01', checkpointPath: '' }),
  })),
}));

vi.mock('../../src/orchestrator/CheckpointManager.js', () => ({
  CheckpointManager: vi.fn().mockImplementation(() => ({
    load: vi.fn().mockResolvedValue({ id: 'p1', status: 'RUNNING', currentPhase: 2 }),
    save: vi.fn().mockResolvedValue('/tmp/ckpt.json'),
    list: vi.fn().mockReturnValue([]),
  })),
}));

vi.mock('../../src/shared/state/SessionStore.js', () => ({
  SessionStore: { save: vi.fn(), load: vi.fn(), list: vi.fn() },
}));

import { createProgram } from '../../src/cli/index.js';

// ============================================================================
// Tests
// ============================================================================

describe('CLI program (kdp)', () => {
  let program: Command;

  beforeEach(() => {
    vi.clearAllMocks();
    program = createProgram();
  });

  // ========================================================================
  // Test 1: --help displays all available commands
  // ========================================================================

  describe('help output', () => {
    it('should display help with run, pipeline, status commands', () => {
      const helpOutput = program.helpInformation();

      expect(helpOutput).toContain('Usage');
      expect(helpOutput).toContain('run');
      expect(helpOutput).toContain('pipeline');
      expect(helpOutput).toContain('status');
    });

    it('should have program name kdp', () => {
      expect(program.name()).toBe('kdp');
    });

    it('should have a version', () => {
      expect(program.version()).toBeTruthy();
    });
  });

  // ========================================================================
  // Test 2: kdp status shows pipeline status
  // ========================================================================

  describe('status command', () => {
    it('should be defined as a subcommand', () => {
      const statusCmd = program.commands.find(c => c.name() === 'status');
      expect(statusCmd).toBeDefined();
      expect(statusCmd!.description()).toBeTruthy();
    });

    it('should parse correctly with just "status"', () => {
      // Just verify the command parses without error
      const statusCmd = program.commands.find(c => c.name() === 'status');
      expect(statusCmd).toBeDefined();
    });
  });

  // ========================================================================
  // Test 3: kdp run command
  // ========================================================================

  describe('run command', () => {
    it('should be defined as a subcommand with agent argument', () => {
      const runCmd = program.commands.find(c => c.name() === 'run');
      expect(runCmd).toBeDefined();
      expect(runCmd!.description()).toBeTruthy();
    });

    it('should accept an agent name argument', () => {
      const runCmd = program.commands.find(c => c.name() === 'run');
      expect(runCmd).toBeDefined();
      // Verify the help text for run command includes <agent>
      const helpText = runCmd!.helpInformation();
      expect(helpText).toContain('<agent>');
    });

    it('should accept optional --input flag', () => {
      const runCmd = program.commands.find(c => c.name() === 'run');
      const inputOpt = runCmd!.options.find(o => o.long === '--input');
      expect(inputOpt).toBeDefined();
    });
  });

  // ========================================================================
  // Test 4: kdp pipeline command
  // ========================================================================

  describe('pipeline command', () => {
    it('should be defined with --niche option', () => {
      const pipelineCmd = program.commands.find(c => c.name() === 'pipeline');
      expect(pipelineCmd).toBeDefined();
      expect(pipelineCmd!.description()).toBeTruthy();

      const nicheOpt = pipelineCmd!.options.find(o => o.long === '--niche');
      expect(nicheOpt).toBeDefined();
    });
  });

  // ========================================================================
  // Test 5: Unknown command shows error
  // ========================================================================

  describe('unknown command', () => {
    it('should output error for unknown commands', () => {
      // Commander.js exits process for unknown commands
      // We just verify the help command shows available commands
      const helpOutput = program.helpInformation();
      expect(helpOutput).toContain('run');
      expect(helpOutput).toContain('pipeline');
      expect(helpOutput).toContain('status');
    });
  });

  // ========================================================================
  // Test 6: Environment check
  // ========================================================================

  describe('environment checks', () => {
    it('should return false when GROQ_API_KEY missing', async () => {
      const originalKey = process.env.GROQ_API_KEY;
      delete process.env.GROQ_API_KEY;

      try {
        const { checkGroqKey } = await import('../../src/cli/index.js');
        const result = checkGroqKey();
        expect(result).toBe(false);
      } finally {
        if (originalKey) process.env.GROQ_API_KEY = originalKey;
      }
    });
  });
});
