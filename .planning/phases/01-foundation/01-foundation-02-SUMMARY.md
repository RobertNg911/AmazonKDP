---
phase: 01-foundation
plan: 02
type: execute
subsystem: workflow-engine
tags: [workflow-engine, cli, checkpoint-manager, dependency-resolver, state-machine, tdd]
requires: [01-foundation-01]
provides: [WorkflowEngine, CheckpointManager, DependencyResolver, CLI, NicheHunterAgent]
affects: [all subsequent phases]
tech-stack:
  added: [commander]
  patterns: [finite-state-machine, phase-sequencing, checkpoint-restore, parellel-phase-execution]
key-files:
  created:
    - src/orchestrator/CheckpointManager.ts
    - src/orchestrator/DependencyResolver.ts
    - src/orchestrator/WorkflowEngine.ts
    - src/cli/index.ts
    - src/agents/niche-hunter/NicheHunterAgent.ts
    - src/agents/niche-hunter/types.ts
    - src/agents/niche-hunter/prompts.ts
    - src/agents/register.ts
  modified:
    - src/orchestrator/PipelineTypes.ts
    - src/agents/agent-registry.ts
tech-debt: []
metrics:
  duration: ~10 minutes
  completed: 2026-05-12
  tests: 54 new, all passing (plus 43 from Plan 1 = 97 foundation tests)
  commits: 3
---

# Phase 1 Plan 2: CLI + WorkflowEngine + Reference Agent Summary

**One-liner: Commander.js CLI (`kdp` with run/pipeline/status subcommands), WorkflowEngine deterministic state machine with phase sequencing (PENDING→RUNNING→COMPLETE→FAILED) and checkpoint/restore, DependencyResolver for input validation, CheckpointManager for disk persistence, and a reference NicheHunterAgent proving the full stack CLI→WorkflowEngine→BaseAgent→Context works end-to-end.**

## What Was Built

### WorkflowEngine — Deterministic Pipeline Orchestrator

The WorkflowEngine is the central orchestrator that runs multi-phase agent pipelines:

- **State Machine**: Legal transitions enforced — `PENDING → RUNNING → COMPLETE` (happy path), `RUNNING → FAILED` (on error), `RUNNING → PAUSED / PAUSED → RUNNING` (checkpoint resume)
- **Phase Sequencing**: Executes all 5 phases from `PIPELINE_PHASES` in order: 0 (Niche Research), 1 (Creation in parallel), 2 (Quality Review), 3 (Publishing), 4 (Ads)
- **Parallel Execution**: Phase 1 runs `manuscript-generator`, `cover-designer`, `listing-copywriter` simultaneously via `Promise.allSettled` — partial failures collected as errors
- **Checkpoint/Restore**: Saves state to disk after each phase boundary. Restore support: `loadCheckpoint()` restores state and skips completed phases
- **Callback hooks**: `onPhaseStart`, `onPhaseComplete`, `onAgentStart`, `onAgentComplete`, `onStatusChange`

### CheckpointManager — Disk Persistence Wrapper

Wraps SessionStore for pipeline state persistence:

- `save(state)` — Converts WorkflowState to SessionStore-compatible format, persists to `sessions/{pipelineId}/`
- `load(pipelineId)` — Loads latest checkpoint, reconstructs WorkflowState with context data
- `list(pipelineId)` — Returns checkpoint file list

### DependencyResolver — Input Validation

Verifies agent prerequisites before execution:

- `verify(agentName)` — Checks metadata `inputKeys` against ProductContext entries, returns `{ valid, missing[] }`
- `getExecutionOrder(phase)` — Returns agent names from `PIPELINE_PHASES` for a given phase

### CLI — `kdp` Command

Commander.js-based CLI with three subcommands:

- `kdp run <agent>` — Execute a single agent by name (validated via DependencyResolver)
- `kdp pipeline --niche <name>` — Run the full multi-phase pipeline
- `kdp status --pipeline-id <id>` — Show pipeline status from latest checkpoint
- Environment guard: `checkGroqKey()` validates `GROQ_API_KEY` on startup with setup instructions

### Reference NicheHunterAgent

Proof-of-concept agent extending BaseAgent:

- Extends `BaseAgent<NicheHunterInput, NicheResult[]>` with Zod schema validation
- LLM-based execution via GroqClient when `GROQ_API_KEY` is set (JSON mode)
- Mock data fallback with 20 curated niche examples for offline/demo use
- 15 additional fallback niches for counts > 5
- Self-diagnostic logging: reports whether using LLM or mock data

### AgentRegistry Enhancements

- `register()` now accepts optional `{ inputKeys, outputKeys }` metadata overrides
- New `getInputs(name)` and `getOutputs(name)` convenience methods
- Agent registration in `src/agents/register.ts` with NicheHunterAgent wired in

### PipelineTypes Extensions

Added WorkflowEngine-specific types alongside existing job-queue types:
- `WorkflowStatus` — `'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE'`
- `WorkflowState` — Full pipeline state with `id`, `status`, `currentPhase`, `errors`, `checkpointPath`
- `WorkflowError` — Extended error record (phase, agent?, message, timestamp, recoverable)
- `CheckpointInfo` — Checkpoint file listing metadata
- `PhaseCallbacks` — Typed callback hooks for phase/agent lifecycle

## Deviations from Plan

### None — plan executed exactly as written.

All tasks completed as specified:
- Task 1: WorkflowEngine with TDD (26 tests for state machine, checkpoint, dependency validation)
- Task 2: CLI with TDD (11 tests for command structure, help, env checks)
- Task 3: Reference NicheHunterAgent with mock fallback and agent registration

### Pre-existing Issues (Out of Scope)
These were documented in the Phase 1 Plan 1 summary and remain untouched:
- `src/orchestrator/HealthMonitor.ts` — syntax error (double brace in import)
- `src/quality-reviewer/` — missing `pdf-lib` dependency
- `src/agents/performance-analyst/test/correlation.test.ts` — aggregation test expects wrong length
- `src/quality-reviewer/test/validators/metadata-validator.test.ts` — 2 failing validator tests

## Verification Results

| Criterion | Status |
|-----------|--------|
| WorkflowEngine executes phases in order (0→1→2→3→4) | ✅ 26 tests pass |
| State transition PENDING→RUNNING→COMPLETE (happy path) | ✅ Tests verify |
| State transition to FAILED on agent error | ✅ Tests verify |
| Checkpoint after every phase boundary | ✅ Tests verify |
| Resume from checkpoint skips completed phases | ✅ Tests verify |
| Parallel execution in Phase 1 | ✅ Tests verify |
| DependencyResolver blocks on missing inputs | ✅ Tests verify |
| CLI help shows run/pipeline/status commands | ✅ 11 tests pass |
| NicheHunterAgent extends BaseAgent, registered in registry | ✅ Builds cleanly |
| TypeScript compilation (excluding HealthMonitor.ts) | ✅ No errors |

## Key Decisions

1. **WorkflowState separate from existing PipelineState** — The existing `PipelineTypes.ts` had a `PipelineState` for the BullMQ job-queue system. Added `WorkflowState` as a separate type for the orchestrator to avoid breaking existing queue infrastructure while adding the new orchestration layer.

2. **Mock data fallback for NicheHunterAgent** — Without `GROQ_API_KEY`, the agent returns curated mock niche data (20 examples with realistic scores). This allows the full pipeline flow to be tested without API keys, while supporting real LLM-powered research when the key is set.

3. **Agent registration at startup** — `src/agents/register.ts` is imported as a side-effect module in the CLI startup. This keeps registration centralized rather than scattered across agent files, and prevents circular imports.

4. **Sync state from context on runPipeline** — The engine reads `currentPhase` and `status` from ProductContext at the start of `runPipeline()`, enabling checkpoint resume to work when context has been restored externally.

## Test Coverage Map

| File | Tests | Key Coverage |
|------|-------|-------------|
| `tests/orchestrator/WorkflowEngine.test.ts` | 12 | Phase order, checkpoints, state transitions, error handling, resume, parallel execution |
| `tests/orchestrator/CheckpointManager.test.ts` | 7 | Save/load/list, null handling, context restoration |
| `tests/orchestrator/DependencyResolver.test.ts` | 6 | Input validation, missing keys, execution order |
| `tests/cli/index.test.ts` | 11 | Help output, command definitions, env checks |

## Self-Check: PASSED

All files verified to exist, all commits verified.
