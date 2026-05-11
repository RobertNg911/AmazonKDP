# Phase 8 VALIDATION.md — Master Orchestrator

**Phase:** 08-master-orchestrator  
**Requirements:** ORD-01, ORD-02, ORD-03, ORD-04, ORD-05  
**Verification Date:** 2026-05-11

---

## Overview

This document maps each ORD requirement to its validation approach, test artifacts, and success criteria. It serves as the validation gate for Phase 8 execution.

---

## Requirement Coverage Matrix

| Requirement | Description | Validation Approach | Test Artifacts |
|-------------|-------------|---------------------|----------------|
| ORD-01 | Sequential single-book pipeline | Integration test verifies flow: Niche→Manuscript→Cover→Listing→Review→Publish | `tests/orchestrator/integration.test.ts` |
| ORD-02 | BullMQ batch pipeline for multi-book parallel | Unit test verifies FlowProducer job tree creation for count=3 | `tests/orchestrator/MasterOrchestrator.test.ts` |
| ORD-03 | Agent health monitoring & retry logic | Unit test verifies HealthMonitor records success/failure, routes to DLQ | `tests/orchestrator/HealthMonitor.test.ts` |
| ORD-04 | State persistence & resume capability | Unit tests verify atomic save/load, resume from checkpoint, skip completed phases | `tests/orchestrator/CheckpointManager.test.ts` |
| ORD-05 | CLI command: `kdp publish --niche "journal" --count 5` | Unit tests verify argument parsing for publish, status, resume commands | `tests/cli/publish.test.ts`, `tests/cli/status.test.ts` |

---

## Validation Architecture

### Wave 0 Artifacts (Test Files)

All test files should be created **before** implementation (TDD RED phase):

```yaml
tests/orchestrator/PipelineTypes.test.ts     # Wave 0 ✅ (in 08-01)
tests/orchestrator/JobQueue.test.ts          # Wave 0 ✅ (in 08-01)
tests/orchestrator/HealthMonitor.test.ts     # Wave 0 ✅ (in 08-01)
tests/fixtures/mockQueue.ts                   # Wave 0 ✅ (in 08-01)
tests/cli/publish.test.ts                    # Wave 0 ✅ (in 08-01)
tests/cli/status.test.ts                     # Wave 0 ✅ (in 08-01)
tests/orchestrator/CheckpointManager.test.ts # Wave 0 ❌ (created in 08-02 task 1)
tests/orchestrator/MasterOrchestrator.test.ts # Wave 0 ❌ (created in 08-02 task 2)
tests/orchestrator/PipelineExecutor.test.ts  # Wave 0 ❌ (created in 08-02 task 2)
tests/fixtures/checkpointFixtures.ts         # Wave 0 ❌ (created in 08-02 task 1)
tests/orchestrator/integration.test.ts       # Wave 0 ❌ (created in 08-02 task 3)
```

### Test Execution Order

```bash
# Phase 08-01 tests (Wave 1 execution)
npx vitest run tests/orchestrator/PipelineTypes.test.ts
npx vitest run tests/orchestrator/JobQueue.test.ts
npx vitest run tests/orchestrator/HealthMonitor.test.ts
npx vitest run tests/cli/publish.test.ts

# Phase 08-02 tests (Wave 2 execution)
npx vitest run tests/orchestrator/CheckpointManager.test.ts
npx vitest run tests/orchestrator/MasterOrchestrator.test.ts
npx vitest run tests/orchestrator/PipelineExecutor.test.ts
npx vitest run tests/orchestrator/integration.test.ts
```

---

## Validation Criteria by Requirement

### ORD-01: Sequential Single-Book Pipeline

**Truth:** "User runs `kdp publish --niche "journal" --count 5` and 5 complete books are researched, generated, reviewed, and published end-to-end"

**Validation Approach:**
- Integration test executes full pipeline with mocked agents
- Verifies job IDs created in correct order
- Verifies phase transitions: PENDING → NICHE_RESEARCH → CREATION → QUALITY_REVIEW → PUBLISHING → COMPLETE
- Verifies all 7 agents are invoked

**Success Criteria:**
- [ ] Integration test passes
- [ ] Pipeline state transitions correctly through all phases
- [ ] No phase is skipped or reordered

---

### ORD-02: BullMQ Batch Pipeline for Multi-Book Parallel

**Truth:** "Batch pipeline can process multiple niches concurrently with isolated ProductContext instances per book"

**Validation Approach:**
- Unit test calls `batchPublish(niche, count=3)` 
- Verifies FlowProducer creates 3 independent job trees
- Verifies each tree has correct parent-child dependencies

**Success Criteria:**
- [ ] MasterOrchestrator.batchPublish() creates 3 FlowJob objects
- [ ] Each FlowJob has correct dependsOn configuration
- [ ] Job IDs are unique per book

---

### ORD-03: Agent Health Monitoring & Retry Logic

**Truth:** "If any agent fails, pipeline retries with health monitoring and produces clear error output identifying the failure point"

**Validation Approach:**
- Unit test mocks failed job, verifies retry count increments
- Unit test mocks exhausted retries, verifies DLQ routing
- Unit test mocks 429 error, verifies queue pause

**Success Criteria:**
- [ ] HealthMonitor.recordFailure() increments failure count
- [ ] After max retries, job routes to 'agents:dlq' queue
- [ ] 429 error triggers pauseForRateLimit() (30 second pause)

---

### ORD-04: State Persistence & Resume Capability

**Truth:** "Pipeline can resume from the last successful step after interruption (state persistence to disk)"

**Validation Approach:**
- Unit test: save checkpoint → load checkpoint → verify equality
- Unit test: atomic write verification (temp file renamed to final)
- Unit test: resume from phase 3 (manuscript complete), verify skips to phase 4 (cover)
- Integration test: simulate crash mid-pipeline, call resume(), verify continuation

**Success Criteria:**
- [ ] CheckpointManager.save() writes valid JSON atomically
- [ ] CheckpointManager.load() returns exact saved state
- [ ] Resume skips completed phases, starts from first incomplete
- [ ] Resume continues without re-running completed agents

---

### ORD-05: CLI Command

**Truth:** "CLI `kdp publish --niche "journal" --count 5` parses arguments and routes to orchestrator"

**Validation Approach:**
- Unit test parses `kdp publish --niche journal --count 5` → {niche: 'journal', count: 5}
- Unit test parses `kdp publish --niche activity --count 10 --parallel 5` → {niche: 'activity', count: 10, parallel: 5}
- Unit test verifies missing --niche or --count returns exit code 1
- Unit test verifies `kdp status --job-id abc123` parses job-id

**Success Criteria:**
- [ ] All CLI argument parsing tests pass
- [ ] publish command instantiates MasterOrchestrator and calls batchPublish
- [ ] status command loads checkpoint and outputs formatted status
- [ ] resume command loads checkpoint and calls resume()

---

## Validation Gate Criteria

Before Phase 8 execution proceeds, all of the following must be true:

### Phase 08-01 Validation
- [ ] PipelineTypes.test.ts passes (6+ tests)
- [ ] JobQueue.test.ts passes (6+ tests)
- [ ] HealthMonitor.test.ts passes (6+ tests)
- [ ] publish.test.ts passes (7+ tests)
- [ ] status.test.ts passes (5+ tests)
- [ ] npx tsc --noEmit succeeds

### Phase 08-02 Validation
- [ ] CheckpointManager.test.ts passes (7 tests)
- [ ] MasterOrchestrator.test.ts passes (7 tests)
- [ ] PipelineExecutor.test.ts passes (6 tests)
- [ ] integration.test.ts passes (5 tests)
- [ ] npx tsc --noEmit succeeds

### Cross-Phase Validation
- [ ] All exported classes from orchestrator/index.ts match interface contracts
- [ ] CLI commands are wired to real MasterOrchestrator (not stubs)
- [ ] CheckpointManager is used by MasterOrchestrator after each phase
- [ ] FlowProducer job trees have correct parent-child dependencies

---

## Test Coverage Requirements

Minimum test counts per plan:

| Plan | Test File | Min Tests |
|------|-----------|-----------|
| 08-01 | PipelineTypes.test.ts | 6 |
| 08-01 | JobQueue.test.ts | 6 |
| 08-01 | HealthMonitor.test.ts | 6 |
| 08-01 | publish.test.ts | 7 |
| 08-01 | status.test.ts | 5 |
| 08-02 | CheckpointManager.test.ts | 7 |
| 08-02 | MasterOrchestrator.test.ts | 7 |
| 08-02 | PipelineExecutor.test.ts | 6 |
| 08-02 | integration.test.ts | 5 |

**Total: 50+ tests across Phase 8**

---

## Notes

- Mock fixtures (mockQueue.ts, checkpointFixtures.ts) enable unit testing without Redis
- Integration tests use ioredis-mock or BullMQ test utilities for Redis mocking
- All tests must be runnable via `npx vitest run` without external dependencies
- TypeScript compilation must pass without errors for all source files