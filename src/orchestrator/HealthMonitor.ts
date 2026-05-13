import type { Worker, Queue, Job } from 'bullmq';
import type { AgentType, AgentHealthMetrics, AgentHealthReport, PipelineError } from './PipelineTypes.js';
import { pino, Logger } from 'pino';

export class HealthMonitor {
  private metrics = new Map<AgentType, AgentHealthMetrics>();
  private queues = new Map<AgentType, Queue>();
  private dlq: Queue;
  private logger: Logger;
  private rateLimitPauseDuration = 30_000; // 30 seconds

  constructor(dlqQueue: Queue, logger?: Logger) {
    this.dlq = dlqQueue;
    this.logger = logger ?? pino({ name: 'HealthMonitor' });
  }

  /**
   * Register a queue for rate-limit pausing.
   */
  registerQueue(agentType: AgentType, queue: Queue): void {
    this.queues.set(agentType, queue);
    this.ensureMetrics(agentType);
  }

  /**
   * Subscribe to Worker events for health tracking.
   */
  setup(workers: Array<{ name: string; on: (event: string, handler: (...args: unknown[]) => void) => unknown }>): void {
    for (const worker of workers) {
      const agentType = worker.name as AgentType;
      this.ensureMetrics(agentType);

      worker.on('completed', (job: Job) => {
        this.recordSuccess(agentType, job as Job);
      });

      worker.on('failed', async (job: Job | undefined, err: Error) => {
        if (!job) return;
        this.recordFailure(agentType, job as Job, err);

        // After all retries exhausted → DLQ
        const maxAttempts = (job as Job).opts.attempts ?? 1;
        if ((job as Job).attemptsMade >= maxAttempts) {
          await this.routeToDLQ(job as Job, err);
        }

        // Groq rate limit → pause queue
        if (err.message.includes('429') || err.message.toLowerCase().includes('rate limit')) {
          await this.pauseForRateLimit(agentType);
        }
      });
    }
  }

  /**
   * Increment success counter and update latency metrics.
   */
  recordSuccess(agentType: AgentType, job: Job): void {
    this.ensureMetrics(agentType);
    const metrics = this.metrics.get(agentType)!;
    metrics.successCount++;
    metrics.lastSuccess = new Date().toISOString();

    this.logger.info(
      { jobId: job.id, agentType, attempts: job.attemptsMade },
      'Job completed successfully',
    );
  }

  /**
   * Increment failure counter.
   */
  recordFailure(agentType: AgentType, job: Job, err: Error): void {
    this.ensureMetrics(agentType);
    const metrics = this.metrics.get(agentType)!;
    metrics.failureCount++;
    metrics.lastFailure = new Date().toISOString();

    this.logger.error(
      { jobId: job.id, agentType, error: err.message, attempts: job.attemptsMade },
      'Job failed',
    );
  }

  /**
   * Move a permanently failed job to the DLQ.
   */
  async routeToDLQ(job: Job, err: Error): Promise<void> {
    this.logger.warn({ jobId: job.id, jobName: job.name, error: err.message }, 'Routing to DLQ');
    await this.dlq.add(`dlq-${job.id}`, {
      ...job.data,
      _failedReason: err.message,
      _failedAt: new Date().toISOString(),
      _originalJobId: job.id,
    });
  }

  /**
   * Pause an agent's queue for rate-limit recovery.
   */
  async pauseForRateLimit(agentType: AgentType): Promise<void> {
    const queue = this.queues.get(agentType);
    if (!queue) return;

    this.logger.warn({ agentType }, 'Pausing queue for rate limit');
    await queue.pause();

    setTimeout(async () => {
      try {
        await queue.resume();
        this.logger.info({ agentType }, 'Queue resumed after rate limit pause');
      } catch (err) {
        this.logger.error({ agentType, err }, 'Failed to resume queue');
      }
    }, this.rateLimitPauseDuration);
  }

  /**
   * Get current health metrics for all agents.
   */
  getHealth(): AgentHealthReport {
    const report: AgentHealthReport = {} as AgentHealthReport;
    for (const [agentType, metrics] of this.metrics) {
      report[agentType] = { ...metrics };
    }
    return report;
  }

  private ensureMetrics(agentType: AgentType): void {
    if (!this.metrics.has(agentType)) {
      this.metrics.set(agentType, {
        successCount: 0,
        failureCount: 0,
        avgLatencyMs: 0,
      });
    }
  }
}