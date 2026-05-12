/**
 * DependencyResolver — Validates agent inputs before execution
 * Checks that all required context keys exist before running an agent
 */
import { AgentRegistry } from '../agents/agent-registry.js';
import { ProductContext } from '../shared/state/ProductContext.js';
import { PIPELINE_PHASES } from '../shared/types/agent-types.js';

export interface VerificationResult {
  valid: boolean;
  missing: string[];
}

export class DependencyResolver {
  private registry: AgentRegistry;
  private context: ProductContext;

  constructor(registry: AgentRegistry, context: ProductContext) {
    this.registry = registry;
    this.context = context;
  }

  /**
   * Verify that all required inputs exist for an agent
   * Returns { valid: true } if all inputs are present,
   * otherwise { valid: false, missing: string[] }
   */
  verify(agentName: string): VerificationResult {
    const metadata = this.registry.getMetadata(agentName);
    if (!metadata) {
      return { valid: false, missing: ['agent-not-found'] };
    }

    const missing: string[] = [];
    for (const key of metadata.inputKeys) {
      const value = this.context.get(key);
      if (value === undefined) {
        missing.push(key);
      }
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  /**
   * Get the execution order of agents for a given phase
   * Returns agent names in the order they should execute
   */
  getExecutionOrder(phase: number): string[] {
    const phaseDef = PIPELINE_PHASES.find(p => p.id === phase);
    if (!phaseDef) return [];
    return phaseDef.agents;
  }
}
