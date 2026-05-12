// Agent registry for managing available agents and their metadata

import { BaseAgent } from './BaseAgent.js';

export interface AgentMetadata {
  name: string;
  description: string;
  inputKeys: string[];
  outputKeys: string[];
}

export class AgentRegistry {
  private agents: Map<string, typeof BaseAgent> = new Map();
  private metadata: Map<string, AgentMetadata> = new Map();

  /**
   * Register an agent class with optional metadata overrides
   */
  register<TInput, TOutput>(
    name: string,
    agentClass: typeof BaseAgent & { new (): BaseAgent<TInput, TOutput> },
    overrides?: { inputKeys?: string[]; outputKeys?: string[] }
  ): void {
    this.agents.set(name, agentClass);

    // Create metadata from the class (with overrides)
    const instance = new agentClass();
    this.metadata.set(name, {
      name: instance.config.name,
      description: instance.systemPrompt.slice(0, 100) + '...',
      inputKeys: overrides?.inputKeys ?? [],
      outputKeys: overrides?.outputKeys ?? [],
    });
  }

  /**
   * Get an agent class by name
   */
  get(name: string): typeof BaseAgent | undefined {
    return this.agents.get(name);
  }

  /**
   * Create a new instance of an agent
   */
  createInstance<TInput, TOutput>(name: string): BaseAgent<TInput, TOutput> | undefined {
    const AgentClass = this.agents.get(name);
    if (!AgentClass) return undefined;
    return new AgentClass() as BaseAgent<TInput, TOutput>;
  }

  /**
   * List all registered agent names
   */
  list(): string[] {
    return Array.from(this.agents.keys());
  }

  /**
   * Get metadata for an agent
   */
  getMetadata(name: string): AgentMetadata | undefined {
    return this.metadata.get(name);
  }

  /**
   * List all agent metadata
   */
  listMetadata(): AgentMetadata[] {
    return Array.from(this.metadata.values());
  }

  /**
   * Get required input keys for an agent
   */
  getInputs(name: string): string[] {
    return this.metadata.get(name)?.inputKeys ?? [];
  }

  /**
   * Get output keys that an agent writes to context
   */
  getOutputs(name: string): string[] {
    return this.metadata.get(name)?.outputKeys ?? [];
  }
}

// Global registry instance
export const agentRegistry = new AgentRegistry();