---
phase: 08-master-orchestrator
plan: 02
type: tdd
wave: 2
depends_on:
  - 08-01
files_modified:
  - src/orchestrator/CheckpointManager.ts
  - src/orchestrator/MasterOrchestrator.ts
  - src/orchestrator/PipelineExecutor.ts
  - tests/orchestrator/CheckpointManager.test.ts
  - tests/orchestrator/MasterOrchestrator.test.ts
  - tests/orchestrator/PipelineExecutor.test.ts
  - tests/fixtures/checkpointFixtures.ts
autonomous: true
requirements:
  - ORD-04
must_haves:
  truths:
    - "Pipeline state persists to disk after each phase completion (atomic JSON write)"
    - "Interrupted pipeline can resume from last successful phase via job ID"
    - "CheckpointManager handles partial writes via temp file + rename (atomic)"
    - "MasterOrchestrator uses FlowProducer to create parent-child job dependencies"
  artifacts:
    - path: src/orchestrator/CheckpointManager.ts
      provides: State persistence, atomic writes, resume logic
      exports: CheckpointManager class
      min_lines: 100
    - path: src/orchestrator/MasterOrchestrator.ts
      provides: FlowProducer orchestration, batch pipeline execution
      exports: MasterOrchestrator class, batchPublish, resume
      min_lines: 120
    - path: src/orchestrator/PipelineExecutor.ts
      provides: Single pipeline execution with phase transitions
      exports: PipelineExecutor class
      min_lines: 80
    - path: tests/fixtures/checkpointFixtures.ts
      provides: Mock checkpoint data for testing
  key_links:
    - from: src/cli/commands/publish.ts
      to: src/orchestrator/MasterOrchestrator.ts
      via: import MasterOrchestrator, call batchPublish
      pattern: new MasterOrchestrator.*batchPublish
    - from: src/cli/commands/resume.ts
      to: src/orchestrator/CheckpointManager.ts
      via: import CheckpointManager, call load()
      pattern: new CheckpointManager.*load
    - from: src/orchestrator/MasterOrchestrator.ts
      to: src/orchestrator/CheckpointManager.ts
      via: composition, saves state after each phase
      pattern: this.checkpointManager.save
    - from: src/orchestrator/MasterOrchestrator.ts
      to: src/orchestrator/JobQueue.ts
      via: FlowProducer.add()
      pattern: flowProducer.add.*FlowJob
---

<objective>
Implement checkpoint/restore capability (ORD-04) and wire the MasterOrchestrator to complete the pipeline. This plan delivers CheckpointManager with atomic JSON persistence, MasterOrchestrator with BullMQ FlowProducer for parent-child job dependencies, and PipelineExecutor for single-book pipeline execution.
</objective>

<execution_context>
@$HOME/.config/opencode/get-shit-done/workflows/execute-plan.md
@$HOME/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@D:\Code\AmazonKDP\package.json
@D:\Code\AmazonKDP\.planning\phases\08-master-orchestrator\08-master-orchestrator-01-PLAN.md
@D:\Code\AmazonKDP\.planning\phases\08-master-orchestrator\08-master-orchestrator-RESEARCH.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: write CheckpointManager</name>
  <files>
    src/orchestrator/CheckpointManager.ts
    tests/orchestrator/CheckpointManager.test.ts
    tests/fixtures/checkpointFixtures.ts
  </files>
  <behavior>
    - Test 1: save() writes valid JSON to sessions/${jobId}.checkpoint.json
    - Test 2: save() uses atomic write (temp file + rename) - no partial state on crash
    - Test 3: load() returns PipelineState matching the saved state
    - Test 4: load() returns null for non-existent job ID
    - Test 5: listJobs() returns all job IDs from sessions directory
    - Test 6: delete() removes checkpoint file and returns true; returns false if not found
    - Test 7: getLatestCheckpoint() returns most recent checkpoint by modified date
  </behavior>
  <action>
    1. Create tests/fixtures/checkpointFixtures.ts with:
       - mockPipelineState(): generates valid PipelineState object
       - mockCheckpointFile(): creates temp checkpoint JSON file structure
       - mockJobId: consistent test job ID 'test-job-123'

    2. Create src/orchestrator/CheckpointManager.ts:
       - Constructor: takes basePath (default: './sessions')
       - save(jobId: string, state: PipelineState): Promise<void>:
         - Create temp file: ${jobId}.checkpoint.tmp
         - Write JSON.stringify(state, null, 2)
         - fs.rename(tempPath, finalPath) — atomic on POSIX, handle on Windows
         - Log save action with pino
       - load(jobId: string): Promise<PipelineState | null>:
         - Read ${jobId}.checkpoint.json
         - Parse and validate with PipelineStateSchema
         - Return null if file doesn't exist
       - listJobs(): Promise<string[]>:
         - glob('*.checkpoint.json') in sessions dir
         - Extract job IDs from filenames
       - delete(jobId: string): Promise<boolean>:
         - Remove file, return true if existed, false if not
       - getLatestCheckpoint(): Promise<{jobId: string; state: PipelineState} | null>:
         - Sort all checkpoints by modified time, return most recent
       - Export CheckpointManager class
       - Ensure all methods are async and handle filesystem errors gracefully
  </action>
  <verify>
    <automated>npx vitest run tests/orchestrator/CheckpointManager.test.ts</automated>
  </verify>
  <done>
    CheckpointManager saves/loads pipeline state atomically; listJobs and delete work; atomic write pattern prevents partial state files
  </done>
</task>

<task type="auto" tdd="true">
  <name>task 2: write MasterOrchestrator + PipelineExecutor</name>
  <files>
    src/orchestrator/MasterOrchestrator.ts
    src/orchestrator/PipelineExecutor.ts
    tests/orchestrator/MasterOrchestrator.test.ts
    tests/orchestrator/PipelineExecutor.test.ts
  </files>
  <behavior>
    - Test 1: batchPublish(niche, count, options) creates FlowProducer job tree
    - Test 2: FlowProducer jobs have correct parent-child dependencies (niche→manuscript→cover+listing→review→publish)
    - Test 3: resume(jobId) loads checkpoint and continues from saved phase
    - Test 4: resume() skips completed phases, starts from last incomplete phase
    - Test 5: PipelineExecutor.executeSingle(jobId, niche) runs one book through all phases
    - Test 6: PipelineExecutor handles phase transition (e.g., manuscript→cover) correctly
    - Test 7: PipelineExecutor records checkpoint after each phase completion
  </behavior>
  <action>
    1. Create src/orchestrator/PipelineExecutor.ts:
       - Constructor: takes jobQueue, checkpointManager, healthMonitor
       - executeSingle(jobId: string, niche: string): Promise<PipelineResult>:
         - Initialize state: jobId, bookId, phase: PENDING, status: RUNNING
         - For each phase in order:
           - Call appropriate agent (via job queue)
           - On success: save checkpoint with completed phase, update state
           - On failure: record error, set status FAILED, return early
         - Return final PipelineResult with all output
       - executePhase(phase, state, context): Promise<AgentOutput>:
         - Switch on phase type, return appropriate agent result
         - Agents: NICHE_RESEARCH → NicheHunter, CREATION → ManuscriptGenerator, etc.
       - Export PipelineExecutor class

    2. Create src/orchestrator/MasterOrchestrator.ts:
       - Constructor: takes jobQueue (AgentQueueMap), checkpointManager, healthMonitor
       - batchPublish(niche: string, count: number, options?: BatchOptions):
         - Import FlowProducer from bullmq
         - For i = 1 to count:
           - Create FlowJob for niche-hunter (parent)
           - Create FlowJob for manuscript-gen (depends on niche-hunter)
           - Create FlowJob for cover-designer + listing-copywriter (parallel depends on manuscript)
           - Create FlowJob for quality-reviewer (depends on parallel cover+listing)
           - Create FlowJob for kdp-connector + ads-manager (depends on review)
         - Call flowProducer.add(flow) to register entire tree
         - Return job IDs array
       - resume(jobId: string, options?: ResumeOptions):
         - Load checkpoint via checkpointManager.load(jobId)
         - If no checkpoint, throw error 'No checkpoint found for job'
         - Determine resume phase: find first incomplete phase in sequence
         - Call PipelineExecutor.executeSingle() from resume phase
       - getStatus(jobId: string): Promise<PipelineStatusResult>:
         - Load checkpoint, format current phase and progress percentage
       - Export MasterOrchestrator class, BatchOptions interface, ResumeOptions interface

    3. Ensure FlowProducer dependencies are set correctly:
       - NicheHunter parent
       - ManuscriptGen child of NicheHunter
       - CoverDesigner + ListingCopywriter children of ManuscriptGen (parallel)
       - QualityReviewer child of CoverDesigner+ListingCopywriter
       - KdpConnector + AdsManager children of QualityReviewer (parallel)
  </action>
  <verify>
    <automated>npx vitest run tests/orchestrator/MasterOrchestrator.test.ts tests/orchestrator/PipelineExecutor.test.ts</automated>
  </verify>
  <done>
    MasterOrchestrator uses FlowProducer for job trees; batchPublish creates all dependencies; resume loads checkpoint and continues from correct phase
  </done>
</task>

<task type="auto" tdd="true">
  <name>task 3: integration test for full pipeline</name>
  <files>
    tests/orchestrator/integration.test.ts
    src/orchestrator/index.ts
  </files>
  <behavior>
    - Test 1: Full pipeline end-to-end: niche → manuscript → cover → listing → review → publish
    - Test 2: Checkpoint saved after each phase (verify files created)
    - Test 3: Resume from mid-pipeline (simulate crash after manuscript) continues correctly
    - Test 4: Failed phase retries up to max attempts, then marks job FAILED
    - Test 5: Batch publish with count=3 creates 3 independent job trees
  </behavior>
  <action>
    1. Create src/orchestrator/index.ts:
       - Export all orchestrator classes: CheckpointManager, MasterOrchestrator, PipelineExecutor
       - Export PipelineTypes: PipelinePhase, PipelineState, etc.
       - Export JobQueue helpers

    2. Create tests/orchestrator/integration.test.ts:
       - Use mock Redis (ioredis-mock or BullMQ test utils)
       - Test full pipeline execution with mocked agent outputs
       - Verify checkpoint files created after each phase
       - Simulate crash: stop execution mid-way, call resume(), verify it continues
       - Test retry logic: mock agent to fail 2 times, succeed on 3rd
       - Test batch publish: create 3 jobs, verify 3 independent FlowJob trees

    3. Ensure integration tests use the real CheckpointManager (with temp directories)
       - Clean up temp directories in afterEach
  </action>
  <verify>
    <automated>npx vitest run tests/orchestrator/integration.test.ts</automated>
  </verify>
  <done>
    Integration tests verify full pipeline, checkpoint persistence, resume capability, retry logic, and batch parallelism
  </done>
</task>

</tasks>

<verification>
- `npx vitest run tests/orchestrator/CheckpointManager.test.ts` passes (7 tests)
- `npx vitest run tests/orchestrator/MasterOrchestrator.test.ts` passes (7 tests)
- `npx vitest run tests/orchestrator/integration.test.ts` passes (5 tests)
- `npx tsc --noEmit` compiles without errors
- All exported classes match the interface contracts from 08-01
</verification>

<success_criteria>
- ORD-04 covered: CheckpointManager with atomic JSON writes, resume loads checkpoint and continues from correct phase
- MasterOrchestrator wired to CLI: publish/status/resume commands now call real orchestrator (not stubs)
- FlowProducer job trees created correctly with parent-child dependencies
- All 5 requirements (ORD-01 through ORD-05) now have implementation tasks
</success_criteria>

<output>
After completion, create `.planning/phases/08-master-orchestrator/08-master-orchestrator-02-SUMMARY.md`
</output>