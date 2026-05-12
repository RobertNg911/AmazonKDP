/**
 * DependencyResolver — Validates agent inputs before execution
 * Phase 1 (Foundation), Plan 2: CLI + WorkflowEngine
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DependencyResolver } from '../../src/orchestrator/DependencyResolver.js';
import { AgentRegistry } from '../../src/agents/agent-registry.js';
import { ProductContext } from '../../src/shared/state/ProductContext.js';

// ============================================================================
// Fixtures
// ============================================================================

function createMockAgentRegistry(inputKeys: string[], outputKeys: string[]): AgentRegistry {
  const registry = new AgentRegistry();

  // Register via internal map to avoid instantiating abstract agents
  (registry as unknown as Record<string, unknown>).metadata = new Map([
    [
      'test-agent',
      {
        name: 'Test Agent',
        description: 'A test agent',
        inputKeys,
        outputKeys,
      },
    ],
  ]);
  (registry as unknown as Record<string, unknown>).agents = new Map([
    ['test-agent', {}],
  ]);

  return registry;
}

// ============================================================================
// Tests
// ============================================================================

describe('DependencyResolver', () => {
  let context: ProductContext;

  beforeEach(() => {
    context = new ProductContext('test-resolver-pipeline');
  });

  // ========================================================================
  // Test 1: verify returns valid=true when all inputs present
  // ========================================================================

  describe('verify()', () => {
    it('should return valid=true when all required inputs exist in context', () => {
      const registry = createMockAgentRegistry(['niche', 'manuscript'], ['qualityReview']);
      context.set('niche', { topic: 'gratitude journal' });
      context.set('manuscript', { title: 'My Book' });
      const resolver = new DependencyResolver(registry, context);

      const result = resolver.verify('test-agent');

      expect(result.valid).toBe(true);
      expect(result.missing).toEqual([]);
    });

    // ========================================================================
    // Test 2: verify returns missing inputs when absent
    // ========================================================================

    it('should return missing inputs when required context keys are absent', () => {
      const registry = createMockAgentRegistry(['niche', 'manuscript', 'cover'], ['output']);
      // Only set 'niche', leave 'manuscript' and 'cover' unset
      context.set('niche', { topic: 'test' });
      const resolver = new DependencyResolver(registry, context);

      const result = resolver.verify('test-agent');

      expect(result.valid).toBe(false);
      expect(result.missing).toContain('manuscript');
      expect(result.missing).toContain('cover');
      expect(result.missing).not.toContain('niche');
    });

    it('should return empty missing when agent has no inputs', () => {
      const registry = createMockAgentRegistry([], ['niche']);
      const resolver = new DependencyResolver(registry, context);

      const result = resolver.verify('test-agent');

      expect(result.valid).toBe(true);
      expect(result.missing).toEqual([]);
    });
  });

  // ========================================================================
  // Test 3: getExecutionOrder returns agent execution order for phase
  // ========================================================================

  describe('getExecutionOrder()', () => {
    it('should return agents in order for sequential phases', () => {
      const resolver = new DependencyResolver(new AgentRegistry(), context);

      // Phase 0 (niche research) - sequential
      const order = resolver.getExecutionOrder(0);

      expect(Array.isArray(order)).toBe(true);
      expect(order).toContain('niche-hunter');
    });

    it('should return agents for parallel phases', () => {
      const resolver = new DependencyResolver(new AgentRegistry(), context);

      // Phase 1 (creation) - parallel
      const order = resolver.getExecutionOrder(1);

      expect(Array.isArray(order)).toBe(true);
      expect(order).toContain('manuscript-generator');
      expect(order).toContain('cover-designer');
      expect(order).toContain('listing-copywriter');
    });

    it('should return empty array for unknown phase', () => {
      const resolver = new DependencyResolver(new AgentRegistry(), context);

      const result = resolver.getExecutionOrder(99);

      expect(result).toEqual([]);
    });
  });

  // ========================================================================
  // Test 4: handle unknown agent gracefully
  // ========================================================================

  describe('unknown agent', () => {
    it('should return valid=false with agent-not-found when agent not registered', () => {
      const registry = new AgentRegistry();
      // Don't register any agents
      const resolver = new DependencyResolver(registry, context);

      const result = resolver.verify('nonexistent-agent');

      expect(result.valid).toBe(false);
      expect(result.missing).toContain('agent-not-found');
    });
  });
});
