import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WorkflowEngine } from '../../src/orchestrator/WorkflowEngine.js';
import { CheckpointManager } from '../../src/orchestrator/CheckpointManager.js';
import { AgentRegistry } from '../../src/agents/agent-registry.js';

vi.mock('../../src/orchestrator/CheckpointManager.js');
vi.mock('../../src/shared/state/SessionStore.js', () => ({
  SessionStore: { save: vi.fn(), load: vi.fn(), list: vi.fn() },
}));

function createMockAgent(name: string, output: unknown, shouldThrow = false) {
  return class {
    readonly config = { name, model: 'test', temperature: 0.7, maxTokens: 1024 };
    readonly systemPrompt = 'test prompt';
    readonly outputSchema = { safeParse: () => ({ success: true }) };
    async run(_input: unknown) {
      if (shouldThrow) throw new Error(`Agent ${name} crashed`);
      return { success: true, data: output, duration: 10 };
    }
    async init() {}
    async validate(input: unknown) { return input; }
    async execute() { return output; }
    async cleanup() {}
    isReady() { return true; }
    get name() { return name; }
  };
}

const mockMetadata = new Map([
  ['niche-hunter', { name: 'Niche Hunter', description: 'test', inputKeys: [], outputKeys: ['niche'] }],
  ['manuscript-generator', { name: 'Manuscript Generator', description: 'test', inputKeys: ['niche'], outputKeys: ['manuscript'] }],
  ['cover-designer', { name: 'Cover Designer', description: 'test', inputKeys: ['niche'], outputKeys: ['cover'] }],
  ['listing-copywriter', { name: 'Listing Copywriter', description: 'test', inputKeys: ['niche'], outputKeys: ['listing'] }],
  ['quality-reviewer', { name: 'Quality Reviewer', description: 'test', inputKeys: ['manuscript', 'cover', 'listing'], outputKeys: ['qualityReview'] }],
  ['kdp-connector', { name: 'KDP Connector', description: 'test', inputKeys: ['manuscript', 'cover', 'listing'], outputKeys: [] }],
  ['ads-manager', { name: 'Ads Manager', description: 'test', inputKeys: ['listing'], outputKeys: ['adsCampaign'] }],
]);

const MockNicheHunter = createMockAgent('niche-hunter', [{ niche: 'test niche', score: 85 }]);
const MockManuscriptGenerator = createMockAgent('manuscript-generator', { title: 'Test Book', pages: 100 });
const MockCoverDesigner = createMockAgent('cover-designer', { coverPath: '/tmp/cover.pdf' });
const MockListingWriter = createMockAgent('listing-copywriter', { title: 'Test Listing', bulletPoints: [] });
const MockQualityReviewer = createMockAgent('quality-reviewer', { decision: 'GO', overallScore: 95 });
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

describe('Orchestrator Integration', () => {
  let registry: AgentRegistry;
  let engine: WorkflowEngine;

  beforeEach(() => {
    vi.clearAllMocks();
    registry = new AgentRegistry();
    (registry as unknown as Record<string, unknown>).agents = new Map(mockAgents);
    (registry as unknown as Record<string, unknown>).metadata = new Map(mockMetadata);
    vi.mocked(CheckpointManager.prototype.save).mockResolvedValue('/tmp/checkpoint.json');
    vi.mocked(CheckpointManager.prototype.load).mockResolvedValue(null);
    engine = new WorkflowEngine(registry);
  });

  it('should run full pipeline end-to-end (niche → manuscript → cover → listing → review → publish)', async () => {
    const executedPhases: number[] = [];
    const result = await engine.runPipeline('gratitude journal', {
      onPhaseStart: (phase: number) => { executedPhases.push(phase); },
    });

    expect(result.getPipeline().status).toBe('COMPLETE');
    expect(executedPhases).toContain(0);
    expect(executedPhases).toContain(1);
    expect(executedPhases).toContain(2);
    const idx0 = executedPhases.indexOf(0);
    const idx1 = executedPhases.indexOf(1);
    const idx2 = executedPhases.indexOf(2);
    expect(idx0).toBeLessThan(idx1);
    expect(idx1).toBeLessThan(idx2);
  });

  it('should save checkpoint after each phase', async () => {
    await engine.runPipeline('test niche');
    expect(CheckpointManager.prototype.save.mock.calls.length).toBeGreaterThanOrEqual(5);
  });

  it('should resume from mid-pipeline checkpoint', async () => {
    const resumeEngine = new WorkflowEngine(registry);

    // Load checkpoint to restore phase 1 state
    const savedState = {
      id: 'pipeline-resume-test',
      status: 'RUNNING' as const,
      currentPhase: 1,
      errors: [],
      startedAt: new Date().toISOString(),
      checkpointPath: 'sessions/pipeline-resume-test/',
    };
    vi.mocked(CheckpointManager.prototype.load).mockResolvedValue(savedState);
    await resumeEngine.loadCheckpoint('pipeline-resume-test');

    const executedPhases: number[] = [];
    await resumeEngine.runPipeline('resume niche', {
      onPhaseStart: (phase: number) => { executedPhases.push(phase); },
    });

    expect(executedPhases).not.toContain(0);
    expect(executedPhases).toContain(1);
  });

  it('should mark pipeline FAILED when an agent crashes', async () => {
    const errorAgents = new Map([
      ['niche-hunter', createMockAgent('niche-hunter', null, true)],
    ]);
    const errorRegistry = new AgentRegistry();
    (errorRegistry as unknown as Record<string, unknown>).agents = new Map(errorAgents);
    (errorRegistry as unknown as Record<string, unknown>).metadata = new Map([
      ['niche-hunter', { name: 'Niche Hunter', description: 'test', inputKeys: [], outputKeys: ['niche'] }],
    ]);

    const errorEngine = new WorkflowEngine(errorRegistry);
    await expect(errorEngine.runPipeline('test')).rejects.toThrow();
  });
});
