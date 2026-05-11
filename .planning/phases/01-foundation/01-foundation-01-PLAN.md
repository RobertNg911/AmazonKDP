---
phase: 01-foundation
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/agents/BaseAgent.ts
  - src/shared/llm/GroqClient.ts
  - src/shared/types/agent-types.ts
  - src/shared/types/book-types.ts
  - src/shared/state/ProductContext.ts
  - src/shared/state/SessionStore.ts
  - src/shared/logger.ts
  - src/config/agents.yaml
  - src/config/kdp-specs.yaml
  - src/agents/agent-registry.ts
autonomous: true
requirements:
  - FND-01
  - FND-02
  - FND-05
  - FND-06

must_haves:
  truths:
    - "Any agent can make Groq LLM calls through GroqClient without crashing from rate limits"
    - "Agents share state through ProductContext with read/write isolation"
    - "BaseAgent defines the lifecycle contract all agents must follow"
  artifacts:
    - path: "src/agents/BaseAgent.ts"
      provides: "Abstract base class with init/run/cleanup lifecycle"
      exports: "BaseAgent, AgentConfig, AgentResult"
    - path: "src/shared/llm/GroqClient.ts"
      provides: "Token-aware Groq API wrapper"
      exports: "GroqClient, GroqConfig, RateLimitError"
    - path: "src/shared/state/ProductContext.ts"
      provides: "Shared blackboard for agent communication"
      exports: "ProductContext, ContextSchema"
    - path: "src/shared/logger.ts"
      provides: "Structured logging with pino"
      exports: "logger, LogLevel"
  key_links:
    - from: "src/agents/BaseAgent.ts"
      to: "src/shared/llm/GroqClient.ts"
      via: "extends class initialization"
      pattern: "this\\.groqClient = new GroqClient"
    - from: "src/agents/BaseAgent.ts"
      to: "src/shared/state/ProductContext.ts"
      via: "context parameter in execute()"
      pattern: "execute\\(context: ProductContext\\)"
    - from: "src/shared/llm/GroqClient.ts"
      to: "src/shared/logger.ts"
      via: "log rate limit events"
      pattern: "logger\\.(info|warn|error)"
---

<objective>
Build the TypeScript project foundation with all shared infrastructure: BaseAgent abstract class, GroqClient with token-aware rate limiting, ProductContext Blackboard, SessionStore, and structured logging.
</objective>

<interfaces>
From src/agents/BaseAgent.ts:
```typescript
export interface AgentConfig {
  name: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface AgentResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  duration: number;
}

export abstract class BaseAgent<TInput, TOutput> {
  abstract readonly config: AgentConfig;
  abstract readonly systemPrompt: string;
  protected groqClient: GroqClient;
  protected context: ProductContext;

  abstract validate(input: TInput): Promise<TInput>;
  abstract execute(input: TInput): Promise<TOutput>;

  async init(): Promise<void> {}
  async cleanup(): Promise<void> {}
  async run(input: TInput): Promise<AgentResult<TOutput>> {}
}
```

From src/shared/llm/GroqClient.ts:
```typescript
export interface GroqConfig {
  apiKey: string;
  model: string;
  maxRetries?: number;
  baseDelay?: number;
}

export class RateLimitError extends Error {
  retryAfter: number;
  remainingTokens: number;
}

export class GroqClient {
  constructor(config: GroqConfig);
  async chatCompletion(messages: Message[], options?: ChatOptions): Promise<ChatResponse>;
  async chatCompletionWithRetry(messages: Message[], options?: ChatOptions): Promise<ChatResponse>;
  private calculateBackoff(retryCount: number, resetTime: number): number;
  private parseRateLimitHeaders(response: Response): { remaining: number; reset: number };
}
```

From src/shared/state/ProductContext.ts:
```typescript
export interface ContextSchema {
  niche?: NicheData;
  manuscript?: ManuscriptData;
  cover?: CoverData;
  listing?: ListingData;
  qualityReview?: QualityReviewData;
  adsCampaign?: AdsCampaignData;
  pipeline: PipelineMetadata;
}

export class ProductContext {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
  commit(key: string, value: unknown): void;
  checkpoint(): Promise<void>;
  restore(): Promise<void>;
}
```
</interfaces>

<context>
@.planning/phases/01-foundation/01-foundation-CONTEXT.md
@.planning/ROADMAP.md
@.planning/STATE.md
@.planning/research/STACK.md
@.planning/research/ARCHITECTURE.md
@.planning/research/PITFALLS.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Set up project structure and TypeScript config</name>
  <files>tsconfig.json, package.json, .gitignore, src/index.ts, src/types/index.ts</files>
  <action>
Initialize the project with package.json, tsconfig.json, and directory structure:

**package.json dependencies:**
```json
{
  "dependencies": {
    "groq-sdk": "^1.1.2",
    "zod": "^3.23.0",
    "pino": "^9.0.0",
    "pino-pretty": "^11.0.0",
    "dotenv": "^16.4.0",
    "date-fns": "^4.0.0",
    "yaml": "^2.6.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "tsx": "^4.0.0",
    "vitest": "^2.0.0",
    "@types/node": "^22.0.0",
    "biome": "^1.9.0"
  }
}
```

**tsconfig.json settings:**
- target: ES2022
- module: NodeNext
- moduleResolution: NodeNext
- strict: true
- outDir: dist
- rootDir: src
- esModuleInterop: true

**Directory structure:**
```
src/
├── agents/           # Agent base class and registry
├── shared/
│   ├── llm/          # GroqClient
│   ├── state/        # ProductContext, SessionStore
│   └── types/        # Shared type definitions
├── orchestrator/     # WorkflowEngine (Wave 2)
├── cli/              # CLI entry (Wave 2)
├── config/           # YAML configs
└── tools/           # Utility tools (Wave 2)
```

Run `npm install` after creating package.json.
  </action>
  <verify>
npm install && npx tsc --noEmit
  </verify>
  <done>Project initializes without errors, TypeScript compiles with strict mode</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement GroqClient with token-aware rate limiting</name>
  <files>src/shared/llm/GroqClient.ts, src/shared/llm/GroqClient.test.ts</files>
  <behavior>
- Test 1: Chat completion succeeds with valid API key and returns structured response
- Test 2: Rate limit error (429) triggers exponential backoff and retry
- Test 3: Token budget exhaustion (TPM) pauses requests until reset
- Test 4: Max retries exceeded throws RateLimitError with retryAfter value
- Test 5: Invalid API key throws authentication error
  </behavior>
  <action>
Create GroqClient with these exact behaviors (from PITFALLS.md):

1. **Token-aware rate limiting:** Read `x-ratelimit-remaining-tokens` and `x-ratelimit-reset-tokens` from response headers on EVERY call. Not just retry-after.

2. **Token bucket algorithm:**
```typescript
private tokenBucket = {
  available: 6000, // TPM budget
  refillRate: 100, // tokens per second
  lastRefill: Date.now()
};

private consumeTokens(tokens: number): boolean {
  this.refillBucket();
  if (this.tokenBucket.available >= tokens) {
    this.tokenBucket.available -= tokens;
    return true;
  }
  return false;
}
```

3. **Rate limit handling:**
- Catch 429 responses
- Read `retry-after` header for exact wait time
- Add jitter: `waitTime * (0.5 + Math.random() * 0.5)`
- Max 5 retries with exponential backoff

4. **API methods:**
- `chatCompletion(messages, options)` — single call
- `chatCompletionWithRetry(messages, options)` — auto-retries

5. **Error types:**
- `RateLimitError` — extends Error, has `retryAfter`, `remainingTokens`, `resetTime`
- `AuthenticationError` — invalid API key

6. **Logging:** Log every rate limit hit with remaining tokens and reset time.
  </action>
  <verify>
npx vitest run src/shared/llm/GroqClient.test.ts
  </verify>
  <done>GroqClient handles 429 rate limits with token-aware backoff, respects TPM budget</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Implement BaseAgent abstract class and ProductContext</name>
  <files>src/agents/BaseAgent.ts, src/shared/state/ProductContext.ts, src/shared/state/SessionStore.ts, src/shared/types/agent-types.ts, src/shared/types/book-types.ts</files>
  <behavior>
- Test 1: BaseAgent subclass implements required abstract members (name, systemPrompt, outputSchema)
- Test 2: BaseAgent.run() calls init() → validate() → execute() → cleanup() in correct order
- Test 3: BaseAgent.run() calls cleanup() even when execute() throws
- Test 4: ProductContext.get() returns undefined for keys that don't exist
- Test 5: ProductContext.commit() writes data, get() retrieves it
- Test 6: ProductContext.checkpoint() saves JSON to disk, restore() loads it back
- Test 7: Multiple agents can read same context key simultaneously (read isolation)
- Test 8: Agent write to context does not affect another agent's read (write isolation)
  </behavior>
  <action>
Create **BaseAgent** abstract class:

```typescript
export abstract class BaseAgent<TInput, TOutput> {
  abstract readonly config: AgentConfig;
  abstract readonly systemPrompt: string;
  abstract readonly outputSchema: z.ZodType<TOutput>;

  protected groqClient: GroqClient;
  protected logger: pino.Logger;

  async init(context: ProductContext): Promise<void> {
    this.context = context;
    this.logger = logger.child({ agent: this.config.name });
  }

  async run(input: TInput): Promise<AgentResult<TOutput>> {
    const start = Date.now();
    try {
      await this.init(this.context);
      const validated = await this.validate(input);
      const output = await this.execute(validated);
      return { success: true, data: output, duration: Date.now() - start };
    } catch (error) {
      return { success: false, error: String(error), duration: Date.now() - start };
    } finally {
      await this.cleanup();
    }
  }

  abstract validate(input: TInput): Promise<TInput>;
  abstract execute(input: TInput): Promise<TOutput>;
  async cleanup(): Promise<void> {}
}
```

Create **ProductContext** (Blackboard pattern):

```typescript
export class ProductContext {
  private data: ContextSchema = { pipeline: { status: 'PENDING' } };
  private writers: Set<string> = new Set(); // Track who has write lock

  get<T>(key: string): T | undefined {
    return (this.data as Record<string, unknown>)[key] as T | undefined;
  }

  set<T>(key: string, value: T): void {
    (this.data as Record<string, unknown>)[key] = value;
  }

  commit(key: string, value: unknown): void {
    this.data[key] = value;
    this.logger.info({ key, phase: this.data.pipeline.currentPhase }, 'Context committed');
  }

  async checkpoint(): Promise<void> {
    await SessionStore.save(this.data);
  }

  async restore(): Promise<void> {
    this.data = await SessionStore.load();
  }
}
```

Create **SessionStore** for checkpoint/restore:
- Save to `sessions/{pipelineId}/{timestamp}.json`
- Load latest checkpoint from directory
- Track pipeline metadata (status, phase, startedAt, errors)

Create **agent-types.ts** and **book-types.ts** with Zod schemas for all data shapes.
  </action>
  <verify>
npx vitest run src/agents/BaseAgent.test.ts src/shared/state/ProductContext.test.ts
  </verify>
  <done>BaseAgent provides lifecycle contract, ProductContext enables shared state with read isolation</done>
</task>

</tasks>

<verification>
- All TypeScript files compile without errors
- GroqClient handles 429 rate limits with token-aware backoff (not just retry-after)
- BaseAgent subclasses can be created and run through lifecycle
- ProductContext allows concurrent reads, isolated writes
- SessionStore checkpoints and restores pipeline state to disk
</verification>

<success_criteria>
- [ ] `npx tsc --noEmit` passes with strict TypeScript
- [ ] `npx vitest run` passes for all test files
- [ ] GroqClient parses rate limit headers and paces accordingly
- [ ] BaseAgent lifecycle: init → validate → execute → cleanup (always)
- [ ] ProductContext enables shared blackboard between agents
- [ ] SessionStore persists context to `sessions/` directory
</success_criteria>

<output>
After completion, create `.planning/phases/01-foundation/01-foundation-01-SUMMARY.md`
</output>
