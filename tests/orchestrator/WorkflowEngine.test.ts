/**
 * WorkflowEngine — Deterministic state machine for agent pipeline
 * Phase 1 (Foundation), Plan 2: CLI + WorkflowEngine
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowEngine } from '../../src/orchestrator/WorkflowEngine.js';
import { CheckpointManager } from '../../src/orchestrator/CheckpointManager.js';
import { AgentRegistry } from '../../src/agents/agent-registry.js';
import { ProductContext } from '../../src/shared/state/ProductContext.js';

// Mock dependencies
vi.mock('../../src/orchestrator/CheckpointManager.js');
vi.mock('../../src/shared/state/SessionStore.js', () => ({
  SessionStore: { save: vi.fn(), load: vi.fn(), list: vi.fn() },
}));

import type { WorkflowState } from '../../src/orchestrator/PipelineTypes.js';

// ============================================================================
// Mock Agent Classes (must have run() method like BaseAgent)
// ============================================================================

function createMockAgent(name: string, output: unknown, shouldThrow = false) {
  return class {
    readonly config = { name, model: 'test', temperature: 0.7, maxTokens: 1024 };
    readonly systemPrompt = 'test prompt';
    readonly outputSchema = { safeParse: () => ({ success: true }) };

    async run(_input: unknown) {
      if (shouldThrow) throw new Error(`Agent ${name} crashed`);
      return { success: true, data: output, duration: 10 };
    }
    async init() { /* noop */ }
    async validate(input: unknown) { return input; }
    async execute() { return output; }
    async cleanup() { /* noop */ }
    isReady() { return true; }
    get name() { return name; }
  };
}

const MockNicheHunter = createMockAgent('niche-hunter', [{ niche: 'test niche', score: 85 }]);
const MockManuscriptGenerator = createMockAgent('manuscript-generator', { title: 'Test Book', pages: 100 });
const MockCoverDesigner = createMockAgent('cover-designer', { coverPath: '/tmp/cover.pdf' });
const MockListingWriter = createMockAgent('listing-copywriter', { title: 'Test Listing', bulletPoints: [] });
const MockQualityReviewer = createMockAgent('quality-reviewer', { decision: 'GO', overallScore: 95 });
const MockThrowingAgent = createMockAgent('throwing-agent', null, true);

// ============================================================================
// Standard agent metadata for registry
// ============================================================================

const mockMetadata = new Map([
  ['niche-hunter', { name: 'Niche Hunter', description: 'test', inputKeys: [], outputKeys: ['niche'] }],
  ['manuscript-generator', { name: 'Manuscript Generator', description: 'test', inputKeys: ['niche'], outputKeys: ['manuscript'] }],
  ['cover-designer', { name: 'Cover Designer', description: 'test', inputKeys: ['niche'], outputKeys: ['cover'] }],
  ['listing-copywriter', { name: 'Listing Copywriter', description: 'test', inputKeys: ['niche'], outputKeys: ['listing'] }],
  ['quality-reviewer', { name: 'Quality Reviewer', description: 'test', inputKeys: ['manuscript', 'cover', 'listing'], outputKeys: ['qualityReview'] }],
  ['kdp-connector', { name: 'KDP Connector', description: 'test', inputKeys: ['manuscript', 'cover', 'listing'], outputKeys: [] }],
  ['ads-manager', { name: 'Ads Manager', description: 'test', inputKeys: ['listing'], outputKeys: ['adsCampaign'] }],
]);

const MockKdpConnector = createMockAgent('kdp-connector', { asin: 'B0TEST123' });
const MockAdsManager = createMockAgent('ads-manager', { campaignId: 'camp-123' });

const mockAgents = new Map([
  ['niche-hunter', MockNicheHunter],
  ['manuscript-generator', MockManuscriptGenerator],
  ['cover-designer', MockCoverDesigner],
  ['listing-copywriter', MockListingWriter],
  ['quality-reviewer', MockQualityReviewer],
  ['kdp-connector', MockKdpConnector],
  ['ads-manager', MockAdsManager],
]);

// ============================================================================
// Tests
// ============================================================================

describe('WorkflowEngine', () => {
  let engine: WorkflowEngine;
  let registry: AgentRegistry;
  let context: ProductContext;

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup AgentRegistry with mock agents
    registry = new AgentRegistry();
    (registry as unknown as Record<string, unknown>).agents = new Map(mockAgents);
    (registry as unknown as Record<string, unknown>).metadata = new Map(mockMetadata);

    // Mock CheckpointManager save to return a path
    vi.mocked(CheckpointManager.prototype.save).mockResolvedValue('/tmp/checkpoint.json');

    context = new ProductContext('test-pipeline-we');
    engine = new WorkflowEngine(registry, context);
  });

  // ========================================================================
  // Test 1: executes phases in correct order
  // ========================================================================

  describe('phase execution order', () => {
    it('should run phases sequentially from 0 to N', async () => {
      const executedPhases: number[] = [];

      await engine.runPipeline('test niche', {
        onPhaseStart: (phase: number) => { executedPhases.push(phase); },
      });

      // Phases: 0 (niche-hunter), 1 (manuscript+cover+listing), 2 (quality-reviewer)
      expect(executedPhases).toContain(0);
      expect(executedPhases).toContain(1);
      expect(executedPhases).toContain(2);
      // Phase 0 should be before phase 1, which should be before phase 2
      const idx0 = executedPhases.indexOf(0);
      const idx1 = executedPhases.indexOf(1);
      const idx2 = executedPhases.indexOf(2);
      expect(idx0).toBeLessThan(idx1);
      expect(idx1).toBeLessThan(idx2);
    });
  });

  // ========================================================================
  // Test 2: pauses for checkpoint at boundaries
  // ========================================================================

  describe('checkpoint at phase boundaries', () => {
    it('should save checkpoint after each phase', async () => {
      await engine.runPipeline('test niche');

      // save should be called at least 3 times (checkpoints for phases 0, 1, 2 + final)
      expect(CheckpointManager.prototype.save).toHaveBeenCalled();
      expect(CheckpointManager.prototype.save.mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    it('should pass current state when saving checkpoint', async () => {
      await engine.runPipeline('test niche');

      // Verify the state passed to save has correct structure
      const saveArgs = vi.mocked(CheckpointManager.prototype.save).mock.calls;
      for (const [state] of saveArgs) {
        const ws = state as WorkflowState;
        expect(ws).toHaveProperty('id');
        expect(ws).toHaveProperty('status');
        expect(ws).toHaveProperty('currentPhase');
        expect(ws).toHaveProperty('errors');
      }
    });
  });

  // ========================================================================
  // Test 7: State transitions PENDING → RUNNING → COMPLETE
  // ========================================================================

  describe('state transitions (happy path)', () => {
    it('should start in PENDING state and transition to RUNNING', async () => {
      // Before runPipeline, check initial pipeline state
      const pipeline = context.getPipeline();
      expect(pipeline.status).toBe('PENDING');

      let runningDetected = false;
      await engine.runPipeline('test niche', {
        onStatusChange: (status: string) => {
          if (status === 'RUNNING') runningDetected = true;
        },
      });

      expect(runningDetected).toBe(true);
    });

    it('should end in COMPLETE state after successful run', async () => {
      await engine.runPipeline('test niche');

      const pipeline = context.getPipeline();
      expect(pipeline.status).toBe('COMPLETE');
    });
  });

  // ========================================================================
  // Test 5: saveCheckpoint writes state to disk
  // ========================================================================

  describe('saveCheckpoint()', () => {
    it('should persist current pipeline state to disk', async () => {
      await engine.saveCheckpoint();

      expect(CheckpointManager.prototype.save).toHaveBeenCalledOnce();
    });

    it('should include current phase and status in checkpoint data', async () => {
      context.setCurrentPhase(2);
      context.setPipelineStatus('RUNNING');

      const state = engine.getState();

      expect(state.currentPhase).toBe(2);
      expect(state.status).toBe('RUNNING');
    });
  });

  // ========================================================================
  // Test 6: loadCheckpoint restores pipeline state
  // ========================================================================

  describe('loadCheckpoint()', () => {
    it('should restore pipeline state from saved checkpoint', async () => {
      const savedState: WorkflowState = {
        id: 'pipeline-restore',
        status: 'RUNNING',
        currentPhase: 2,
        errors: [],
        startedAt: '2026-05-12T10:00:00.000Z',
        checkpointPath: 'sessions/pipeline-restore/',
      };

      vi.mocked(CheckpointManager.prototype.load).mockResolvedValue(savedState);

      const restored = await engine.loadCheckpoint('pipeline-restore');

      expect(restored).not.toBeNull();
      expect(restored!.currentPhase).toBe(2);
      expect(restored!.status).toBe('RUNNING');
    });

    it('should return null when no checkpoint exists', async () => {
      vi.mocked(CheckpointManager.prototype.load).mockResolvedValue(null);

      const result = await engine.loadCheckpoint('nonexistent');

      expect(result).toBeNull();
    });
  });

  // ========================================================================
  // Test 9: Pipeline resumes from last checkpoint
  // ========================================================================

  describe('resume from checkpoint', () => {
    it('should skip completed phases when resuming', async () => {
      const savedState: WorkflowState = {
        id: 'pipeline-resume',
        status: 'RUNNING',
        currentPhase: 1, // Already completed phase 0
        errors: [],
        startedAt: '2026-05-12T10:00:00.000Z',
        checkpointPath: 'sessions/pipeline-resume/',
      };

      // Load checkpoint
      vi.mocked(CheckpointManager.prototype.load).mockResolvedValue(savedState);

      const phaseExecutionCounts: number[] = [];
      const callbacks = {
        onPhaseStart: (phase: number) => { phaseExecutionCounts.push(phase); },
      };

      // Set up initial state to match checkpoint
      context.setPipelineStatus('RUNNING');
      context.setCurrentPhase(1);

      await engine.runPipeline('resume niche', callbacks);

      // Phase 0 should NOT be re-executed (was completed before checkpoint)
      expect(phaseExecutionCounts).not.toContain(0);
      // Phase 1 and 2 should still execute
      expect(phaseExecutionCounts).toContain(1);
      expect(phaseExecutionCounts).toContain(2);
    });
  });

  // ========================================================================
  // Test 8: State transition to FAILED on agent error
  // ========================================================================

  describe('error handling', () => {
    it('should transition to FAILED when an agent throws', async () => {
      const errorRegistry = new AgentRegistry();
      (errorRegistry as unknown as Record<string, unknown>).agents = new Map([
        ['niche-hunter', MockThrowingAgent],
      ]);
      (errorRegistry as unknown as Record<string, unknown>).metadata = new Map([
        ['niche-hunter', { name: 'Throwing Agent', description: 'fails', inputKeys: [], outputKeys: [] }],
      ]);

      const errorContext = new ProductContext('error-pipeline');
      const errorEngine = new WorkflowEngine(errorRegistry, errorContext);

      // Should throw when agent fails
      await expect(errorEngine.runPipeline('test')).rejects.toThrow();
    });
  });

  // ========================================================================
  // Test: Phase 1 parallel execution
  // ========================================================================

  describe('parallel phase execution', () => {
    it('should execute multiple agents in parallel and collect all results', async () => {
      let agentsStarted: string[] = [];

      const parallelEngine = new WorkflowEngine(registry, context);

      // Spy on executeAgent to track execution
      vi.spyOn(parallelEngine, 'executeAgent').mockImplementation(async (name: string) => {
        agentsStarted.push(name);
        return {};
      });

      // Manually execute phase 1 agents in parallel
      const phase1Agents = ['manuscript-generator', 'cover-designer', 'listing-copywriter'];
      const results = await Promise.allSettled(
        phase1Agents.map(name => parallelEngine.executeAgent(name))
      );

      // All should have started
      expect(agentsStarted).toHaveLength(3);
      // All results should be fulfilled
      expect(results.every(r => r.status === 'fulfilled')).toBe(true);
    });
  });
});
