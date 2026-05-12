/**
 * Agent registration — Imported to register all agents with the global registry
 * Run this module at application startup to populate the AgentRegistry
 */
import { agentRegistry } from './agent-registry.js';
import { NicheHunterAgent } from './niche-hunter/NicheHunterAgent.js';

// Register known agents with their input/output context keys
agentRegistry.register('niche-hunter', NicheHunterAgent, {
  inputKeys: [],
  outputKeys: ['niche'],
});

// Future agents will be registered here as they are created:
// agentRegistry.register('manuscript-generator', ManuscriptGeneratorAgent, { ... });
// agentRegistry.register('cover-designer', CoverDesignerAgent, { ... });
// etc.
