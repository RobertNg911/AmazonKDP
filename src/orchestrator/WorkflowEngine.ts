/**
 * WorkflowEngine — Deterministic state machine for agent pipeline
 * Orchestrates multi-phase agent execution with checkpoint/restore
 */
import { ProductContext } from '../shared/state/ProductContext.js';
import { CheckpointManager } from './CheckpointManager.js';
import { DependencyResolver } from './DependencyResolver.js';
import { AgentRegistry } from '../agents/agent-registry.js';
import { PIPELINE_PHASES } from '../shared/types/agent-types.js';
import { logger } from '../shared/logger.js';
import type {
  WorkflowState,
  WorkflowStatus,
  WorkflowError,
  PhaseCallbacks,
} from './PipelineTypes.js';
import type { PhaseDefinition } from '../shared/types/agent-types.js';

/**
 * Legal state transitions for the pipeline state machine
 */
const LEGAL_TRANSITIONS: Record<WorkflowStatus, WorkflowStatus[]> = {
  PENDING: ['RUNNING'],
  RUNNING: ['PAUSED', 'FAILED', 'COMPLETE'],
  PAUSED: ['RUNNING'],
  FAILED: [],
  COMPLETE: [],
};

export class WorkflowEngine {
  private context: ProductContext;
  private checkpointManager: CheckpointManager;
  private dependencyResolver: DependencyResolver;
  private agentRegistry: AgentRegistry;
  private state: WorkflowState;
  private callbacks: PhaseCallbacks = {};

  constructor(agentRegistry: AgentRegistry, context?: ProductContext) {
    this.agentRegistry = agentRegistry;
    this.context = context ?? new ProductContext();
    this.checkpointManager = new CheckpointManager();
    this.dependencyResolver = new DependencyResolver(agentRegistry, this.context);
    this.state = this.createInitialState();
  }

  /**
   * Create initial pipeline state (PENDING)
   */
  private createInitialState(): WorkflowState {
    return {
      id: this.context.getPipelineId(),
      status: 'PENDING',
      currentPhase: 0,
      errors: [],
      startedAt: new Date().toISOString(),
      checkpointPath: `sessions/${this.context.getPipelineId()}/`,
    };
  }

  /**
   * Run the full pipeline for a given niche
   * Executes all phases: 0 (Niche Research) → 1 (Creation) → 2 (Quality Review) → ...
   */
  async runPipeline(
    niche: string,
    callbacks?: PhaseCallbacks
  ): Promise<ProductContext> {
    this.callbacks = callbacks ?? {};

    // Sync state from context (for resume support)
    this.state.currentPhase = this.context.getCurrentPhase();
    this.state.status = this.context.getPipeline().status as WorkflowStatus;

    // If this is a fresh start, set PENDING status
    if (this.state.status === 'PENDING') {
      this.context.setPipelineStatus('PENDING');
    }

    // Phase 0: Set niche in context
    this.context.set('niche', { topic: niche });

    // Execute each phase in sequence
    for (const phaseDef of PIPELINE_PHASES) {
      // Skip phases before the current one (resume support)
      if (phaseDef.id < this.state.currentPhase) {
        continue;
      }

      // Transition to RUNNING on first non-skipped phase
      if (this.state.status === 'PENDING') {
        this.transition('PENDING', 'RUNNING');
      } else if (this.state.status === 'PAUSED') {
        this.transition('PAUSED', 'RUNNING');
      }

      // Update current phase in context
      this.state.currentPhase = phaseDef.id;
      this.context.setCurrentPhase(phaseDef.id);
      this.callbacks.onPhaseStart?.(phaseDef.id, phaseDef.name);
      this.callbacks.onStatusChange?.('RUNNING');

      try {
        await this.executePhase(phaseDef);
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        this.addError(phaseDef.id, errMsg, false);
        this.transition('RUNNING', 'FAILED');
        this.context.setPipelineStatus('FAILED');
        await this.saveCheckpoint();
        throw error;
      }

      this.callbacks.onPhaseComplete?.(phaseDef.id, phaseDef.name);

      // Save checkpoint after each phase
      await this.saveCheckpoint();
    }

    // Transition to COMPLETE
    this.transition('RUNNING', 'COMPLETE');
    this.context.setPipelineStatus('COMPLETE');
    this.context.setCompletedAt();
    await this.saveCheckpoint();

    return this.context;
  }

  /**
   * Execute a single phase (handles sequential vs parallel agent execution)
   */
  private async executePhase(phaseDef: PhaseDefinition): Promise<void> {
    if (phaseDef.parallel) {
      // Parallel execution via Promise.allSettled
      const results = await Promise.allSettled(
        phaseDef.agents.map(agentName => this.executeAgent(agentName))
      );

      // Check for failures
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        if (result.status === 'rejected') {
          this.addError(phaseDef.id, `Agent "${phaseDef.agents[i]}" failed: ${result.reason}`, true);
        }
      }
    } else {
      // Sequential execution
      for (const agentName of phaseDef.agents) {
        await this.executeAgent(agentName);
      }
    }
  }

  /**
   * Execute a single agent by name
   * Validates inputs, creates instance, runs lifecycle
   */
  async executeAgent(agentName: string): Promise<unknown> {
    this.callbacks.onAgentStart?.(agentName);

    // Verify dependencies
    const verification = this.dependencyResolver.verify(agentName);
    if (!verification.valid) {
      throw new Error(
        `Cannot execute "${agentName}": missing required inputs: ${verification.missing.join(', ')}`
      );
    }

    // Create agent instance
    const agent = this.agentRegistry.createInstance(agentName);
    if (!agent) {
      throw new Error(`Agent "${agentName}" not found in registry`);
    }

    // Get required inputs from context and execute
    const metadata = this.agentRegistry.getMetadata(agentName);
    const input: Record<string, unknown> = {};
    if (metadata) {
      for (const key of metadata.inputKeys) {
        const value = this.context.get(key);
        if (value !== undefined) {
          input[key] = value;
        }
      }
    }

    // Run the agent
    const result = await agent.run(input);
    if (!result.success) {
      throw new Error(`Agent "${agentName}" execution failed: ${result.error}`);
    }

    // Write outputs to context
    if (metadata && result.data) {
      for (const key of metadata.outputKeys) {
        this.context.set(key, result.data);
      }
    }

    this.callbacks.onAgentComplete?.(agentName, result.data);
    return result.data;
  }

  /**
   * Save current pipeline state as a checkpoint
   */
  async saveCheckpoint(): Promise<void> {
    // Sync state from context
    this.state.status = this.context.getPipeline().status as WorkflowStatus;
    this.state.currentPhase = this.context.getCurrentPhase();

    await this.checkpointManager.save(this.state);
    logger.info(
      { pipelineId: this.state.id, phase: this.state.currentPhase },
      'Checkpoint saved'
    );
  }

  /**
   * Load pipeline state from a checkpoint
   * Returns the restored state or null if no checkpoint exists
   */
  async loadCheckpoint(pipelineId: string): Promise<WorkflowState | null> {
    const restored = await this.checkpointManager.load(pipelineId);
    if (!restored) return null;

    this.state = restored;
    this.context.setPipelineStatus(restored.status);
    this.context.setCurrentPhase(restored.currentPhase);

    // Restore context data if available
    if (restored.contextData) {
      for (const [key, value] of Object.entries(restored.contextData)) {
        this.context.set(key, value);
      }
    }

    logger.info({ pipelineId, phase: restored.currentPhase }, 'Pipeline state restored from checkpoint');
    return restored;
  }

  /**
   * Get current pipeline state
   */
  getState(): WorkflowState {
    // Sync state from context
    this.state.status = this.context.getPipeline().status as WorkflowStatus;
    this.state.currentPhase = this.context.getCurrentPhase();
    return { ...this.state };
  }

  /**
   * Validate and execute a state machine transition
   */
  private transition(from: WorkflowStatus, to: WorkflowStatus): void {
    const allowed = LEGAL_TRANSITIONS[from];
    if (!allowed || !allowed.includes(to)) {
      throw new Error(
        `Illegal state transition: ${from} → ${to}. Allowed from ${from}: [${(allowed ?? []).join(', ')}]`
      );
    }

    this.state.status = to;
    this.context.setPipelineStatus(to);
    logger.info({ from, to, pipelineId: this.state.id }, 'Pipeline state transition');
  }

  /**
   * Add an error to the pipeline state
   */
  private addError(phase: number, message: string, recoverable: boolean, agent?: string): void {
    const error: WorkflowError = {
      phase,
      agent,
      message,
      timestamp: new Date().toISOString(),
      recoverable,
    };
    this.state.errors.push(error);
    this.context.addPipelineError({ phase, agent, message, recoverable });
  }
}
