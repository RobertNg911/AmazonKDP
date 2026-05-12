// BaseAgent - Abstract base class for all agents

import { logger } from '../shared/logger.js';
import { GroqClient } from '../shared/llm/GroqClient.js';
import { ProductContext } from '../shared/state/ProductContext.js';
import type { AgentConfig, AgentResult } from '../shared/types/agent-types.js';
import type { ChatOptions, ChatResponse, Message } from '../shared/llm/GroqClient.js';
import type { ZodType } from 'zod';

export abstract class BaseAgent<TInput, TOutput> {
  abstract readonly config: AgentConfig;
  abstract readonly systemPrompt: string;
  abstract readonly outputSchema: ZodType<TOutput>;

  protected groqClient: GroqClient | null = null;
  protected context: ProductContext | null = null;
  protected agentLogger = logger;
  private groqConfig: { apiKey: string } | null = null;

  constructor(groqClient?: GroqClient) {
    if (groqClient) {
      this.groqClient = groqClient;
    } else {
      // Defer GroqClient creation until init() when config is available
      const apiKey = process.env.GROQ_API_KEY;
      if (apiKey) {
        this.groqConfig = { apiKey };
      }
    }
  }

  /**
   * Lazily initialize GroqClient (config may not be available in constructor)
   */
  private ensureGroqClient(): GroqClient {
    if (!this.groqClient) {
      if (this.groqConfig?.apiKey) {
        this.groqClient = new GroqClient({
          apiKey: this.groqConfig.apiKey,
          model: this.config.model,
          maxTokens: this.config.maxTokens,
        });
      } else {
        throw new Error('GROQ_API_KEY environment variable is required');
      }
    }
    return this.groqClient;
  }

  /**
   * Initialize the agent with context
   */
  async init(context: ProductContext): Promise<void> {
    this.context = context;
    this.agentLogger = logger.child({ agent: this.config.name, pipelineId: context.getPipelineId() });
  }

  /**
   * Run the agent through its full lifecycle
   */
  async run(input: TInput): Promise<AgentResult<TOutput>> {
    const startTime = Date.now();
    let cleanupCalled = false;

    try {
      // If context wasn't set, create a temporary one
      if (!this.context) {
        this.context = new ProductContext();
        this.agentLogger.warn('BaseAgent.run() called without init(), using temporary context');
      }

      // Lifecycle: init → validate → execute → cleanup
      await this.init(this.context);
      this.agentLogger.info({ phase: this.context.getCurrentPhase() }, 'Agent lifecycle started');

      const validated = await this.validate(input);
      this.agentLogger.debug('Input validation passed');

      const output = await this.execute(validated);
      this.agentLogger.info({ duration: Date.now() - startTime }, 'Agent execution completed');

      return {
        success: true,
        data: output,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      this.agentLogger.error({ error, duration: Date.now() - startTime }, 'Agent execution failed');
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - startTime,
      };
    } finally {
      if (!cleanupCalled) {
        await this.cleanup();
        cleanupCalled = true;
      }
    }
  }

  /**
   * Validate input before execution
   */
  abstract validate(input: TInput): Promise<TInput>;

  /**
   * Execute the agent's core logic
   */
  abstract execute(input: TInput): Promise<TOutput>;

  /**
   * Cleanup resources after execution
   */
  async cleanup(): Promise<void> {
    this.agentLogger.debug('Agent cleanup completed');
  }

  /**
   * Make an LLM call through GroqClient
   */
  protected async llmCall(
    messages: Message[],
    options?: ChatOptions
  ): Promise<ChatResponse> {
    return this.ensureGroqClient().chatCompletionWithRetry(messages as Parameters<typeof this.groqClient.chatCompletionWithRetry>[0], options);
  }

  /**
   * Make an LLM call and parse response through Zod schema
   */
  protected async llmCallWithSchema<T>(
    messages: Message[],
    schema: ZodType<T>,
    options?: ChatOptions
  ): Promise<T> {
    const response = await this.llmCall(messages, {
      ...options,
      responseFormat: { type: 'json_object' },
    });

    try {
      const parsed = JSON.parse(response.content);
      return schema.parse(parsed);
    } catch (error) {
      this.agentLogger.error({ response: response.content.slice(0, 500) }, 'Failed to parse LLM response');
      throw new Error(`Failed to parse LLM response: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get the agent's display name
   */
  get name(): string {
    return this.config.name;
  }

  /**
   * Check if agent is ready (has context)
   */
  isReady(): boolean {
    return this.context !== null;
  }
}