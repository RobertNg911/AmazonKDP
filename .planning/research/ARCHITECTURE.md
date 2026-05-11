# Architecture Research

**Domain:** Amazon KDP Low-Content Automation (Journals, Coloring Books, Activity Books)
**Researched:** 2026-05-11
**Confidence:** HIGH

## Standard Architecture

### System Overview

The system uses a **Hybrid Multi-Agent Orchestration** pattern — the dominant pattern in production multi-agent systems (Anthropic, Azure, Coverge, Snapsonic all converge on this). The Master Orchestrator is **code-driven for workflow control** (deterministic phase sequencing), with **LLM-driven execution at the task level** (each agent uses Groq AI for its specialized work).

Research shows this is the correct split: code-driven orchestration gives debuggability and reliability; LLM-driven agents give flexibility where it matters (Anthropic's 2025 guide, confirmed by Microsoft's Azure Architecture Center Feb 2026).

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PRESENTATION / CLI LAYER                             │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │            CLI Interface (Commander.js / Inquirer)                     │  │
│  │  Commands: publish, research, review, status, config, analytics       │  │
│  └──────────────────────────┬────────────────────────────────────────────┘  │
│                              │                                              │
├──────────────────────────────┴──────────────────────────────────────────────┤
│                        MASTER ORCHESTRATOR LAYER                             │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    WorkflowEngine (Code-Driven)                       │   │
│  │  • Phase sequencer — determines WHICH phase runs next                │   │
│  │  • Dependency resolver — starts agents only when inputs ready        │   │
│  │  • State machine — tracks pipeline RUNNING/PAUSED/FAILED/COMPLETE    │   │
│  │  • Checkpoint manager — saves progress every phase boundary          │   │
│  └──────┬──────────────────────────────────────────────────┬────────────┘   │
│         │                                                  │                │
│  ┌──────┴──────────────────────────────────────────────────┴────────────┐  │
│  │                   Shared Blackboard (In-Memory + JSON)                │  │
│  │  • ProductContext — accumulates all agent outputs as book is built    │  │
│  │  • AgentRegistry — which agents exist, their status, inputs/outputs  │  │
│  │  • PipelineLog — full audit trail of every agent execution           │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                          AGENT EXECUTION LAYER                                │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    Agent Runtime (BaseAgent Class)                    │   │
│  │  • System prompt injection from agent definitions                    │   │
│  │  • Groq API interaction (OpenAI-compatible)                          │   │
│  │  • Tool execution (file I/O, image gen, PDF gen)                     │   │
│  │  • Structured output parsing (JSON mode)                             │   │
│  └───┬───────┬───────┬───────┬───────┬───────┬───────┬───────┬───────┬───┘   │
│      │       │       │       │       │       │       │       │       │       │
│  ┌───┴───┐ ┌─┴────┐ ┌┴─────┐ ┌┴─────┐ ┌┴─────┐ ┌┴────┐ ┌┴──────┐ ┌┴─────┐  │
│  │Niche  │ │MS    │ │Cover │ │Listing│ │Quality│ │Ads  │ │Perf.  │ │Master│  │
│  │Hunter │ │Gen   │ │Design│ │Copy   │ │Review │ │Mgr  │ │Analyst│ │Orch  │  │
│  │       │ │      │ │      │ │       │ │       │ │     │ │       │ │(self)│  │
│  └───┬───┘ └──┬───┘ └──┬──┘ └──┬────┘ └───┬───┘ └──┬──┘ └───┬───┘ └──┬────┘  │
│      │        │        │       │          │        │        │        │       │
├──────┴────────┴────────┴───────┴──────────┴────────┴────────┴────────┴───────┤
│                         INFRASTRUCTURE LAYER                                  │
│                                                                              │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌──────────────────────┐  │
│  │   File     │  │  Groq AI   │  │  Image Gen │  │   Output Store       │  │
│  │  System    │  │   API      │  │  API       │  │   (PDFs, Covers,     │  │
│  │ (sessions) │  │ (LLM)      │  │ (SD/Flux)  │  │    Listings)         │  │
│  └────────────┘  └────────────┘  └────────────┘  └──────────────────────┘  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Pipeline Phase Structure

Research on production multi-agent KDP systems (Harshil Jani's kindle-book-agency, BoundHive's AI KDP Studio analyses) converges on a **phased pipeline with parallel execution within phases**. The 8 agents map to 4 phases + 1 continuous agent:

```
Phase 0: RESEARCH ──────────────────────────────────────────────────────────────
  [Niche Hunter]  →  Validated niche, keyword strategy, competitive landscape
       │
       ▼
Phase 1: CREATION (PARALLEL) ───────────────────────────────────────────────────
  ┌───────────────────┐  ┌──────────────────┐  ┌───────────────────────┐
  │ Manuscript Gen.   │  │ Cover Designer   │  │ Listing Copywriter    │
  │ → PDF manuscript  │  │ → Cover PNG/JPG  │  │ → Title, desc, kws    │
  └───────────────────┘  └──────────────────┘  └───────────────────────┘
       │                        │                        │
       ▼                        ▼                        ▼
Phase 2: QUALITY REVIEW ────────────────────────────────────────────────────────
  [Quality Reviewer]  →  GO/NO-GO checklist across all Phase 1 outputs
       │
       ├── NO-GO → back to Phase 1 with revision notes
       │
       ▼  (GO)
Phase 3: PUBLISHING ────────────────────────────────────────────────────────────
  [Ads Manager]  →  Campaign structure, keywords, bids, budget
       │
       ▼
Phase 4: POST-LAUNCH (CONTINUOUS) ──────────────────────────────────────────────
  [Performance Analyst]  →  Sales data analysis, optimization recommendations
```

**Critical insight from research:** The Master Orchestrator is NOT an agent in the same sense as the others. It is the **code-driven workflow engine** that coordinates the 7 specialized agents. It has its own system prompt for high-level planning (e.g., "which niche should we pursue next?") but its primary role is workflow control, not content creation.

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **Master Orchestrator** | Pipeline orchestration, phase sequencing, dependency resolution, state management, error recovery, human-in-the-loop checkpoints | Code-driven WorkflowEngine with Groq for planning decisions |
| **Niche Hunter** | Research Amazon niches, validate demand, analyze competition, recommend keywords | Groq agent + web search tool + Amazon data analysis |
| **Manuscript Generator** | Generate low-content book interior (journal layouts, coloring pages, activity pages) → KDP-compliant PDF | Groq agent + PDF-lib or similar for document generation |
| **Cover Designer** | Generate book cover image via prompt-to-image, apply KDP dimensions, add title text | Groq agent (prompt engineer) + Stable Diffusion/Flux API + Sharp/Canvas for composition |
| **Listing Copywriter** | Write Amazon listing: title, subtitle, bullet points, description, backend keywords, category recommendations | Groq agent with KDP SEO knowledge |
| **Quality Reviewer** | Validate all outputs against checklist: dimensions, bleed, margins, copyright, content quality, KDP terms | Groq agent with structured review rubric + PDF parsing |
| **Ads Manager** | Structure Amazon Ads campaigns, keyword research (exact/phrase/broad), bid suggestions, budget allocation | Groq agent + Amazon Ads API knowledge |
| **Performance Analyst** | Analyze sales data, rank tracking, ad performance, optimization recommendations, weekly reporting | Groq agent + data analysis (reads CSV/reports) |

### Key Architecture Decisions

| Decision | Rationale | Source |
|----------|-----------|--------|
| **Code-driven orchestration, LLM-driven agents** | Most reliable production pattern. Deterministic workflow gives debuggability; LLM agents give task-level flexibility. | Microsoft Azure Architecture Center (Feb 2026), Anthropic (2025), Coverge (Apr 2026) |
| **Sequential between phases, parallel within phases** | Natural dependency structure of KDP pipeline. Niche Hunter → Creation agents (independent) → Quality Review → Ads → Analysis | Harshil Jani kindle-book-agency (Feb 2026), BoundHive (May 2026) |
| **Shared blackboard (not agent-to-agent messages)** | Avoids agent coupling. Each agent reads/writes to a ProductContext. Orchestrator enforces phase boundaries. | Network-AI shared blackboard pattern, Grizzly Peak Software multi-agent book |
| **JSON session files on disk** | Checkpoint/recovery after each phase. Simple, human-readable, no database dependency for MVP. | Common production pattern for content generation pipelines |
| **Groq API (OpenAI-compatible)** | Fast inference, low cost, compatible with standard OpenAI SDK. No vendor lock-in (swap by changing base URL). | Project constraint validated by Groq documentation |

## Recommended Project Structure

```
src/
├── orchestrator/              # Master Orchestrator — workflow engine
│   ├── WorkflowEngine.ts      # Phase sequencer, state machine
│   ├── DependencyResolver.ts  # Checks agent inputs ready before starting
│   ├── CheckpointManager.ts   # Save/restore pipeline state
│   └── PipelineTypes.ts       # Shared type definitions for pipeline state
│
├── agents/                    # All 8 agent implementations
│   ├── BaseAgent.ts           # Abstract base: prompt loading, Groq call, structured output
│   ├── agent-registry.ts      # Registry of all agents + their metadata
│   │
│   ├── niche-hunter/
│   │   ├── NicheHunterAgent.ts
│   │   ├── prompts.ts         # System prompt + few-shot examples
│   │   └── types.ts           # NicheHunterResult, CompetitiveLandscape, etc.
│   │
│   ├── manuscript-generator/
│   │   ├── ManuscriptGeneratorAgent.ts
│   │   ├── prompts.ts
│   │   ├── types.ts
│   │   └── generators/        # Low-content page type generators
│   │       ├── JournalLayoutGenerator.ts
│   │       ├── ColoringPageGenerator.ts
│   │       └── ActivityPageGenerator.ts
│   │
│   ├── cover-designer/
│   │   ├── CoverDesignerAgent.ts
│   │   ├── prompts.ts
│   │   ├── types.ts
│   │   └── cover-composer.ts  # Image composition (text overlay, dimensions)
│   │
│   ├── listing-copywriter/
│   │   ├── ListingCopywriterAgent.ts
│   │   ├── prompts.ts
│   │   └── types.ts
│   │
│   ├── quality-reviewer/
│   │   ├── QualityReviewerAgent.ts
│   │   ├── prompts.ts
│   │   ├── types.ts
│   │   └── checklist.ts       # Deterministic checklist rules
│   │
│   ├── ads-manager/
│   │   ├── AdsManagerAgent.ts
│   │   ├── prompts.ts
│   │   └── types.ts
│   │
│   └── performance-analyst/
│       ├── PerformanceAnalystAgent.ts
│       ├── prompts.ts
│       └── types.ts
│
├── shared/                    # Shared across all agents
│   ├── llm/
│   │   ├── GroqClient.ts      # Groq API wrapper (OpenAI-compatible SDK)
│   │   └── prompt-loader.ts   # Load prompts from files
│   │
│   ├── state/
│   │   ├── ProductContext.ts   # The shared blackboard — accumulates book data
│   │   └── SessionStore.ts     # Read/write JSON session files
│   │
│   └── types/
│       ├── agent-types.ts     # Agent base interfaces
│       └── book-types.ts      # Book metadata, dimensions, KDP specs
│
├── tools/                     # Tools agents can invoke
│   ├── pdf-generator.ts       # Manuscript → KDP-compliant PDF
│   ├── image-generator.ts     # Prompt → image API (Stability AI / Flux)
│   └── file-utils.ts          # Save outputs, verify dimensions
│
├── cli/
│   └── index.ts               # CLI entry point (Commander.js)
│
├── config/
│   ├── agents.yaml            # Agent definitions, models, temperature
│   └── kdp-specs.yaml         # KDP dimensions, bleed specs, ISBN rules
│
└── index.ts                   # Entry: bootstraps everything
```

### Structure Rationale

- **`orchestrator/`:** The Master Orchestrator is the system's brain. Separated entirely from agent logic because it's code-driven, not LLM-driven. This is the single most important architectural separation — the orchestrator is a deterministic state machine, not an agent.
- **`agents/`:** Each agent in its own folder with self-contained prompts and types. This lets you iterate on one agent's prompt without touching others. The `BaseAgent` abstract class enforces the common contract (execute, validate, output).
- **`shared/state/`:** The ProductContext (shared blackboard) lives here. Every agent reads from and writes to the context. No agent talks to another agent directly — this prevents coupling.
- **`tools/`:** Pure utility functions that agents call. No LLM involvement. The `pdf-generator` and `image-generator` are the heaviest tools.
- **`config/`:** YAML configs keep KDP specs (trim sizes, bleed margins) and agent parameters (model, temperature) out of code, making them easy to update.

## Architectural Patterns

### Pattern 1: Shared Blackboard

**What:** All agents communicate through a central ProductContext instead of talking to each other directly. The orchestrator controls read/write access per phase.

**When to use:** Any multi-agent system where agents produce artifacts that feed into a cumulative product. This is the standard pattern in content-generation pipelines.

**Trade-offs:**
- (+) Agents are decoupled — changing one agent doesn't affect others
- (+) Full audit trail — the context shows exactly what each agent contributed
- (-) Context can grow large — need pruning/summarization for long pipelines
- (-) Orchestrator must enforce write boundaries (prevent race conditions)

**Example:**
```typescript
// ProductContext.ts — the shared blackboard
interface ProductContext {
  // Phase 0: Niche Research
  niche?: {
    topic: string;
    category: string;
    competitiveAnalysis: CompetitiveAnalysis;
    keywordStrategy: KeywordStrategy;
  };

  // Phase 1: Creation (populated in parallel by 3 agents)
  manuscript?: ManuscriptResult;
  cover?: CoverResult;
  listing?: ListingResult;

  // Phase 2: Quality Review
  qualityReview?: QualityReviewResult;

  // Phase 3: Ads
  adsCampaign?: AdsCampaignResult;

  // Pipeline metadata
  pipeline: {
    status: PipelineStatus;
    currentPhase: number;
    errors: PipelineError[];
    startedAt: string;
    completedAt?: string;
  };
}

// Agent execution follows propose → validate → commit pattern
// (from Network-AI architecture, Feb 2026)
class WorkflowEngine {
  async executeAgent<T>(agent: BaseAgent<T>, phase: number): Promise<T> {
    // 1. Check dependencies are met (blackboard has required inputs)
    this.dependencyResolver.verify(agent, this.context);

    // 2. PROPOSE: Run agent and get result
    const result = await agent.execute(this.context);

    // 3. VALIDATE: Result passes schema validation
    this.validateOutput(result, agent.outputSchema);

    // 4. COMMIT: Write to blackboard (orchestrator controls this)
    this.context.commit(agent.outputKey, result);

    // 5. CHECKPOINT: Save state to disk
    await this.checkpoint.save(this.context);

    return result;
  }
}
```

### Pattern 2: Phase Sequeced Pipeline (Sequential + Parallel Hybrid)

**What:** The pipeline executes phases sequentially (each phase must complete before next starts), but within a phase, independent agents run in parallel via `Promise.all()`.

**When to use:** KDP publishing pipeline — naturally has phase boundaries (research → create → review → ship), with parallel work within each phase.

**Trade-offs:**
- (+) Latency = sum of phases, not sum of agents (parallel within phases)
- (+) Natural checkpoint boundaries at phase transitions
- (-) Phases create bottlenecks — all parallel agents must finish before next phase
- (-) Partial failure handling needed (one agent fails in parallel group)

**Example:**
```typescript
// WorkflowEngine.ts — phase sequencer
class WorkflowEngine {
  async runPipeline(): Promise<ProductContext> {
    // Phase 0: Research (single agent)
    await this.executePhase(0, async () => {
      await this.executeAgent('niche-hunter');
    });

    // Phase 1: Creation (3 agents in parallel)
    await this.executePhase(1, async () => {
      const agents = ['manuscript-generator', 'cover-designer', 'listing-copywriter'];
      await Promise.allSettled(
        agents.map(name => this.executeAgent(name))
      );
      // Handle partial failures — decide whether to continue
      this.handlePhase1Failures();
    });

    // Phase 2: Quality Review (single agent, depends on all Phase 1 outputs)
    await this.executePhase(2, async () => {
      const review = await this.executeAgent('quality-reviewer');
      if (review.decision === 'NO-GO') {
        await this.handleRevision(review.revisionNotes);
        // Re-run Phase 1 with revision context
        return this.runPhase1WithRevisions(review.revisionNotes);
      }
    });
    // ... continuing through Phase 3, Phase 4
  }
}
```

### Pattern 3: Agent as Structured Output Producer

**What:** Every agent receives a typed input, produces a typed output. The LLM generates JSON that validates against a Zod schema. All side effects (file writes, API calls) are handled by tools outside the agent.

**When to use:** Always. This is the fundamental pattern for reliable LLM agents. Structured outputs prevent the "blobby" problem where agents produce free-form text that downstream agents can't parse.

**Trade-offs:**
- (+) Downstream agents get predictable data shapes
- (+) Easy to test — mock the LLM, test the schema
- (-) Requires Groq to support structured output mode (JSON mode or function calling)

**Example:**
```typescript
// BaseAgent.ts — structured input/output contract
abstract class BaseAgent<TInput, TOutput> {
  abstract name: string;
  abstract systemPrompt: string;
  abstract outputSchema: z.ZodType<TOutput>;

  async execute(input: TInput): Promise<TOutput> {
    const response = await this.groqClient.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: this.systemPrompt },
        { role: 'user', content: JSON.stringify(input) }
      ],
      response_format: { type: 'json_object' } // Groq supports this
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    return this.outputSchema.parse(parsed); // Zod validation
  }
}

// Example: NicheHunterAgent
class NicheHunterAgent extends BaseAgent<void, NicheHunterResult> {
  name = 'niche-hunter';
  outputSchema = nicheHunterSchema; // Zod schema with .parse()

  async execute(): Promise<NicheHunterResult> {
    // Tools: search Amazon, analyze competition
    const searchResults = await this.tools.amazonSearch(this.options.topic);
    const enrichedPrompt = `${this.systemPrompt}\n\nSearch data:\n${searchResults}`;

    // Standard LLM call with structured output
    return super.execute(enrichedPrompt);
  }
}
```

### Pattern 4: Human-in-the-Loop Checkpoints

**What:** The pipeline pauses at defined checkpoints for human review. The operator can approve, reject, or modify outputs before the pipeline continues. This is NOT an anti-pattern — it's the recommended approach for content that will be published (Anthropic, BoundHive).

**When to use:** Any content pipeline where quality risk exists. Specifically at Quality Review (Phase 2) and before publishing (Phase 3 final review).

**Trade-offs:**
- (+) Prevents bad content from reaching Amazon (account health protection)
- (+) Operator can inject creative direction at key moments
- (-) Slows down pipeline (but 95% automation still achieved)
- (-) Requires CLI interaction design

### Pattern 5: ReAct Loop for Research Agents

**What:** Agents that need to search and iterate (Niche Hunter, Performance Analyst) use the ReAct pattern: Reason → Act → Observe → Reason. The agent generates a plan, executes a tool, observes the result, and decides next action.

**When to use:** Agents that need to gather information from external sources dynamically. Not needed for generation-only agents (Manuscript Generator, Cover Designer).

**Trade-offs:**
- (+) Can handle open-ended research tasks without fixed steps
- (-) More LLM calls = higher latency and cost
- (-) Can loop indefinitely without max-iteration guard

## Data Flow

### Pipeline Request Flow

```
User: `kdp publish "low-content-books/fitness-journal"`
  │
  ▼
CLI (Commander.js)
  │
  ▼
WorkflowEngine.runPipeline()
  │
  ├─ Phase 0 ──────────────────────────────────────────────────
  │   NicheHunter.execute()
  │     → Tools: Amazon search, competition analysis
  │     → Groq: Analyze data, recommend niche
  │     → Writes: context.niche
  │     → Checkpoint saved
  │
  ├─ Phase 1 (Parallel) ────────────────────────────────────────
  │   Promise.all([
  │     ManuscriptGenerator.execute(context.niche)
  │       → Tools: PDF-lib page generation
  │       → Groq: Generate content structure
  │       → Writes: context.manuscript + outputs/manuscript.pdf
  │       → Checkpoint saved,
  │
  │     CoverDesigner.execute(context.niche)
  │       → Tools: Image gen API + Sharp compositing
  │       → Groq: Generate image prompt
  │       → Writes: context.cover + outputs/cover.png
  │       → Checkpoint saved,
  │
  │     ListingCopywriter.execute(context.niche)
  │       → Groq: Write title, description, keywords
  │       → Writes: context.listing
  │       → Checkpoint saved,
  │   ])
  │
  ├─ Phase 2 ──────────────────────────────────────────────────
  │   QualityReviewer.execute(context.{manuscript, cover, listing})
  │     → Groq: Score each artifact against checklist
  │     → Tools: PDF validation, dimension checking
  │     → Writes: context.qualityReview
  │     → HUMAN CHECKPOINT: Show summary, ask GO/NO-GO
  │
  ├─ Phase 3 ──────────────────────────────────────────────────
  │   AdsManager.execute(context.listing)
  │     → Groq: Generate campaign structure
  │     → Writes: context.adsCampaign
  │     → HUMAN CHECKPOINT: Review ad structure
  │
  └─ Phase 4 (Continuous) ─────────────────────────────────────
      PerformanceAnalyst (triggered weekly/by schedule)
        → Reads: Amazon sales reports
        → Groq: Analyze trends, recommend optimizations
        → Writes: context.performanceReport
```

### State Management

```
[Phase 0 Complete]
    │ context.niche = { ... }
    ▼
[Phase 1 Start] — orchestrator checks context.niche exists
    │
    ├── ManuscriptGen writes context.manuscript
    ├── CoverDesigner writes context.cover
    └── ListingCopy writes context.listing
    │
    ▼
[Phase 1 Complete] — orchestrator checks all 3 outputs exist
    ▼
[Phase 2 Start] — orchestrator passes all Phase 1 outputs
    │
    QualityReviewer writes context.qualityReview
    │
    ▼
[Phase 2 Review] — HUMAN: inspect and approve/reject
```

### Key Data Flows

1. **Niche → Everything:** The Niche Hunter output (topic, keywords, competitive analysis) flows into all Phase 1 agents. It's the single source of truth for what to build.

2. **Phase 1 → Quality Review:** Manuscript, cover, and listing all feed into the Quality Reviewer. The reviewer checks cross-cutting concerns (Do cover and niche match? Is the manuscript format correct?).

3. **Listing → Ads Manager:** The listing copy (title, keywords, category) directly feeds the Ads campaign structure. This is why Listing Copywriter must complete before Ads Manager starts.

4. **Pipeline Context → Performance Analyst:** The full context from all previous runs feeds into weekly analysis. The analyst compares current performance against historical data.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **MVP (1-5 niches, 20-100 books/month)** | Single process, sequential + parallel in-memory. JSON session files on disk. No database needed. Human checkpoints at Phase 2 and Phase 3. |
| **Growth (5-20 niches, 100-500 books/month)** | Add SQLite for session storage. Queue-based execution for batch operations. Parallel book pipelines (multiple books in flight). Add a simple web dashboard. |
| **Scale (20+ niches, 500+ books/month)** | Redis-backed blackboard. BullMQ job queues for durable execution. Separate worker processes per agent type. PostgreSQL for analytics. Multi-user support. |

### Scaling Priorities

1. **First bottleneck:** Groq API rate limits — multiple parallel agents hit the same API key. Fix: implement token bucket rate limiter, stagger parallel starts, or use multiple API keys.

2. **Second bottleneck:** Image generation latency — cover design takes the longest (image gen APIs are 5-30s). Fix: run cover design first in Phase 1, or use faster image models.

3. **Third bottleneck:** PDF generation for large manuscripts — rendering 200-page journals is CPU-bound. Fix: stream page generation, use worker threads.

## Anti-Patterns

### Anti-Pattern 1: LLM-Driven Orchestration (Agent Running the Show)

**What people do:** Let the Master Orchestrator be a Groq agent that decides the entire workflow dynamically — "Go write a book" and the agent figures out what to do.

**Why it's wrong:** This is the #1 mistake in multi-agent systems (Coverge Apr 2026, Grizzly Peak Software Mar 2026, Azure Architecture Center Feb 2026). The orchestrator becomes a black box. You can't trace why it chose certain agents. It may loop, skip steps, or make expensive mistakes. Production systems converge on **code-driven orchestration with LLM-driven agents**.

**Do this instead:** The Master Orchestrator is a deterministic state machine (WorkflowEngine). It knows the exact phase sequence. Only use LLM in the orchestrator for high-level planning decisions (e.g., "which niche from the queue should we process next?"). The actual workflow logic is hard-coded.

### Anti-Pattern 2: Agent-to-Agent Direct Communication

**What people do:** Let agents call each other. Manuscript Generator talks to Cover Designer to "coordinate" on the book theme.

**Why it's wrong:** Creates tight coupling. Changing one agent breaks others. Impossible to trace the conversation history. Makes parallel execution impossible because agents wait for each other.

**Do this instead:** All communication goes through the Shared Blackboard. Manuscript Generator writes `context.manuscript.theme`. Cover Designer reads `context.manuscript.theme`. They never talk directly. The orchestrator ensures the write order is correct.

### Anti-Pattern 3: Building All 8 Agents Before Testing

**What people do:** Implement all agents, wire them up, then run the full pipeline and hope it works.

**Why it's wrong:** When the pipeline fails, you don't know which agent caused it. Debugging 8 interconnected LLM agents simultaneously is exponentially harder than debugging one.

**Do this instead:** Build and test agents incrementally:
1. First: Master Orchestrator + 1 agent (Niche Hunter) — test phase 0
2. Add Manuscript Generator — test Phases 0→1
3. Add Quality Reviewer — test review loop
4. Add remaining agents one at a time
Each addition validates the orchestration layer before adding complexity.

### Anti-Pattern 4: No Human Checkpoints (Full Autopilot)

**What people do:** Let the pipeline run end-to-end without human review, publishing directly to KDP.

**Why it's wrong:** Amazon KDP account health is precious. A single policy violation or low-quality book can damage or terminate the account. Even the best LLM makes errors. The KDPRobots "fully autonomous" approach is high-risk.

**Do this instead:** Mandatory human checkpoints at Phase 2 (Quality Review) and before publishing. The operator reviews the GO/NO-GO summary and approves or rejects. This still achieves >95% automation while protecting account health.

### Anti-Pattern 5: Monolithic Agent Prompts

**What people do:** One massive system prompt trying to make an agent handle every edge case.

**Why it's wrong:** Long prompts increase token cost, reduce LLM adherence, and become impossible to maintain. The Manuscript Generator prompt trying to handle journals AND coloring books AND activity books with all their variants becomes fragile.

**Do this instead:** Split by specialization. One prompt per book type. The Manuscript Generator selects the right prompt based on the niche type. Each prompt is focused and maintainable. This follows the "single responsibility" principle applied to prompts.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| **Groq API** | OpenAI-compatible HTTP client (`groq-sdk` npm package) | Base URL: `https://api.groq.com/openai/v1`. Supports JSON mode, streaming. Rate limits apply. |
| **Image Generation API** | REST client (Stability AI / Replicate / Flux) | Called by Cover Designer. Prompt engineered by Groq agent. 5-30s latency per image. Cache results. |
| **Amazon KDP** | Manual (human uploads via KDP web interface) | No official KDP API for publishing. System prepares KDP-ready files; human uploads. |
| **Amazon Ads API** | REST client (Amazon Ads API) | For Ads Manager campaign creation. Requires Amazon Ads account + API credentials. |
| **Amazon Product Advertising API** | REST client (PAAPI v5) | For Niche Hunter to fetch product data, BSR, pricing. Requires Associate account. |
| **(Future) KDP API** | REST client | Amazon is reportedly developing a KDP API (unconfirmed). Monitor for future automation. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| **Orchestrator ↔ Agent** | Direct function call with typed IO | Orchestrator calls `agent.execute(context)`, agent returns `TOutput`. Sync or async. |
| **Agent ↔ Blackboard** | Read/write via context.commit() | Only orchestrator calls commit(). Agents receive a read-only view of context. |
| **Agent ↔ Tools** | Direct method call | Tools are injected into agents. No LLM involvement in tool execution. |
| **Pipeline ↔ Disk** | JSON file read/write | CheckpointManager serializes context to JSON. Simple, debuggable, no DB. |

## Build Order Implications

Based on the architecture analysis, the recommended build order is:

| Order | Component | Why First |
|-------|-----------|-----------|
| 1 | **BaseAgent + GroqClient + prompt infrastructure** | Foundation for everything. Without this, no agent runs. |
| 2 | **WorkflowEngine (Master Orchestrator) — Phase 0 only** | Prove the orchestration layer works with a single agent. |
| 3 | **Niche Hunter Agent** | First phase. Everything downstream depends on niche output. |
| 4 | **Manuscript Generator Agent** | Core value proposition — generates the book. Tests PDF generation. |
| 5 | **Quality Reviewer Agent** | Closes the review loop. Without this, no quality gate. Test revision flow. |
| 6 | **Cover Designer Agent** | Image generation is its own challenge. Done after pipeline is proven. |
| 7 | **Listing Copywriter Agent** | Text generation — relatively simple. Added after complex agents work. |
| 8 | **Ads Manager Agent** | Requires Amazon Ads API integration. Add when publishing flow is stable. |
| 9 | **Performance Analyst Agent** | Last because it needs real data. Can be developed independently once books are live. |

**Key dependency insight:** Manuscript Generator and Cover Designer are the riskiest agents (PDF generation, image API integration). Build them early while the pipeline is simple, so failures are isolated.

## Sources

- Harshil Jani, "I Open-Sourced My Amazon Kindle Publishing Pipeline" — kindle-book-agency GitHub (Feb 2026): https://github.com/Harshil-Jani/kindle-book-agency (HIGH confidence — direct reference architecture)
- BoundHive, "Inside the AI KDP Studio" (Apr 2026): https://boundhive.com/blog/ai-kdp-studio-publishing-workflow (MEDIUM confidence — industry analysis)
- BoundHive, "AI First Publishing on Amazon KDP" (Feb 2026): https://boundhive.com/blog/ai-first-amazon-kdp-publishing-workflows (MEDIUM confidence)
- Microsoft Azure Architecture Center, "AI Agent Orchestration Patterns" (Feb 2026): https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns (HIGH confidence — official Microsoft guidance)
- Anthropic, "Building Effective Agents" — referenced in AI SDK docs (2025) (HIGH confidence)
- Coverge, "Multi-agent orchestration: patterns, pitfalls, and production reality" (Apr 2026): https://coverge.ai/blog/multi-agent-orchestration (HIGH confidence — production-focused analysis)
- Snapsonic, "Multi-Agent Orchestration: Patterns for Production Systems" (Feb 2026): https://snapsonic.com/blog/multi-agent-orchestration-patterns (HIGH confidence)
- Openlayer, "Multi-Agent Architecture Guide" (Mar 2026): https://openlayer.com/blog/post/multi-agent-system-architecture-guide (HIGH confidence)
- Acceli, "AI Agent Workflow Patterns" (Nov 2025): https://www.acceli.com/blog/ai-agent-workflow-patterns (MEDIUM confidence — references Anthropic patterns)
- Grizzly Peak Software, "Building a Multi-Agent Orchestrator in Node.js" (Mar 2026): https://peakgrizzly.com/books/building-a-multi-agent-orchestrator-in-node-js (HIGH confidence — companion GitHub repo with runnable code)
- Network-AI, multi-agent orchestrator with shared blackboard (Feb 2026): https://github.com/Jovancoding/Network-AI (HIGH confidence — production-ready TypeScript implementation)
- HazelJS Agent, TypeScript multi-agent patterns (Mar 2026): https://dev.to/arslan_mecom/multi-agent-ai-orchestration-in-typescript (MEDIUM confidence — Node.js specific library)
- arXiv, "Benchmarking Multi-Agent Orchestration Architectures" (Mar 2026): https://arxiv.org/pdf/2603.22651 (HIGH confidence — academic benchmark validating sequential vs parallel vs hierarchical)

---
*Architecture research for: Amazon KDP Low-Content Automation System*
*Researched: 2026-05-11*
