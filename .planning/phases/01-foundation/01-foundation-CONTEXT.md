# Phase 1: Foundation — Context

**Gathered:** 2026-05-11
**Status:** Ready for planning
**Source:** Research synthesis from existing research docs

<domain>
## Phase Boundary

Phase 1 delivers the shared infrastructure layer that ALL subsequent phases depend on. Every agent, every workflow, and every operator interaction flows through this foundation. Nothing downstream can be built until this is complete.

## Core Deliverables

1. **BaseAgent** — Abstract base class with typed input/output contracts, init → run → cleanup lifecycle
2. **GroqClient** — Token-aware rate limiting wrapper (30 RPM / 6K TPM), automatic retry with exponential backoff
3. **WorkflowEngine** — Deterministic state machine with phase sequencing, dependency resolution, checkpoint/restore
4. **CLI** — `kdp` command with subcommands for running agents, running full pipeline, status
5. **ProductContext** — Blackboard pattern for shared agent state with read/write isolation
6. **Logging** — Structured logging framework with pino

## Architecture Constraint

Code-driven WorkflowEngine (NOT LLM-driven orchestration). This is the foundational decision — the orchestrator is a deterministic state machine, not an AI agent. Groq is used only for LLM tasks within agents.

</domain>

<decisions>
## Implementation Decisions

### Stack (Locked from PROJECT.md)
- Node.js 22 LTS + TypeScript 5.7+
- Groq AI via `groq-sdk` 1.1.2+
- BullMQ 5.76+ for job queue (future phases)
- PDFKit 0.18+ for PDF generation (Phase 3+)
- Playwright 1.52+ for browser automation (Phase 6+)

### Agent Architecture (Locked from ARCHITECTURE.md)
- All agents extend BaseAgent abstract class
- Agent → GroqClient → Groq API (one-way dependency)
- Agent → ProductContext (read/write via context.commit())
- WorkflowEngine → agents (orchestration, calls agent.execute())

### ProductContext Pattern (Locked)
- Shared blackboard, NOT direct agent-to-agent communication
- Orchestrator controls write access per phase
- Agents receive read-only view of context

### Logging (Locked)
- Use pino for structured logging
- JSON lines format for log aggregation
- Log levels: error, warn, info, debug

### Rate Limiting (Locked from PITFALLS.md)
- GroqClient MUST read `x-ratelimit-remaining-tokens` header from every response
- Pace requests accordingly — do NOT rely on retry-after alone
- Implement token bucket algorithm

### NOT Using
- LangChain/LangGraph — too heavy, couples to model abstractions
- Puppeteer — maintenance mode since 2025
- jsPDF for production PDFs — not KDP-compliant (font embedding, DPI issues)
- Bull (not BullMQ) — maintenance mode

### OpenCode's Discretion
- TypeScript strict mode config (can enable progressively)
- CLI framework choice (Commander.js vs cac vs meow)
- Directory structure within src/ (flat vs deep nesting)
- Test framework choice (vitest vs ava vs node:test)

</decisions>

<specifics>
## Specific Ideas from Research

### BaseAgent Interface (from ARCHITECTURE.md)
```typescript
abstract class BaseAgent<TInput, TOutput> {
  abstract name: string;
  abstract systemPrompt: string;
  abstract outputSchema: z.ZodType<TOutput>;

  async execute(input: TInput): Promise<TOutput>;
  async init(context: ProductContext): Promise<void>;
  async cleanup(): Promise<void>;
}
```

### GroqClient Rate Limiting (from PITFALLS.md)
- Read `x-ratelimit-remaining-tokens` from response headers
- Read `x-ratelimit-reset-tokens` for precise backoff timing
- Implement token-aware scheduler (not just retry-after)
- Groq rate limits: Llama 3.1 8B: 30 RPM, 6K TPM; Llama 3.3 70B: 30 RPM, 12K TPM

### WorkflowEngine States (from ARCHITECTURE.md)
```typescript
type PipelineStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETE';
```

### CLI Commands (from ROADMAP.md)
- `kdp` — show all available commands
- `kdp run <agent>` — run single agent
- `kdp pipeline` — run full pipeline
- `kdp status` — check pipeline status

### Project Structure (from ARCHITECTURE.md)
```
src/
├── agents/
│   ├── BaseAgent.ts
│   └── agent-registry.ts
├── shared/
│   ├── llm/
│   │   └── GroqClient.ts
│   ├── state/
│   │   └── ProductContext.ts
│   └── types/
│       ├── agent-types.ts
│       └── book-types.ts
├── orchestrator/
│   └── WorkflowEngine.ts
├── cli/
│   └── index.ts
└── index.ts
```

</specifics>

<deferred>
## Deferred Ideas

None — all Phase 1 items are essential. No deferred items for foundation.

</deferred>

---

*Phase: 01-foundation*
*Context gathered: 2026-05-11 from research synthesis*
