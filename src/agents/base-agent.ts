/**
 * BaseAgent — abstract agent with lifecycle hooks
 * Phase 6 — KDP Connector + Ads Manager
 * Built for: KDPConnectorAgent, AdsManagerAgent
 */

import pino from 'pino';
import type { AgentResult } from '../shared/product-context.js';

export interface BaseAgentConfig {
  name: string;
  verbose?: boolean;
}

export abstract class BaseAgent {
  protected name: string;
  protected logger: pino.Logger;
  protected verbose: boolean;

  constructor(config: BaseAgentConfig) {
    this.name = config.name;
    this.verbose = config.verbose ?? false;
    this.logger = pino.default({
      name: `agent:${this.name}`,
      level: this.verbose ? 'debug' : 'info',
    });
  }

  /** Initialize agent — load credentials, set up client */
  async init(): Promise<void> {
    this.logger.info('Initializing agent');
    await this.onInit();
  }

  /** Run agent main logic */
  async run(input?: unknown): Promise<AgentResult> {
    const start = Date.now();
    try {
      this.logger.info('Running agent', { input });
      await this.onRun(input);
      return {
        success: true,
        data: this.onGetResult(),
        durationMs: Date.now() - start,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error({ error: message }, 'Agent run failed');
      return {
        success: false,
        error: message,
        durationMs: Date.now() - start,
      };
    }
  }

  /** Cleanup — close browser, close client, persist state */
  async cleanup(): Promise<void> {
    this.logger.info('Cleaning up agent');
    await this.onCleanup();
  }

  /** Lifecycle hook: initialization logic */
  protected async onInit(): Promise<void> {}

  /** Lifecycle hook: main run logic */
  protected abstract onRun(input?: unknown): Promise<void>;

  /** Lifecycle hook: cleanup logic */
  protected async onCleanup(): Promise<void> {}

  /** Get agent result data */
  protected onGetResult(): unknown {
    return undefined;
  }
}
