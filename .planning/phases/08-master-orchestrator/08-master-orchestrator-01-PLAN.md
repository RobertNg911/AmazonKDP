---
phase: 08-master-orchestrator
plan: '01'
type: tdd
wave: 1
depends_on: []
files_modified:
  - src/orchestrator/PipelineTypes.ts
  - src/orchestrator/JobQueue.ts
  - src/orchestrator/HealthMonitor.ts
  - src/workers/nicheHunter.worker.ts
  - src/workers/manuscriptGenerator.worker.ts
  - src/workers/coverDesigner.worker.ts
  - src/workers/listingCopywriter.worker.ts
  - src/workers/qualityReviewer.worker.ts
  - src/workers/kdpConnector.worker.ts
  - src/workers/adsManager.worker.ts
  - src/cli/index.ts
  - src/cli/commands/publish.ts
  - src/cli/commands/status.ts
  - src/cli/commands/resume.ts
  - tests/orchestrator/PipelineTypes.test.ts
  - tests/orchestrator/HealthMonitor.test.ts
  - tests/cli/publish.test.ts
  - tests/cli/status.test.ts
  - tests/fixtures/mockQueue.ts
autonomous: true
requirements:
  - ORD-01
  - ORD-02
  - ORD-03
  - ORD-05
must_haves:
  truths:
    - "CLI `kdp publish --niche journal --count 5` parses arguments and routes to orchestrator"
    - "BullMQ workers process jobs with correct concurrency per agent type"
    - "HealthMonitor tracks failed/success metrics and routes exhausted jobs to DLQ"
    - "FlowProducer creates job trees with parent-child dependencies"
  artifacts:
    - path: src/orchestrator/PipelineTypes.ts
      provides: PipelinePhase, PipelineState, PipelineState Zod schemas
      min_lines: 80
    - path: src/orchestrator/JobQueue.ts
      provides: Queue factory for 7 agent types
      exports: createAgentQueues, getQueue
    - path: src/orchestrator/HealthMonitor.ts
      provides: Agent health tracking, retry logic, DLQ routing
      exports: HealthMonitor class
    - path: src/cli/index.ts
      provides: Commander.js root with publish/status/resume subcommands
      exports: program object
    - path: tests/fixtures/mockQueue.ts
      provides: Mock BullMQ Queue/Worker for unit tests without Redis
  key_links:
    - from: src/cli/commands/publish.ts
      to: src/orchestrator/MasterOrchestrator.ts
      via: import (deferred to plan 08-02)
      pattern: new MasterOrchestrator.*batchPublish
    - from: src/workers/*.worker.ts
      to: src/orchestrator/JobQueue.ts
      via: import Queue from JobQueue
      pattern: getQueue.*worker
    - from: src/orchestrator/HealthMonitor.ts
      to: src/orchestrator/JobQueue.ts
      via: Worker events subscribed in setup()
      pattern: worker\\.on.*(completed|failed)
---

<objective>
Build the CLI entry point and BullMQ infrastructure for the Master Orchestrator. This plan establishes the type contracts (PipelineTypes), queue factory (JobQueue), health monitoring (HealthMonitor), worker stubs for all 7 agents, and the Commander.js CLI tree. All tests written first (TDD RED phase).
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@D:\Code\AmazonKDP\package.json
@D:\Code\AmazonKDP\.planning\phases\08-master-orchestrator\08-master-orchestrator-RESEARCH.md

# Standard stack from RESEARCH.md:
# BullMQ 5.76.7+ for job queue
# Commander.js 12.x for CLI
# pino 9.x for structured logging
# zod 3.23+ for schema validation
# vitest 2.x for testing
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: write PipelineTypes + JobQueue</name>
  <files>
    src/orchestrator/PipelineTypes.ts
    tests/orchestrator/PipelineTypes.test.ts
  </files>
  <behavior>
    - Test 1: PipelinePhase enum has all 8 phase values (PENDING, NICHE_RESEARCH, CREATION, QUALITY_REVIEW, ADS_SETUP, PUBLISHING, PAUSED_HUMAN_REVIEW, COMPLETE, FAILED)
    - Test 2: PipelineState Zod schema parses valid state object with all fields
    - Test 3: PipelineState rejects state missing required fields (jobId, bookId, phase)
    - Test 4: PipelineError shape includes jobId, agent, error message, timestamp
    - Test 5: JobQueue creates queues for all 7 agent types (niche-hunter, manuscript-gen, cover-designer, listing-copywriter, quality-reviewer, kdp-connector, ads-manager)
    - Test 6: getQueue('manuscript-gen') returns same queue instance on repeated calls (singleton)
  </behavior>
  <action>
    1. Install BullMQ dependency: `npm install bullmq ioredis` (BullMQ 5.76.7+, ioredis 5.x)

    2. Create src/orchestrator/PipelineTypes.ts with:
       - PipelinePhase enum: PENDING | NICHE_RESEARCH | CREATION | QUALITY_REVIEW | ADS_SETUP | PUBLISHING | PAUSED_HUMAN_REVIEW | COMPLETE | FAILED
       - PipelineStatus type: 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE'
       - PipelineError interface: { jobId: string; agent: string; message: string; timestamp: string }
       - Checkpoint interface: { phase: PipelinePhase; completedAt: string; bookId: string }
       - PipelineState interface: { jobId, bookId, phase: PipelinePhase, status: PipelineStatus, startedAt, completedAt?, contextSnapshot: any, errors: PipelineError[], checkpoints: Checkpoint[] }
       - Zod schemas for all above (PipelinePhaseSchema, PipelineStateSchema)
       - AgentType union: 'niche-hunter' | 'manuscript-gen' | 'cover-designer' | 'listing-copywriter' | 'quality-reviewer' | 'kdp-connector' | 'ads-manager'
       - AgentQueueMap: Record<AgentType, Queue> (exported)
       - JOB_DATA interfaces per agent type

    3. Create src/orchestrator/JobQueue.ts with:
       - createAgentQueues(redisConnection): AgentQueueMap — creates one Queue per agent type
       - getQueue(agentType): Queue — singleton accessor
       - DEFAULT_CONCURRENCY per agent type: niche-hunter=5, manuscript-gen=2, cover-designer=3, listing-copywriter=5, quality-reviewer=3, kdp-connector=1, ads-manager=2
       - Uses BullMQ Queue constructor with connection from passed redis Connection object
       - Exports individual queue getters for each agent type
       - Export the AgentQueueMap type
  </action>
  <verify>
    <automated>npx vitest run src/orchestrator/PipelineTypes.test.ts tests/orchestrator/JobQueue.test.ts</automated>
  </verify>
  <done>
    PipelinePhase enum has all 8 states; PipelineState schema validates correctly; JobQueue creates 7 queues as singletons
  </done>
</task>

<task type="auto" tdd="true">
  <name>task 2: write HealthMonitor + worker stubs</name>
  <files>
    src/orchestrator/HealthMonitor.ts
    src/workers/nicheHunter.worker.ts
    src/workers/manuscriptGenerator.worker.ts
    src/workers/coverDesigner.worker.ts
    src/workers/listingCopywriter.worker.ts
    src/workers/qualityReviewer.worker.ts
    src/workers/kdpConnector.worker.ts
    src/workers/adsManager.worker.ts
    tests/orchestrator/HealthMonitor.test.ts
    tests/fixtures/mockQueue.ts
  </files>
  <behavior>
    - Test 1: HealthMonitor.recordSuccess() increments success count for agent
    - Test 2: HealthMonitor.recordFailure() increments failure count; after max retries, routes to DLQ
    - Test 3: 429 rate-limit error triggers pauseForRateLimit() call (queue paused)
    - Test 4: getHealth() returns AgentHealthReport with all agent metrics
    - Test 5: setup() subscribes to Worker completed and failed events
    - Test 6: Each worker stub processes job and returns agent output contract
  </behavior>
  <action>
    1. Create tests/fixtures/mockQueue.ts with:
       - MockWorker class: implements minimal Worker interface (on, process)
       - MockQueue class: implements minimal Queue interface (add, pause, resume)
       - MockJob class: mock job with id, name, data, attemptsMade, opts

    2. Create src/orchestrator/HealthMonitor.ts with:
       - AgentHealthMetrics interface: { successCount, failureCount, lastSuccess?, lastFailure?, avgLatencyMs }
       - AgentHealthReport: Record<AgentType, AgentHealthMetrics>
       - class HealthMonitor:
         - private metrics = new Map&lt;AgentType, AgentHealthMetrics&gt;()
         - private queues = new Map&lt;AgentType, Queue&gt;()
         - setup(workers: Worker[]): void — subscribes to 'completed' and 'failed' on each worker
         - recordSuccess(agentType: AgentType, job: Job): void
         - recordFailure(agentType: AgentType, job: Job, err: Error): void
         - routeToDLQ(job: Job, err: Error): Promise&lt;void&gt; — adds to 'agents:dlq' queue
         - pauseForRateLimit(agentType: AgentType): Promise&lt;void&gt; — pauses queue 30 seconds
         - getHealth(): AgentHealthReport — returns all metrics as plain object
       - Uses pino logger for completed/failed events
       - On failed job with attempts exhausted: call routeToDLQ
       - On error containing '429' or 'rate limit': call pauseForRateLimit
       - Export HealthMonitor class

    3. Create all 7 worker stubs in src/workers/:
       - nicheHunter.worker.ts: new Worker('niche-hunter', nicheHunterProcessor, { connection, concurrency: 5, limiter: { max: 15, duration: 60_000 } })
       - manuscriptGenerator.worker.ts: concurrency 2, limiter 10/min
       - coverDesigner.worker.ts: concurrency 3, limiter 10/min
       - listingCopywriter.worker.ts: concurrency 5, limiter 20/min
       - qualityReviewer.worker.ts: concurrency 3, limiter 15/min
       - kdpConnector.worker.ts: concurrency 1, limiter 5/min
       - adsManager.worker.ts: concurrency 2, limiter 10/min
       - Each worker imports agent class from src/agents/ (stub imports for now — will resolve when agents exist)
       - Each worker passes job.data to agent.execute(), returns result
       - Each worker has HealthMonitor integration

    4. Create src/workers/index.ts that exports all worker setup functions
  </action>
  <verify>
    <automated>npx vitest run src/orchestrator/HealthMonitor.test.ts tests/fixtures/mockQueue.test.ts</automated>
  </verify>
  <done>
    HealthMonitor tracks metrics, routes DLQ, pauses on rate-limit; all 7 worker stubs created with correct concurrency settings
  </done>
</task>

<task type="auto" tdd="true">
  <name>task 3: write CLI commands</name>
  <files>
    src/cli/index.ts
    src/cli/commands/publish.ts
    src/cli/commands/status.ts
    src/cli/commands/resume.ts
    tests/cli/publish.test.ts
    tests/cli/status.test.ts
  </files>
  <behavior>
    - Test 1: `kdp publish --niche journal --count 5` parses niche='journal', count=5, maxParallel=3 (default)
    - Test 2: `kdp publish --niche activity --count 10 --parallel 5` parses parallel=5
    - Test 3: `kdp publish --dry-run` flag is recognized
    - Test 4: `kdp status --job-id abc123` parses job-id
    - Test 5: `kdp resume --job-id abc123` parses job-id
    - Test 6: Missing required --niche or --count returns non-zero exit code with error message
    - Test 7: --help flag outputs help text
  </behavior>
  <action>
    1. Create src/cli/index.ts:
       - Import Command from 'commander'
       - Create root program: name='kdp', description='Amazon KDP automation CLI', version from package.json
       - Register subcommands: publish, status, resume
       - Add global options: --verbose, --log-format (pino|json)
       - program.parse() at bottom
       - Export program for testing

    2. Create src/cli/commands/publish.ts:
       - Command 'publish' with description 'Run the full KDP pipeline for a niche'
       - requiredOption('-n, --niche &lt;type&gt;', 'Book type/niche (e.g., journal, coloring, activity)')
       - requiredOption('-c, --count &lt;number&gt;', 'Number of books to generate', parseInt)
       - option('-p, --parallel &lt;number&gt;', 'Max parallel pipelines', '3')
       - option('--no-review', 'Skip human review checkpoint (auto-approve)')
       - option('--dry-run', 'Validate input without running pipeline')
       - option('--niche-filter &lt;string&gt;', 'Additional niche filter keywords')
       - Action: instantiates MasterOrchestrator (import from orchestrator, will be implemented in plan 08-02), calls batchPublish()
       - For now: validate inputs, log the intended call, exit(0) if --dry-run
       - Error handling: catch errors, log with pino, exit(1)

    3. Create src/cli/commands/status.ts:
       - Command 'status' with description 'Check pipeline status'
       - requiredOption('-j, --job-id &lt;id&gt;', 'Job ID to check')
       - option('--json', 'Output as JSON for scripting')
       - Action: loads CheckpointManager (import, plan 08-02), fetches state, formats output
       - For now: check if sessions/${jobId}.checkpoint.json exists, output mock status

    4. Create src/cli/commands/resume.ts:
       - Command 'resume' with description 'Resume a paused or failed pipeline'
       - requiredOption('-j, --job-id &lt;id&gt;', 'Job ID to resume')
       - option('--from-phase &lt;phase&gt;', 'Force resume from specific phase')
       - Action: instantiates MasterOrchestrator, calls resume()

    5. Add 'typecheck' script to package.json: 'tsc --noEmit'
    6. Add 'dev' script: 'tsx src/cli/index.ts'
  </action>
  <verify>
    <automated>npx vitest run tests/cli/publish.test.ts tests/cli/status.test.ts && npx tsc --noEmit</automated>
  </verify>
  <done>
    CLI accepts all required commands and options; publish validates inputs; status and resume commands exist
  </done>
</task>

</tasks>

<verification>
- `npm install bullmq ioredis` succeeds and bullmq 5.76+ in package.json
- `npx vitest run src/orchestrator tests/cli` passes all tests (12+ tests across 3 test files)
- `npx tsc --noEmit` compiles without errors
- `node --help` shows kdp command structure (via tsx src/cli/index.ts --help)
</verification>

<success_criteria>
- ORD-01 covered: PipelineTypes defines correct phase sequencing (NICHE_RESEARCH → CREATION → QUALITY_REVIEW → ADS_SETUP → PUBLISHING)
- ORD-02 covered: JobQueue creates per-agent queues enabling controlled parallelism
- ORD-03 covered: HealthMonitor tracks metrics, DLQ routing, and rate-limit pause logic
- ORD-05 covered: CLI publish/status/resume subcommands with correct argument parsing
- All tests GREEN before implementation proceeds
</success_criteria>

<output>
After completion, create `.planning/phases/08-master-orchestrator/08-master-orchestrator-01-SUMMARY.md`
</output>
