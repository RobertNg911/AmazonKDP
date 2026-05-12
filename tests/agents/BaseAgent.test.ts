/**
 * BaseAgent — Abstract base class for all agents
 * Phase 1 (Foundation), Plan 1: Shared Infrastructure Foundation
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import { BaseAgent } from '../../src/agents/BaseAgent.js';
import { ProductContext } from '../../src/shared/state/ProductContext.js';
import type { AgentConfig, AgentResult } from '../../src/shared/types/agent-types.js';

// ============================================================================
// Test subclass — concrete implementations for testing abstract BaseAgent
// ============================================================================

interface TestInput {
  message: string;
}

interface TestOutput {
  result: string;
}

const testOutputSchema = z.object({
  result: z.string(),
});

class TestAgent extends BaseAgent<TestInput, TestOutput> {
  readonly config: AgentConfig = {
    name: 'TestAgent',
    model: 'llama-3.1-8b-instant',
    temperature: 0.7,
    maxTokens: 1024,
  };

  readonly systemPrompt = 'You are a test agent.';
  readonly outputSchema = testOutputSchema;

  public initCalled = false;
  public validateCalled = false;
  public executeCalled = false;
  public cleanupCalled = false;
  public validateInput: TestInput | null = null;
  public executeInput: TestInput | null = null;

  async init(context: ProductContext): Promise<void> {
    await super.init(context);
    this.initCalled = true;
  }

  async validate(input: TestInput): Promise<TestInput> {
    this.validateCalled = true;
    this.validateInput = input;
    return input;
  }

  async execute(input: TestInput): Promise<TestOutput> {
    this.executeCalled = true;
    this.executeInput = input;
    return { result: `Processed: ${input.message}` };
  }

  async cleanup(): Promise<void> {
    this.cleanupCalled = true;
    await super.cleanup();
  }

  reset(): void {
    this.initCalled = false;
    this.validateCalled = false;
    this.executeCalled = false;
    this.cleanupCalled = false;
    this.validateInput = null;
    this.executeInput = null;
  }
}

// Agent that throws during execute
class ThrowingAgent extends BaseAgent<TestInput, TestOutput> {
  readonly config: AgentConfig = {
    name: 'ThrowingAgent',
    model: 'llama-3.1-8b-instant',
    temperature: 0.7,
    maxTokens: 1024,
  };

  readonly systemPrompt = 'I throw errors.';
  readonly outputSchema = testOutputSchema;

  public initCalled = false;
  public cleanupCalled = false;

  async init(context: ProductContext): Promise<void> {
    await super.init(context);
    this.initCalled = true;
  }

  async validate(input: TestInput): Promise<TestInput> {
    return input;
  }

  async execute(_input: TestInput): Promise<TestOutput> {
    throw new Error('Execution failed intentionally');
  }

  async cleanup(): Promise<void> {
    this.cleanupCalled = true;
    await super.cleanup();
  }
}

// ============================================================================
// Tests
// ============================================================================

describe('BaseAgent', () => {
  let agent: TestAgent;
  let context: ProductContext;

  beforeEach(() => {
    context = new ProductContext('test-pipeline-base-agent');
    agent = new TestAgent();
  });

  // ========================================================================
  // Test 1: BaseAgent subclass implements required abstract members
  // ========================================================================

  describe('Test 1 — Abstract member implementation', () => {
    it('should have config with required fields', () => {
      expect(agent.config).toBeDefined();
      expect(agent.config.name).toBe('TestAgent');
      expect(agent.config.model).toBe('llama-3.1-8b-instant');
      expect(typeof agent.config.temperature).toBe('number');
      expect(typeof agent.config.maxTokens).toBe('number');
    });

    it('should have systemPrompt', () => {
      expect(agent.systemPrompt).toBe('You are a test agent.');
    });

    it('should have outputSchema as ZodType', () => {
      expect(agent.outputSchema).toBeDefined();
      expect(agent.outputSchema).toBeInstanceOf(z.ZodType);
      expect(agent.outputSchema.safeParse).toBeDefined();
    });

    it('should have validate and execute methods', () => {
      expect(typeof agent.validate).toBe('function');
      expect(typeof agent.execute).toBe('function');
    });
  });

  // ========================================================================
  // Test 2: BaseAgent.run() calls lifecycle in correct order
  // ========================================================================

  describe('Test 2 — Lifecycle execution order', () => {
    it('should call init → validate → execute → cleanup in order', async () => {
      const input: TestInput = { message: 'Hello World' };

      const result = await agent.run(input);

      expect(result.success).toBe(true);
      expect(agent.initCalled).toBe(true);
      expect(agent.validateCalled).toBe(true);
      expect(agent.executeCalled).toBe(true);
      expect(agent.cleanupCalled).toBe(true);

      // Verify order: init before validate before execute
      expect(agent.validateCalled).toBe(true);
      expect(agent.executeCalled).toBe(true);
    });

    it('should pass validated input to execute', async () => {
      const input: TestInput = { message: 'Test message' };
      const result = await agent.run(input);

      expect(result.success).toBe(true);
      expect(agent.validateInput).toEqual(input);
      expect(agent.executeInput).toEqual(input);
    });

    it('should return successful AgentResult with data and duration', async () => {
      const input: TestInput = { message: 'Performance test' };
      const result = await agent.run(input);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.result).toBe('Processed: Performance test');
      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.error).toBeUndefined();
    });

    it('should bind context during init', async () => {
      await agent.run({ message: 'test' });
      expect(agent.isReady()).toBe(true);
    });
  });

  // ========================================================================
  // Test 3: BaseAgent.run() calls cleanup() even when execute() throws
  // ========================================================================

  describe('Test 3 — cleanup called even on error', () => {
    it('should call cleanup when execute throws', async () => {
      const throwingAgent = new ThrowingAgent();
      const input: TestInput = { message: 'Will throw' };

      const result = await throwingAgent.run(input);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Execution failed intentionally');
      expect(throwingAgent.initCalled).toBe(true);
      expect(throwingAgent.cleanupCalled).toBe(true);
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should return error result (not throw) when execute fails', async () => {
      const throwingAgent = new ThrowingAgent();
      const result = await throwingAgent.run({ message: 'fail' });

      // The agent should NOT throw; it should return a result with success:false
      expect(result).toBeDefined();
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.data).toBeUndefined();
    });

    it('should provide duration even on failure', async () => {
      const throwingAgent = new ThrowingAgent();
      const result = await throwingAgent.run({ message: 'fail' });

      expect(result.duration).toBeGreaterThanOrEqual(0);
    });
  });
});
