/**
 * Base Agent abstract class (Foundation Phase)
 */

import pino from 'pino';

/**
 * Agent configuration
 */
export interface AgentConfig {
  name: string;
  version: string;
  logLevel?: string;
}

/**
 * Base Agent abstract class
 * All agents extend this class
 */
export abstract class BaseAgent {
  protected name: string;
  protected version: string;
  protected logger: pino.Logger;
  
  constructor(name: string, version: string) {
    this.name = name;
    this.version = version;
    this.logger = pino({
      name: `kdp:${name}`,
      level: process.env.LOG_LEVEL || 'info'
    });
  }
  
  /**
   * Run the agent
   */
  abstract run(): Promise<unknown>;
  
  /**
   * Initialize agent
   */
  async init(): Promise<void> {
    this.logger.info(`${this.name} v${this.version} initialized`);
  }
  
  /**
   * Cleanup agent resources
   */
  async cleanup(): Promise<void> {
    this.logger.info(`${this.name} cleanup complete`);
  }
  
  /**
   * Get agent info
   */
  getInfo(): { name: string; version: string } {
    return { name: this.name, version: this.version };
  }
}