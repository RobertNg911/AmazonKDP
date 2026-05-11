# Phase 8: Master Orchestrator — Research

**Researched:** 2026-05-11
**Domain:** Pipeline orchestration, job queue management, state persistence, CLI design
**Confidence:** HIGH

## Summary

Phase 8 builds the Master Orchestrator — the workflow engine that coordinates all 7 agents (Niche Hunter → Manuscript Generator → Cover Designer + Listing Copywriter [parallel] → Quality Reviewer → KDP Connector + Ads Manager). The orchestration layer is code-driven (deterministic state machine), NOT LLM-driven. BullMQ's FlowProducer handles multi-book parallel batch pipelines with parent-child job DAGs. State persists to JSON checkpoint files, enabling resume after interruption. CLI interface (`kdp publish --niche "journal" --count 5`) provides the human operator's primary interface.

**Primary recommendation:** Use BullMQ FlowProducer for batch pipeline orchestration with `failParentOnFailure: true` for pipeline-level atomicity, checkpoint JSON files for state persistence, and GroqClient token-aware scheduling for agent health.

## User Constraints (from CONTEXT.md)

### Locked Decisions
- Node.js 22 LTS + TypeScript 5.7+ — entire orchestrator
- Groq AI via `groq-sdk` 1.1.2+ — LLM calls within agents
- BullMQ 5.76+ for job queue (deferred from Phase 1)
- Code-driven WorkflowEngine (NOT LLM-driven orchestration)
- Shared blackboard ProductContext (NOT agent-to-agent direct communication)
- Use pino for structured logging
- GroqClient MUST read `x-ratelimit-remaining-tokens` header from every response

### OpenCode's Discretion
- CLI framework choice (Commander.js vs cac vs meow)
- Directory structure within src/ (flat vs deep nesting)
- Test framework choice (vitest vs ava vs node:test)
- Checkpoint storage format details (JSON vs MessagePack)

### Deferred Ideas
- Web UI dashboard — CLI-only for Phase 8
- Multi-account KDP orchestration — single account MVP
- Hardcover format support — paperback MVP
- Non-English market publishing (Amazon EU, JP) — English-only MVP

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ORD-01 | Sequential single-book pipeline (Niche → Manuscript → Cover → Listing → Review → Publish) | BullMQ FlowProducer for phase sequencing; ProductContext for state accumulation |
| ORD-02 | BullMQ-based batch pipeline for multi-book parallel execution | FlowProducer parent-child DAGs; separate Queue per agent type; `Promise.allSettled` for parallel Phase 1 |
| ORD-03 | Agent health monitoring & retry logic | BullMQ Worker events (`failed`, `completed`); `attempts` + exponential backoff; GroqClient token-aware rate limiting |
| ORD-04 | State persistence & resume capability | JSON checkpoint files at phase boundaries; `getFlowTree` for job tree inspection; resume from last completed phase |
| ORD-05 | CLI command: `kdp publish --niche "journal" --count 5` | Commander.js subcommands; FlowProducer batch job creation; pipeline status queries |

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| BullMQ | 5.76.7+ | Job queue + flow orchestration | 8.8K stars, 5.1M weekly downloads, FlowProducer for parent-child DAGs, atomic flow addition |
| ioredis | 5.x | Redis client for BullMQ | Default client for BullMQ, sub-millisecond latency |
| Commander.js | 12.x | CLI argument parsing | 20K stars, consistent with Phase 1 decision (not locked, but natural choice), intuitive subcommands |
| pino | 9.x | Structured logging | Fast, low-overhead JSON logging for agent pipeline auditing |
| zod | 3.23+ | Schema validation | Validates PipelineState, agent output contracts |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@types/node` | 22.x | TypeScript types | All TypeScript files |
| tsx | 4.x | TypeScript execution | Run orchestrator without build step |
|ioredis (cluster mode) | 5.x | Redis cluster | Multi-book batch processing (5+ concurrent pipelines) |
| Bull Board (UI) | 3.x | Queue dashboard | Monitor job states during batch runs |

### Installation
```bash
npm install bullmq ioredis commander pino zod dotenv
npm install -D typescript tsx @types/node
# For monitoring dashboard
npm install @bull-board/api @bull-board/express
```

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── orchestrator/
│   ├── MasterOrchestrator.ts     # Top-level pipeline runner — owns FlowProducer + CheckpointManager
│   ├── WorkflowEngine.ts         # Phase sequencer, dependency resolver, state machine
│   ├── CheckpointManager.ts      # Save/restore pipeline state to JSON
│   ├── JobQueue.ts              # Queue factory — creates queues per agent type
│   ├── HealthMonitor.ts         # Agent health tracking, retry logic, DLQ
│   └── PipelineTypes.ts         # PipelineState, Phase, BookJob, agent contracts
│
├── cli/
│   ├── commands/
│   │   ├── publish.ts           # kdp publish --niche --count
│   │   ├── status.ts            # kdp status --job-id
│   │   └── resume.ts            # kdp resume --job-id
│   └── index.ts                 # Commander.js root + global options
│
├── workers/
│   ├── nicheHunter.worker.ts    # BullMQ Worker for Niche Hunter agent
│   ├── manuscriptGenerator.worker.ts
│   ├── coverDesigner.worker.ts
│   ├── listingCopywriter.worker.ts
│   ├── qualityReviewer.worker.ts
│   ├── kdpConnector.worker.ts
│   └── adsManager.worker.ts
│
├── agents/                      # Existing agents (from Phases 2-7)
│   ├── BaseAgent.ts
│   ├── NicheHunterAgent.ts
│   ├── ManuscriptGeneratorAgent.ts
│   └── ...
│
└── shared/
    ├── state/
    │   ├── ProductContext.ts    # Shared blackboard
    │   └── SessionStore.ts      # Checkpoint read/write
    └── llm/
        └── GroqClient.ts        # Token-aware rate limiting
```

### Pattern 1: BullMQ FlowProducer for Pipeline Orchestration

**What:** Each book pipeline is a FlowProducer tree — parent job at top, agent jobs as children, with phases implemented as job groups that resolve in order. The FlowProducer adds all jobs atomically (Redis MULTI/EXEC), ensuring either all jobs in a batch are enqueued or none are.

**When to use:** Multi-book batch pipelines (ORD-02). Single-book pipelines (ORD-01) can use a simpler Queue-based approach, but FlowProducer provides consistency for both.

**Why FlowProducer over simple Queue:**
- Parent jobs wait for all children to complete before running (enables phase sequencing)
- Children can have their own children (enables sub-pipeline for parallel agents within a phase)
- Atomic addition guarantees no orphaned jobs
- Flow tree is inspectable via `getFlowTree()` for resume capability

**KDP Pipeline Flow Structure:**
```typescript
// Source: BullMQ FlowProducer docs (https://docs.bullmq.io/guide/flows)
// One FlowProducer tree per book

const bookFlow = await flowProducer.add({
  name: `book-pipeline:${bookId}`,
  queueName: 'orchestrator',
  data: { bookId, niche },
  opts: {
    failParentOnFailure: true,    // Critical: entire pipeline fails if any phase fails
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
  children: [
    // Phase 0: Niche Hunter
    {
      name: 'niche-hunter',
      queueName: 'agents',
      data: { bookId, niche },
      children: [
        // Phase 1: Creation (parallel) — all children of niche-hunter
        {
          name: 'manuscript-generator',
          queueName: 'agents',
          data: { bookId },
          children: [
            // Phase 2: Quality Review — child of manuscript
            {
              name: 'quality-reviewer',
              queueName: 'agents',
              data: { bookId },
              opts: {
                failParentOnFailure: true,
              },
            }
          ]
        },
        {
          name: 'cover-designer',
          queueName: 'agents',
          data: { bookId },
          children: [
            // Cover must complete before KDP publish
          ]
        },
        {
          name: 'listing-copywriter',
          queueName: 'agents',
          data: { bookId },
          children: [
            // Listing feeds into ads manager
          ]
        }
      ]
    },
    // Phase 3: Ads (after review passes — dependency via separate flow or conditional)
    {
      name: 'ads-manager',
      queueName: 'agents',
      data: { bookId },
      // Depends on quality-reviewer completing
    }
  ]
});
```

### Pattern 2: Per-Agent Queues + Dedicated Workers

**What:** One BullMQ Queue per agent type, with one or more Worker processes consuming jobs. The Master Orchestrator enqueues jobs; workers process them independently.

**Why separate queues per agent type:**
- Concurrency control: Manuscript Generator (CPU-heavy, PDF generation) gets `concurrency: 2`; Niche Hunter (I/O-bound web search) gets `concurrency: 5`
- Rate limiting: Different agents hit Groq at different rates — queues provide natural backpressure
- Monitoring: Bull Board shows per-queue throughput, latency, failure rates
- Scaling: Workers can run on separate processes/machines per agent type

```typescript
// Source: 1xAPI BullMQ guide (2026) — production worker configuration
// Queue per agent type
const queues = {
  nicheHunter: new Queue('niche-hunter', { connection: redis }),
  manuscriptGenerator: new Queue('manuscript-gen', { connection: redis }),
  coverDesigner: new Queue('cover-designer', { connection: redis }),
  listingCopywriter: new Queue('listing-copywriter', { connection: redis }),
  qualityReviewer: new Queue('quality-reviewer', { connection: redis }),
  kdpConnector: new Queue('kdp-connector', { connection: redis }),
  adsManager: new Queue('ads-manager', { connection: redis }),
};

// Dedicated worker per agent type
const manuscriptWorker = new Worker('manuscript-gen', async (job) => {
  const agent = new ManuscriptGeneratorAgent();
  return await agent.execute(job.data);
}, {
  connection: redis,
  concurrency: 2,  // CPU-bound: PDF generation
  limiter: {
    max: 10,
    duration: 60_000,  // Groq Llama 3.1 8B: 30 RPM
  },
});
```

### Pattern 3: State Machine Phase Sequencer

**What:** The WorkflowEngine tracks pipeline state as a finite state machine. Each phase transition is deterministic — Phase 1 starts only when Phase 0 outputs are available in ProductContext.

**Why state machine over event-driven:**
- Predictable execution order — debuggable, auditable
- Checkpoint boundaries align with phase boundaries
- Human-in-the-loop gates fit naturally as PAUSED states
- Resume logic is trivial: "continue from state.X where state.phase < 3"

```typescript
// Source: ARCHITECTURE.md phase sequenced pipeline pattern
type PipelinePhase =
  | 'PENDING'
  | 'NICHE_RESEARCH'      // Phase 0
  | 'CREATION'            // Phase 1 (parallel agents)
  | 'QUALITY_REVIEW'       // Phase 2
  | 'ADS_SETUP'            // Phase 3
  | 'PUBLISHING'           // Phase 4
  | 'PAUSED_HUMAN_REVIEW'  // Checkpoint
  | 'COMPLETE'
  | 'FAILED';

interface PipelineState {
  jobId: string;
  bookId: string;
  phase: PipelinePhase;
  status: 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';
  startedAt: string;
  completedAt?: string;
  contextSnapshot: ProductContext;  // Full state for resume
  errors: PipelineError[];
  checkpoints: Checkpoint[];       // History of phase completions
}

// Phase transitions are deterministic
function transition(state: PipelineState, event: PhaseEvent): PipelineState {
  switch (state.phase) {
    case 'NICHE_RESEARCH':
      return event.type === 'PHASE_COMPLETE'
        ? { ...state, phase: 'CREATION', status: 'RUNNING' }
        : state;
    case 'CREATION':
      return event.type === 'PHASE_COMPLETE'
        ? { ...state, phase: 'QUALITY_REVIEW', status: 'RUNNING' }
        : state;
    case 'QUALITY_REVIEW':
      if (event.type === 'PHASE_COMPLETE' && event.decision === 'NO-GO') {
        return { ...state, phase: 'CREATION', status: 'PAUSED', statusNote: 'Revision needed' };
      }
      if (event.type === 'HUMAN_APPROVE') {
        return { ...state, phase: 'ADS_SETUP', status: 'RUNNING' };
      }
      return state;
    // ... etc
  }
}
```

### Pattern 4: JSON Checkpoint Persistence

**What:** After each phase completes, the entire PipelineState + ProductContext is serialized to a JSON file. On resume, the file is loaded and the pipeline continues from the checkpoint.

**Why JSON over Redis / database:**
- Human-readable — operator can inspect state by opening the file
- No additional infrastructure — file system is already present
- Atomic writes via `fs.rename()` (write to temp, then rename)
- Sufficient for MVP (1-5 concurrent pipelines, 20-100 books/month)

```typescript
// Source: ARCHITECTURE.md checkpoint pattern + implementation best practices
import fs from 'fs/promises';
import path from 'path';

class CheckpointManager {
  private checkpointDir = './sessions';

  async save(jobId: string, state: PipelineState): Promise<void> {
    const file = path.join(this.checkpointDir, `${jobId}.checkpoint.json`);
    const temp = file + '.tmp';
    await fs.writeFile(temp, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(temp, file);  // Atomic write
  }

  async load(jobId: string): Promise<PipelineState | null> {
    const file = path.join(this.checkpointDir, `${jobId}.checkpoint.json`);
    try {
      const data = await fs.readFile(file, 'utf8');
      return JSON.parse(data) as PipelineState;
    } catch {
      return null;
    }
  }

  async resume(jobId: string): Promise<PipelineState> {
    const state = await this.load(jobId);
    if (!state) throw new Error(`No checkpoint found for ${jobId}`);
    
    // Restore ProductContext from snapshot
    const context = ProductContext.fromSnapshot(state.contextSnapshot);
    
    // Reconstruct BullMQ flow tree from checkpoint
    // Use getFlowTree() to inspect what jobs exist in Redis
    const flowTree = await flowProducer.getFlowTree(jobId);
    
    // Find the first incomplete phase
    const resumePoint = this.findResumePoint(state, flowTree);
    
    return { ...state, resumeFrom: resumePoint };
  }
}
```

### Pattern 5: Agent Health Monitoring + Retry Logic

**What:** Every worker emits events (`completed`, `failed`, `progress`). The HealthMonitor subscribes to all worker events, tracks agent health metrics, routes failed jobs to DLQ after max retries, and alerts operators.

**Why explicit health monitoring:**
- BullMQ handles retry count and backoff automatically, but health monitoring provides visibility
- Agent-specific failure patterns (Groq rate limit vs. output validation failure) need different handling
- DLQ provides a safety net — permanently failed jobs are preserved for debugging
- Health metrics inform concurrency tuning

```typescript
// Source: BullMQ Worker events (https://dev.to/axiom_agent/nodejs-job-queues-in-production-bullmq-3c35)
class HealthMonitor {
  private metrics = new Map<string, AgentHealthMetrics>();

  setup(workers: Worker[]): void {
    for (const worker of workers) {
      worker.on('completed', (job) => {
        this.recordSuccess(worker.name, job);
      });
      
      worker.on('failed', async (job, err) => {
        this.recordFailure(worker.name, job, err);
        
        // After all retries exhausted → DLQ
        if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
          await this.routeToDLQ(job, err);
        }
        
        // Groq rate limit → pause agent queue briefly
        if (err.message.includes('429') || err.message.includes('rate limit')) {
          await this.pauseForRateLimit(worker.name);
        }
      });
    }
  }

  async getHealth(): Promise<AgentHealthReport> {
    return Object.fromEntries(this.metrics);
  }
}

// Dead Letter Queue implementation
const dlq = new Queue('agents:dlq', { connection: redis });

emailWorker.on('failed', async (job, err) => {
  if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await dlq.add(job.name, {
      ...job.data,
      _failedReason: err.message,
      _failedAt: new Date().toISOString(),
      _originalJobId: job.id,
    });
  }
});
```

### Pattern 6: CLI Interface with Commander.js

**What:** `kdp` CLI root with subcommands for publish, status, resume, and config. Commander.js provides argument parsing, help generation, and type-safe options.

**Why Commander.js (OpenCode's discretion):**
- Natural choice given Node.js ecosystem dominance (2M+ weekly downloads)
- Supports nested subcommands (`kdp publish --niche "journal" --count 5`)
- TypeScript-friendly with clear option definitions
- Built-in `--help` and version flag handling

```typescript
// Source: Commander.js v12 patterns + KDP CLI requirements from ORD-05
import { Command } from 'commander';

const program = new Command();

program
  .name('kdp')
  .description('Amazon KDP automation CLI')
  .version('1.0.0');

// kdp publish --niche "journal" --count 5
program
  .command('publish')
  .description('Run the full KDP pipeline for a niche')
  .requiredOption('-n, --niche <type>', 'Book type/niche (e.g., journal, coloring, activity)')
  .requiredOption('-c, --count <number>', 'Number of books to generate', parseInt)
  .option('-p, --parallel <number>', 'Max parallel pipelines', { default: 3 })
  .option('--no-review', 'Skip human review checkpoint (auto-approve)')
  .option('--dry-run', 'Validate input without running pipeline')
  .action(async (opts) => {
    const orchestrator = new MasterOrchestrator();
    await orchestrator.batchPublish({
      niche: opts.niche,
      count: opts.count,
      maxParallel: opts.parallel,
      skipHumanReview: !opts.review,
    });
  });

// kdp status --job-id abc123
program
  .command('status')
  .description('Check pipeline status')
  .requiredOption('-j, --job-id <id>', 'Job ID to check')
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const state = await checkpointManager.load(opts.jobId);
    console.log(formatStatus(state, opts.json));
  });

// kdp resume --job-id abc123
program
  .command('resume')
  .description('Resume a paused or failed pipeline')
  .requiredOption('-j, --job-id <id>', 'Job ID to resume')
  .option('--from-phase <phase>', 'Force resume from specific phase')
  .action(async (opts) => {
    const orchestrator = new MasterOrchestrator();
    await orchestrator.resume(opts.jobId, { fromPhase: opts.fromPhase });
  });

program.parse();
```

### Pattern 7: Batch Pipeline (Parallel Books)

**What:** `MasterOrchestrator.batchPublish()` creates multiple independent book pipelines (FlowProducer trees) that run in parallel. Each pipeline has its own isolated ProductContext.

**Why separate ProductContext per book:**
- Agents in book A must not read/write state from book B
- Isolated checkpoints per book enable partial failure recovery
- Phase 1 parallel agents (Manuscript + Cover + Listing) share context within a book but not across books

```typescript
// Source: BullMQ batch job creation patterns
async batchPublish(opts: BatchPublishOptions): Promise<BatchResult> {
  const { niche, count, maxParallel = 3 } = opts;
  
  // Create all book pipelines
  const bookJobs: BookPipeline[] = [];
  
  for (let i = 0; i < count; i++) {
    const bookId = generateBookId();
    const context = new ProductContext({ bookId, niche });
    
    // Enqueue batch with controlled parallelism
    const pipeline = await this.enqueuePipeline(bookId, context, {
      concurrency: maxParallel,
    });
    
    bookJobs.push(pipeline);
  }
  
  // Monitor all pipelines
  const results = await Promise.allSettled(
    bookJobs.map(p => this.monitorPipeline(p))
  );
  
  return {
    total: count,
    succeeded: results.filter(r => r.status === 'fulfilled').length,
    failed: results.filter(r => r.status === 'rejected').length,
  };
}
```

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Job queue with dependencies | Custom queue with `setTimeout` chains | BullMQ FlowProducer | Atomic job addition, retry logic, persistence, monitoring built-in |
| Pipeline state management | ad-hoc flags and boolean tracking | WorkflowEngine state machine | Deterministic transitions, checkpoint-aligned, human-readable |
| Multi-book parallelism | Thread pool or `Promise.all` with manual coordination | BullMQ per-agent Queues + controlled concurrency | Natural backpressure, per-agent concurrency tuning, Bull Board monitoring |
| State persistence | Redis hash with complex serialization | JSON checkpoint files | Human-readable, no extra infrastructure, atomic via `fs.rename` |
| Retry logic | Custom exponential backoff with `Date.now()` | BullMQ `attempts` + `backoff` options | Configurable per-job, state tracked in Redis, automatic |
| CLI argument parsing | `process.argv` manual parsing | Commander.js | Type-safe options, help generation, subcommands, validation |

**Key insight:** The orchestrator is the "glue" — it coordinates existing agents (built in Phases 2-7), doesn't implement new AI capabilities. Every problem it faces (queues, state, retry, CLI) has battle-tested solutions in the npm ecosystem. Build on those, don't reinvent.

---

## Common Pitfalls

### Pitfall 1: FlowProducer Oversubscription
**What goes wrong:** Adding 100 book pipelines simultaneously creates 100 × 20+ jobs in Redis, overwhelming the queue and causing OOM on the Redis instance.
**Why it happens:** Batch publish creates all FlowProducer trees at once, not pacing job creation.
**How to avoid:** Use controlled parallelism in `batchPublish()` — limit to `maxParallel` concurrent book pipelines. Use BullMQ's `Queue.addBulk()` with concurrency control, not raw `Promise.all(FlowProducer.add())`.
**Warning signs:** Redis `CLIENT LIST` shows 100+ blocking connections, `INFO clients` spikes.

### Pitfall 2: Checkpoint Corruption on Interrupted Write
**What goes wrong:** Pipeline crashes mid-checkpoint-save, leaving partial JSON that `JSON.parse()` throws on resume.
**Why it happens:** Writing JSON to file without atomic guarantee — process dies between `fs.writeFile` and completion.
**How to avoid:** Always write to temp file first (`file.tmp`), then `fs.rename(temp, target)`. The rename is atomic on POSIX; on Windows use `fs.writeFile` with exclusive flag or handle rename failure gracefully.
**Warning signs:** `ENOENT` on checkpoint load, JSON parse errors on resume.

### Pitfall 3: BullMQ Worker Event Loop Blocking
**What goes wrong:** A worker processes a CPU-heavy job (PDF generation for 200-page manuscript) and blocks the entire Node.js event loop, stalling all other jobs in the same worker.
**Why it happens:** BullMQ workers run on the main thread. PDF generation with PDFKit is synchronous — blocks the event loop.
**How to avoid:** Use BullMQ's sandboxed workers (`new Worker()` with `runAsSandbox: true` or `new Worker(processorPath)`) for CPU-heavy agents. Or offload PDF generation to a dedicated worker process.
**Warning signs:** Job latency spikes to 30+ seconds on manuscript generation, other agents time out during parallel Phase 1.

### Pitfall 4: Groq Rate Limit Cascade During Batch
**What goes wrong:** 3 parallel book pipelines × 3 parallel Phase 1 agents = 9 concurrent Groq API calls. Llama 3.1 8B limit is 30 RPM. Cascade of 429 errors.
**Why it happens:** Phase 1 (parallel agents) starts simultaneously across all 3 books. Total concurrency = 3 (books) × 3 (agents) = 9.
**How to avoid:** Implement token-aware rate limiting in GroqClient. Set per-queue `limiter` in BullMQ workers (e.g., `limiter: { max: 10, duration: 60_000 }` per 30 RPM = 0.5 jobs/sec). Stagger Phase 1 start times with a small `delay` on child jobs.
**Warning signs:** 429 errors from Groq, `attempts` exhausting on all manuscript/cover/listing workers simultaneously.

### Pitfall 5: Orphaned Flow Trees on Partial Failure
**What goes wrong:** Book A's pipeline fails at Quality Review (NO-GO). BullMQ marks parent job failed. But children in `CREATION` phase already completed — they remain in Redis with no parent tracking them.
**Why it happens:** `failParentOnFailure: true` marks the parent failed but doesn't clean up completed sibling jobs.
**How to avoid:** Use `getFlowTree()` after failure to identify all jobs in the tree, then clean up completed jobs or re-parent them. Or design flows so failed branches are explicit: NO-GO triggers a revision sub-flow rather than relying on parent-failure propagation.
**Warning signs:** Redis shows jobs in `completed` state with no parent referencing them.

---

## Code Examples

### FlowProducer Pipeline Creation (verified from BullMQ docs)
```typescript
import { FlowProducer } from 'bullmq';

const flow = new FlowProducer({ connection: redis });

const flowTree = await flow.add({
  name: `kdp-book:${bookId}`,
  queueName: 'orchestrator',
  data: { bookId, nicheType: 'journal' },
  opts: {
    failParentOnFailure: true,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
  children: [
    {
      name: 'niche-hunter',
      queueName: 'agents',
      data: { bookId },
      children: [
        {
          name: 'manuscript-generator',
          queueName: 'agents',
          data: { bookId },
          children: [{ name: 'quality-reviewer', queueName: 'agents', data: { bookId } }]
        },
        { name: 'cover-designer', queueName: 'agents', data: { bookId } },
        { name: 'listing-copywriter', queueName: 'agents', data: { bookId } }
      ]
    },
    {
      name: 'ads-manager',
      queueName: 'agents',
      data: { bookId }
    }
  ]
});
```

### Checkpoint Save/Load
```typescript
// Atomic checkpoint save
async saveCheckpoint(jobId: string, state: PipelineState): Promise<void> {
  const dir = path.join(process.cwd(), 'sessions');
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${jobId}.checkpoint.json`);
  const temp = file + '.tmp';
  await fs.writeFile(temp, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(temp, file);  // Atomic on all platforms
}

// Resume from checkpoint
async loadCheckpoint(jobId: string): Promise<PipelineState> {
  const file = path.join(process.cwd(), 'sessions', `${jobId}.checkpoint.json`);
  const data = await fs.readFile(file, 'utf8');
  return JSON.parse(data) as PipelineState;
}
```

### Worker Setup with Health Monitoring
```typescript
import { Worker } from 'bullmq';

const worker = new Worker('agents', async (job) => {
  const agent = getAgent(job.name);
  return await agent.execute(job.data);
}, {
  connection: redis,
  concurrency: 2,
  limiter: { max: 15, duration: 60_000 },  // Stay under 30 RPM with safety margin
});

worker.on('failed', async (job, err) => {
  pino.error({ jobId: job.id, name: job.name, err: err.message }, 'Job failed');
  
  if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await dlq.add(job.name, { ...job.data, _failedReason: err.message });
  }
  
  if (err.message.includes('429') || err.message.includes('rate limit')) {
    // Pause queue briefly to let rate limit reset
    await worker.pause();
    setTimeout(() => worker.resume(), 30_000);
  }
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Sequential `await` chaining | BullMQ FlowProducer DAG | 2023 (BullMQ v3+) | Atomic job trees, parent-child dependencies, observable flows |
| Redis pub/sub for job events | BullMQ Worker events (`completed`, `failed`, `progress`) | 2023+ | Type-safe event handlers, better monitoring |
| Manual retry with `setTimeout` | BullMQ `attempts` + `backoff` options | 2023+ | Configurable per-job, state persisted in Redis |
| Global flag-based state | WorkflowEngine state machine | Always best practice | Deterministic, testable, checkpoint-aligned |
| Memory-only pipeline state | JSON checkpoint files | Always best practice | Resume after crash, human-readable |
| `process.argv` parsing | Commander.js / cac / meow | Always best practice | Type-safe, help generation, subcommands |

**Deprecated/outdated:**
- Bull (not BullMQ): Maintenance mode since 2023, no FlowProducer, no TypeScript
- Puppeteer for new browser automation: Maintenance mode since 2025, no auto-waiting
- Agent-to-agent direct communication: Creates tight coupling, breaks parallel execution

---

## Open Questions

1. **Single Redis vs. Redis Cluster for MVP**
   - What we know: MVP targets 1-5 concurrent book pipelines, BullMQ needs Redis 6.2+
   - What's unclear: At what concurrency level does a single Redis instance become a bottleneck?
   - Recommendation: Start with single Redis (Docker `redis:7-alpine`). Add Redis Cluster when `INFO clients` shows >50 concurrent connections consistently.

2. **Bull Board deployment**
   - What we know: Bull Board (@bull-board/express) provides a web UI for queue monitoring
   - What's unclear: Should it be embedded in the CLI (`kdp monitor`) or a separate service?
   - Recommendation: `kdp monitor` command that starts a local Bull Board server on a random port, auto-opens browser. No separate service needed for MVP.

3. **Checkpoint granularity**
   - What we know: Save after each phase boundary (Niche → Creation → Review → Ads → Publish)
   - What's unclear: Is per-phase checkpoint sufficient, or should we checkpoint after every agent completion?
   - Recommendation: Per-phase checkpoint is sufficient for MVP. Sub-phase checkpoint adds complexity without benefit for 20-100 books/month. Revisit if average pipeline run >30 minutes.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | `vitest.config.ts` — at project root |
| Quick run command | `npx vitest run src/orchestrator` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ORD-01 | Single-book pipeline executes in correct phase order | integration | `vitest run src/orchestrator/WorkflowEngine.test.ts` | ❌ Wave 0 |
| ORD-01 | Niche → Manuscript → Cover → Listing → Review → Publish flow | integration | `vitest run src/orchestrator/MasterOrchestrator.test.ts` | ❌ Wave 0 |
| ORD-02 | Batch publish creates N FlowProducer trees | unit | `vitest run src/orchestrator/MasterOrchestrator.test.ts` | ❌ Wave 0 |
| ORD-02 | Max parallel pipelines enforced | integration | `vitest run src/orchestrator/concurrency.test.ts` | ❌ Wave 0 |
| ORD-03 | Failed job retries with exponential backoff | unit | `vitest run src/orchestrator/HealthMonitor.test.ts` | ❌ Wave 0 |
| ORD-03 | 429 rate limit triggers queue pause | unit | `vitest run src/orchestrator/HealthMonitor.test.ts` | ❌ Wave 0 |
| ORD-04 | Checkpoint saves to JSON file atomically | unit | `vitest run src/orchestrator/CheckpointManager.test.ts` | ❌ Wave 0 |
| ORD-04 | Resume loads checkpoint and continues pipeline | integration | `vitest run src/orchestrator/resume.test.ts` | ❌ Wave 0 |
| ORD-05 | `kdp publish --niche journal --count 5` creates 5 pipelines | e2e | `vitest run src/cli/publish.test.ts` | ❌ Wave 0 |
| ORD-05 | `kdp status --job-id X` returns correct state | unit | `vitest run src/cli/status.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run src/orchestrator --reporter=basic`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/orchestrator/WorkflowEngine.test.ts` — covers ORD-01 phase sequencing
- [ ] `tests/orchestrator/MasterOrchestrator.test.ts` — covers ORD-01, ORD-02 batch creation
- [ ] `tests/orchestrator/CheckpointManager.test.ts` — covers ORD-04 atomic save/load
- [ ] `tests/orchestrator/HealthMonitor.test.ts` — covers ORD-03 retry + rate limit handling
- [ ] `tests/orchestrator/concurrency.test.ts` — covers ORD-02 max parallel enforcement
- [ ] `tests/cli/publish.test.ts` — covers ORD-05 CLI command parsing
- [ ] `tests/cli/status.test.ts` — covers ORD-05 status command
- [ ] `tests/fixtures/` — mock Redis, mock GroqClient, sample ProductContext snapshots
- [ ] Framework install: `npm install -D vitest` — if none detected in package.json

---

## Sources

### Primary (HIGH confidence)
- [BullMQ GitHub README](https://github.com/taskforcesh/bullmq) — v5.76.7, FlowProducer, Worker, Queue API confirmed
- [BullMQ FlowProducer class](https://api.docs.bullmq.io/classes/v4.FlowProducer.html) — `add()` signature, parent-child tree structure
- [BullMQ Flows guide](https://docs.bullmq.io/guide/flows.md) — job dependency patterns, nested flows, atomic addition
- [DEV Community: BullMQ Workflow](https://dev.to/genne23v/create-a-bullmq-workflow-1e3o) — production FlowProducer example with retry/backoff
- [1xAPI: BullMQ 5 Background Jobs Guide (2026)](https://1xapi.com/blog/bullmq-5-background-job-queues-nodejs-2026-guide) — worker concurrency, rate limiting, DLQ patterns, production best practices
- [DEV Community: Node.js Job Queues in Production (2026)](https://dev.to/axiom_agent/nodejs-job-queues-in-production-bullmq-bull-and-worker-threads-3c35) — priority queues, scheduled jobs, FlowProducer DAGs, worker threads

### Secondary (MEDIUM confidence)
- [OneUptime: Job Dependencies with BullMQ Flows (Jan 2026)](https://oneuptime.com/blog/post/2026-01-21-bullmq-job-dependencies-flows/view) — parent-child relationship patterns
- [Medium: BullMQ FlowProducer](https://seyiogunjuyigbe.medium.com/untangling-job-dependencies-with-bullmqs-flowproducer-76eec80a976c) — FlowProducer power user patterns
- [BullMQ v5 changelog](https://github.com/taskforcesh/bullmq/blob/master/CHANGELOG.md) — version history, breaking changes

### Tertiary (LOW confidence — websearch only, flagged for validation)
- [GitNation: Node Concurrency with BullMQ (Mar 2026)](https://gitnation.com/contents/nodes-concurrency-with-the-strength-of-a-bull-with-bullmq) — conference talk content, general overview

---

## Metadata

**Confidence breakdown:**
- BullMQ FlowProducer patterns: HIGH — official docs + multiple verified production examples
- Worker concurrency patterns: HIGH — confirmed by 1xAPI 2026 guide and BullMQ README
- Checkpoint persistence: HIGH — standard JSON atomic write pattern, no library-specific surprises
- CLI patterns: MEDIUM — Commander.js API stable, implementation choices are project-specific
- Health monitoring: MEDIUM — BullMQ events are well-documented, DLQ pattern is standard

**Research date:** 2026-05-11
**Valid until:** 2026-06-11 (30 days — BullMQ and Redis are stable, no major changes expected)