/**
 * CheckpointManager — Disk persistence for WorkflowEngine state
 * Wraps SessionStore for pipeline checkpoint/restore operations
 */
import { SessionStore } from '../shared/state/SessionStore.js';
import { logger } from '../shared/logger.js';
import type { WorkflowState, CheckpointInfo } from './PipelineTypes.js';

export class CheckpointManager {
  /**
   * Save pipeline state to disk as a checkpoint
   * Returns the path to the saved checkpoint file
   */
  async save(state: WorkflowState): Promise<string> {
    // Convert WorkflowState to SessionStore-compatible format
    const sessionData = {
      pipeline: {
        status: state.status,
        currentPhase: state.currentPhase,
        errors: state.errors.map(e => ({
          phase: e.phase,
          agent: e.agent,
          message: e.message,
          timestamp: e.timestamp,
          recoverable: e.recoverable,
        })),
        startedAt: state.startedAt,
        completedAt: state.completedAt,
        checkpointPath: state.checkpointPath,
      },
      ...(state.contextData ?? {}),
    };

    const path = await SessionStore.save(state.id, sessionData);
    logger.info({ pipelineId: state.id, phase: state.currentPhase }, 'Checkpoint saved');
    return path;
  }

  /**
   * Load the latest checkpoint for a pipeline
   * Returns null if no checkpoint exists
   */
  async load(pipelineId: string): Promise<WorkflowState | null> {
    const sessionData = await SessionStore.load(pipelineId);
    if (!sessionData) return null;

    const pipeline = sessionData.pipeline;
    if (!pipeline) return null;

    // Reconstruct WorkflowState from session data
    const state: WorkflowState = {
      id: pipelineId,
      status: pipeline.status as WorkflowState['status'],
      currentPhase: pipeline.currentPhase,
      errors: (pipeline.errors ?? []).map(e => ({
        phase: e.phase ?? 0,
        agent: e.agent,
        message: e.message,
        timestamp: e.timestamp,
        recoverable: e.recoverable ?? true,
      })),
      startedAt: pipeline.startedAt,
      completedAt: pipeline.completedAt,
      checkpointPath: pipeline.checkpointPath,
    };

    // Extract context data (everything except pipeline metadata)
    const { pipeline: _, ...contextData } = sessionData;
    if (Object.keys(contextData).length > 0) {
      state.contextData = contextData as Record<string, unknown>;
    }

    return state;
  }

  /**
   * List all checkpoints for a pipeline
   */
  list(pipelineId: string): CheckpointInfo[] {
    const files = SessionStore.list(pipelineId);
    return files.map(filename => ({
      path: `sessions/${pipelineId}/${filename}`,
      timestamp: filename.replace('.json', '').replace(/[-]/g, ':').replace(/T/, 'T').replace(/:/g, (match, offset) => offset === 2 ? '-' : match),
      phase: 0, // Phase info is in the file content, not filename
    }));
  }
}
