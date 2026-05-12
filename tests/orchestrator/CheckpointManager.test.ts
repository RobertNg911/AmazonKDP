/**
 * CheckpointManager — Disk persistence for pipeline state
 * Phase 1 (Foundation), Plan 2: CLI + WorkflowEngine
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CheckpointManager } from '../../src/orchestrator/CheckpointManager.js';
import type { WorkflowState } from '../../src/orchestrator/PipelineTypes.js';

// Mock SessionStore
vi.mock('../../src/shared/state/SessionStore.js', () => ({
  SessionStore: {
    save: vi.fn(),
    load: vi.fn(),
    list: vi.fn(),
  },
}));

import { SessionStore } from '../../src/shared/state/SessionStore.js';

// ============================================================================
// Fixtures
// ============================================================================

const mockState: WorkflowState = {
  id: 'pipeline-test-123',
  status: 'RUNNING',
  currentPhase: 1,
  errors: [],
  startedAt: '2026-05-12T10:00:00.000Z',
  checkpointPath: 'sessions/pipeline-test-123/',
};

const mockCheckpointInfo = {
  path: 'sessions/pipeline-test-123/2026-05-12T10-00-00-000Z.json',
  timestamp: '2026-05-12T10:00:00.000Z',
  phase: 1,
};

// ============================================================================
// Tests
// ============================================================================

describe('CheckpointManager', () => {
  let checkpointManager: CheckpointManager;

  beforeEach(() => {
    vi.clearAllMocks();
    checkpointManager = new CheckpointManager();
  });

  // ========================================================================
  // Test 1: save writes state to disk
  // ========================================================================

  describe('save()', () => {
    it('should persist state to disk and return checkpoint path', async () => {
      vi.mocked(SessionStore.save).mockResolvedValue('sessions/pipeline-test-123/checkpoint.json');

      const result = await checkpointManager.save(mockState);

      expect(result).toBe('sessions/pipeline-test-123/checkpoint.json');
      expect(SessionStore.save).toHaveBeenCalledOnce();
      expect(SessionStore.save).toHaveBeenCalledWith(
        'pipeline-test-123',
        expect.objectContaining({
          pipeline: expect.objectContaining({
            status: 'RUNNING',
            currentPhase: 1,
          }),
        })
      );
    });

    it('should include pipeline metadata in saved data', async () => {
      let savedData: unknown;
      vi.mocked(SessionStore.save).mockImplementation(async (_id: string, data: unknown) => {
        savedData = data;
        return '/path/to/checkpoint.json';
      });

      await checkpointManager.save(mockState);

      const saved = savedData as Record<string, unknown>;
      const pipeline = saved?.pipeline as Record<string, unknown>;
      expect(pipeline).toBeDefined();
      expect(pipeline.status).toBe('RUNNING');
      expect(pipeline.currentPhase).toBe(1);
      expect(pipeline.startedAt).toBe('2026-05-12T10:00:00.000Z');
    });
  });

  // ========================================================================
  // Test 2: load returns null for non-existent pipeline
  // ========================================================================

  describe('load()', () => {
    it('should return null when no checkpoint exists', async () => {
      vi.mocked(SessionStore.load).mockResolvedValue(null);

      const result = await checkpointManager.load('nonexistent-pipeline');

      expect(result).toBeNull();
      expect(SessionStore.load).toHaveBeenCalledWith('nonexistent-pipeline');
    });

    // ========================================================================
    // Test 3: load restores previously saved state
    // ========================================================================

    it('should restore pipeline state from checkpoint', async () => {
      vi.mocked(SessionStore.load).mockResolvedValue({
        pipeline: {
          status: 'RUNNING',
          currentPhase: 2,
          errors: [],
          startedAt: '2026-05-12T10:00:00.000Z',
          checkpointPath: 'sessions/pipeline-restore-123/',
        },
        niche: { topic: 'gratitude journal' },
      });

      const result = await checkpointManager.load('pipeline-restore-123');

      expect(result).not.toBeNull();
      expect(result!.id).toBe('pipeline-restore-123');
      expect(result!.status).toBe('RUNNING');
      expect(result!.currentPhase).toBe(2);
      expect(result!.errors).toEqual([]);
    });

    it('should restore context data alongside state', async () => {
      vi.mocked(SessionStore.load).mockResolvedValue({
        pipeline: {
          status: 'RUNNING',
          currentPhase: 1,
          errors: [],
          startedAt: '2026-05-12T10:00:00.000Z',
          checkpointPath: 'sessions/pipeline-full-123/',
        },
        niche: { topic: 'planner', keywords: ['daily planner'] },
        manuscript: { title: 'My Planner Book' },
      });

      const result = await checkpointManager.load('pipeline-full-123');

      expect(result).not.toBeNull();
      expect(result!.contextData).toBeDefined();
      expect(result!.contextData?.niche).toBeDefined();
      expect(result!.contextData?.manuscript).toBeDefined();
    });
  });

  // ========================================================================
  // Test 4: list returns checkpoint files
  // ========================================================================

  describe('list()', () => {
    it('should list all checkpoints for a pipeline', () => {
      vi.mocked(SessionStore.list).mockReturnValue([
        '2026-05-12T10-00-00-000Z.json',
        '2026-05-12T10-05-00-000Z.json',
      ]);

      const result = checkpointManager.list('pipeline-test-123');

      expect(result).toHaveLength(2);
      expect(SessionStore.list).toHaveBeenCalledWith('pipeline-test-123');
    });

    it('should return empty array when no checkpoints exist', () => {
      vi.mocked(SessionStore.list).mockReturnValue([]);

      const result = checkpointManager.list('empty-pipeline');

      expect(result).toEqual([]);
    });
  });
});
