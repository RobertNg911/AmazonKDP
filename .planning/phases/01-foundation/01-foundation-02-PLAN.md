---
phase: 01-foundation
plan: 02
type: execute
wave: 2
depends_on:
  - 01-foundation-01
files_modified:
  - src/orchestrator/WorkflowEngine.ts
  - src/orchestrator/CheckpointManager.ts
  - src/orchestrator/DependencyResolver.ts
  - src/orchestrator/PipelineTypes.ts
  - src/cli/index.ts
  - src/config/agents.yaml
autonomous: true
requirements:
  - FND-03
  - FND-04

must_haves:
  truths:
    - "User can run `kdp` CLI and see all available commands"
    - "User can execute a multi-step workflow via WorkflowEngine with correct state transitions"
    - "Developer can create a new agent by extending BaseAgent"
  artifacts:
    - path: "src/cli/index.ts"
      provides: "kdp CLI with subcommands"
      exports: "CLI entry point, run, pipeline, status commands"
    - path: "src/orchestrator/WorkflowEngine.ts"
      provides: "Deterministic state machine for agent pipeline"
      exports: "WorkflowEngine, executePhase, executeAgent"
  key_links:
    - from: "src/cli/index.ts"
      to: "src/orchestrator/WorkflowEngine.ts"
      via: "runPipeline() call"
      pattern: "WorkflowEngine.*runPipeline"
    - from: "src/orchestrator/WorkflowEngine.ts"
      to: "src/agents/BaseAgent.ts"
      via: "executeAgent() calls agent.run()"
      pattern: "agent\\.run\\("
    - from: "src/orchestrator/WorkflowEngine.ts"
      to: "src/shared/state/ProductContext.ts"
      via: "orchestrator controls read/write access per phase"
      pattern: "context\\.(commit|get|set)"
---

<objective>
Build the CLI scaffolding and WorkflowEngine that orchestrates multi-step agent pipelines with deterministic state machine transitions.
</objective>

<interfaces>
From src/orchestrator/WorkflowEngine.ts:
```typescript
export type PipelineStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

export interface PipelineState {
  status: PipelineStatus;
  currentPhase: number;
  errors: PipelineError[];
  startedAt: string;
  completedAt?: string;
  checkpointPath: string;
}

export class WorkflowEngine {
  private context: ProductContext;
  private checkpointManager: CheckpointManager;
  private dependencyResolver: DependencyResolver;
  private agentRegistry: AgentRegistry;

  async runPipeline(niche: string): Promise<ProductContext>;
  async executePhase(phase: number, fn: () => Promise<void>): Promise<void>;
  async executeAgent(name: string): Promise<unknown>;
  async saveCheckpoint(): Promise<void>;
  async loadCheckpoint(pipelineId: string): Promise<void>;
  private transition(from: PipelineStatus, to: PipelineStatus): void;
}
```

From src/cli/index.ts:
```typescript
// CLI commands:
// kdp run <agent>     — run single agent
// kdp pipeline        — run full pipeline
// kdp status          — check pipeline status
// kdp --help          — show help
```
</interfaces>

<context>
@.planning/phases/01-foundation/01-foundation-01-SUMMARY.md
@.planning/phases/01-foundation/01-foundation-CONTEXT.md
@.planning/research/ARCHITECTURE.md
@.planning/research/STACK.md
@.planning/research/PITFALLS.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Implement WorkflowEngine with phase sequencer</name>
  <files>src/orchestrator/PipelineTypes.ts, src/orchestrator/CheckpointManager.ts, src/orchestrator/DependencyResolver.ts, src/orchestrator/WorkflowEngine.ts</files>
  <behavior>
- Test 1: WorkflowEngine executes phases in correct order (0 → 1 → 2 → ...)
- Test 2: WorkflowEngine pauses at phase boundary for checkpoint
- Test 3: DependencyResolver verifies agent inputs before execution
- Test 4: Missing inputs cause graceful failure with clear error message
- Test 5: WorkflowEngine.saveCheckpoint() writes state to disk
- Test 6: WorkflowEngine.loadCheckpoint() restores pipeline state
- Test 7: State transition PENDING → RUNNING → COMPLETE (happy path)
- Test 8: State transition to FAILED on agent error
- Test 9: Pipeline resumes from last checkpoint without re-running completed phases
  </behavior>
  <action>
Create **PipelineTypes.ts** with state machine types:
```typescript
export type PipelineStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';

export interface PipelineState {
  id: string;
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

export type PhaseDefinition = {
  name: string;
  agents: string[];
  parallel: boolean;
  checkpoint: 'required' | 'optional' | 'none';
};
```

Create **DependencyResolver.ts**:
```typescript
export class DependencyResolver {
  private registry: AgentRegistry;
  private context: ProductContext;

  verify(agentName: string): { valid: boolean; missing: string[] } {
    const agent = this.registry.get(agentName);
    const missing = agent.inputKeys.filter(key => !this.context.get(key));
    return { valid: missing.length === 0, missing };
  }

  getExecutionOrder(phase: number): string[] {
    // Return agent execution order for phase (handles parallel vs sequential)
  }
}
```

Create **CheckpointManager.ts**:
```typescript
export class CheckpointManager {
  async save(state: PipelineState): Promise<string> {
    // Save to sessions/{pipelineId}/{timestamp}.json
    // Return checkpoint path
  }

  async load(pipelineId: string): Promise<PipelineState | null> {
    // Load latest checkpoint for pipelineId
    // Return null if no checkpoint exists
  }

  list(pipelineId: string): CheckpointInfo[] {
    // List all checkpoints for a pipeline
  }
}
```

Create **WorkflowEngine.ts**:
```typescript
export class WorkflowEngine {
  async runPipeline(niche: string): Promise<ProductContext> {
    // 1. Create pipeline state (PENDING)
    // 2. Transition PENDING → RUNNING
    // 3. Execute Phase 0: NicheHunter (sequential)
    // 4. Checkpoint
    // 5. Execute Phase 1: Manuscript + Cover + Listing (parallel via Promise.allSettled)
    // 6. Checkpoint
    // 7. Execute Phase 2: Quality Reviewer (sequential)
    // 8. Checkpoint
    // 9. Transition RUNNING → COMPLETE
  }

  private async executePhase(phase: number, fn: () => Promise<void>): Promise<void> {
    // Update currentPhase in state
    // Execute phase function
    // On error: transition to FAILED, log error, throw
  }

  private transition(from: PipelineStatus, to: PipelineStatus): void {
    // Validate state transition is legal
    // Update state.status
    // Log transition event
  }
}
```

Key behaviors:
- **Parallel execution in Phase 1:** `Promise.allSettled([manuscript, cover, listing])` — collect all results, handle partial failures
- **State machine transitions:** Strict — only legal transitions allowed (e.g., FAILED cannot go back to RUNNING)
- **Checkpoint after every phase boundary**
- **Graceful error handling:** Log error, mark pipeline as FAILED, preserve checkpoint
  </action>
  <verify>
npx vitest run src/orchestrator/WorkflowEngine.test.ts src/orchestrator/CheckpointManager.test.ts src/orchestrator/DependencyResolver.test.ts
  </verify>
  <done>WorkflowEngine orchestrates multi-phase pipeline with state machine and checkpoint/restore</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement CLI with kdp commands</name>
  <files>src/cli/index.ts, src/config/agents.yaml, src/agents/agent-registry.ts</files>
  <behavior>
- Test 1: `kdp --help` displays all available commands
- Test 2: `kdp status` shows pipeline status from latest checkpoint
- Test 3: `kdp run niche-hunter` executes NicheHunterAgent
- Test 4: `kdp pipeline --niche "journal"` runs full pipeline
- Test 5: Unknown command shows error + help hint
- Test 6: Missing environment GROQ_API_KEY shows clear setup instructions
  </behavior>
  <action>
Create **CLI** using Commander.js:

```typescript
// src/cli/index.ts
program
  .name('kdp')
  .description('Amazon KDP Automation CLI')
  .version('0.1.0');

program
  .command('run')
  .description('Run a single agent')
  .argument('<agent>', 'Agent name (niche-hunter, manuscript-generator, etc.)')
  .option('-i, --input <json>', 'Input as JSON string')
  .action(async (agent, options) => {
    const engine = new WorkflowEngine();
    await engine.runAgent(agent, options.input ? JSON.parse(options.input) : undefined);
  });

program
  .command('pipeline')
  .description('Run full pipeline')
  .option('-n, --niche <name>', 'Niche to target', 'default')
  .option('-c, --count <number>', 'Number of books', '1')
  .action(async (options) => {
    const engine = new WorkflowEngine();
    await engine.runPipeline(options.niche);
  });

program
  .command('status')
  .description('Show pipeline status')
  .action(async () => {
    const state = await CheckpointManager.loadLatest();
    console.log(formatStatus(state));
  });
```

Create **agent-registry.ts**:
```typescript
export class AgentRegistry {
  private agents: Map<string, typeof BaseAgent> = new Map();

  register(name: string, agentClass: typeof BaseAgent): void;
  get(name: string): typeof BaseAgent;
  list(): string[];
  getInputs(name: string): string[];  // required context keys
  getOutputs(name: string): string[]; // context keys this agent writes
}
```

Create **agents.yaml** with agent configurations:
```yaml
agents:
  niche-hunter:
    name: Niche Hunter
    model: llama-3.3-70b-versatile
    temperature: 0.7
    maxTokens: 4096
    inputKeys: []
    outputKeys: [niche]

  manuscript-generator:
    name: Manuscript Generator
    model: llama-3.1-8b-instant
    temperature: 0.6
    maxTokens: 8192
    inputKeys: [niche]
    outputKeys: [manuscript]

  # ... etc
```

**Environment setup check:**
- Check for `GROQ_API_KEY` in .env or process.env on startup
- If missing, show clear error: "GROQ_API_KEY not found. Add it to .env file."
- .env.example should be created with all required env vars
  </action>
  <verify>
npm run build && node dist/cli/index.js --help
  </verify>
  <done>CLI exposes `kdp` command with run, pipeline, status subcommands</done>
</task>

<task type="auto">
  <name>task 3: Create a reference NicheHunterAgent implementation</name>
  <files>src/agents/niche-hunter/NicheHunterAgent.ts, src/agents/niche-hunter/types.ts, src/agents/niche-hunter/prompts.ts</files>
  <action>
Create a reference implementation of NicheHunterAgent to prove the foundation works end-to-end:

**types.ts:**
```typescript
export interface NicheInput {
  topic?: string;
  count?: number; // default 20
}

export interface NicheResult {
  niche: string;
  category: string;
  keywords: string[];
  competition: 'LOW' | 'MEDIUM' | 'HIGH';
  bsrRange: string;
  opportunityScore: number; // 0-100
  estimatedRoyalty: number;
}
```

**NicheHunterAgent.ts:**
```typescript
export class NicheHunterAgent extends BaseAgent<NicheInput, NicheResult[]> {
  readonly config = { name: 'niche-hunter', model: 'llama-3.3-70b-versatile', temperature: 0.7, maxTokens: 4096 };

  async validate(input: NicheInput): Promise<NicheInput> {
    return { count: input.count ?? 20 };
  }

  async execute(input: NicheInput): Promise<NicheResult[]> {
    const prompt = buildNicheResearchPrompt(input);
    const response = await this.groqClient.chatCompletion([
      { role: 'system', content: this.systemPrompt },
      { role: 'user', content: prompt }
    ], { responseFormat: 'json_object' });

    const parsed = JSON.parse(response.content);
    return this.outputSchema.parse(parsed.niches);
  }
}
```

**prompts.ts:** System prompt with research instructions, few-shot examples.

**Purpose:** This is the proof-of-concept agent that proves BaseAgent, GroqClient, ProductContext, and WorkflowEngine all work together. The NicheHunterAgent will be fleshed out in Phase 2. For now, it just returns mock data to prove the pipeline flows correctly.

**Agent registration:** Register NicheHunterAgent in agent-registry.ts.
  </action>
  <verify>
npm run build && node dist/cli/index.js run niche-hunter
  </verify>
  <done>NicheHunterAgent proves the entire foundation works: CLI → WorkflowEngine → BaseAgent → GroqClient → Context</done>
</task>

</tasks>

<verification>
- `kdp --help` shows run, pipeline, status commands
- `kdp status` reads latest checkpoint and displays status
- `kdp run niche-hunter` executes through full stack without errors
- `kdp pipeline` runs WorkflowEngine through all phases
- Pipeline state transitions correctly: PENDING → RUNNING → COMPLETE
</verification>

<success_criteria>
- [ ] `kdp --help` displays CLI documentation
- [ ] WorkflowEngine executes phases in correct order with checkpoint at boundaries
- [ ] DependencyResolver blocks execution when required inputs are missing
- [ ] Pipeline state persists to disk and can be restored
- [ ] `kdp run <agent>` works for registered agents
- [ ] `kdp pipeline` runs full pipeline end-to-end
</success_criteria>

<output>
After completion, create `.planning/phases/01-foundation/01-foundation-02-SUMMARY.md`
</output>
