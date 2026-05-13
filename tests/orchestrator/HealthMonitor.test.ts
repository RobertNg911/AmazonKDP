import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HealthMonitor } from '../../src/orchestrator/HealthMonitor.js';
import { MockWorker, MockJob, MockQueue } from '../fixtures/mockQueue.js';
import { AgentType } from '../../src/orchestrator/PipelineTypes.js';

describe('HealthMonitor', () => {
  let healthMonitor: HealthMonitor;
  let dlq: MockQueue;
  let nicheWorker: MockWorker;
  let manuscriptWorker: MockWorker;

  beforeEach(() => {
    dlq = new MockQueue('agents:dlq');
    healthMonitor = new HealthMonitor(dlq as unknown as Parameters<typeof HealthMonitor>[0]);

    nicheWorker = new MockWorker('niche-hunter');
    manuscriptWorker = new MockWorker('manuscript-gen');

    healthMonitor.registerQueue('niche-hunter', new MockQueue('niche-hunter') as unknown as Parameters<typeof healthMonitor.registerQueue>[1]);
    healthMonitor.registerQueue('manuscript-gen', new MockQueue('manuscript-gen') as unknown as Parameters<typeof healthMonitor.registerQueue>[1]);
  });

  describe('setup', () => {
    it('should subscribe to worker completed and failed events', () => {
      const workers = [
        { name: 'niche-hunter', on: (e: string, h: (...a: unknown[]) => void) => nicheWorker.on(e, h as never) },
        { name: 'manuscript-gen', on: (e: string, h: (...a: unknown[]) => void) => manuscriptWorker.on(e, h as never) },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];

      healthMonitor.setup(workers);

      const job1 = new MockJob('job-1', 'niche-hunter', { niche: 'journal' });
      nicheWorker.emit('completed', job1);

      const health = healthMonitor.getHealth();
      expect(health['niche-hunter'].successCount).toBe(1);
    });

    it('should record failure on failed event', () => {
      const workers = [
        { name: 'niche-hunter', on: (e: string, h: (...a: unknown[]) => void) => nicheWorker.on(e, h as never) },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];

      healthMonitor.setup(workers);

      const job1 = new MockJob('job-1', 'niche-hunter', { niche: 'journal' });
      nicheWorker.emit('failed', job1, new Error('Connection timeout'));

      const health = healthMonitor.getHealth();
      expect(health['niche-hunter'].failureCount).toBe(1);
    });
  });

  describe('recordSuccess', () => {
    it('should increment success count for agent', () => {
      const workers = [
        { name: 'niche-hunter', on: (e: string, h: (...a: unknown[]) => void) => nicheWorker.on(e, h as never) },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];
      healthMonitor.setup(workers);

      const job1 = new MockJob('job-1', 'niche-hunter', {});
      nicheWorker.emit('completed', job1);
      const job2 = new MockJob('job-2', 'niche-hunter', {});
      nicheWorker.emit('completed', job2);

      const health = healthMonitor.getHealth();
      expect(health['niche-hunter'].successCount).toBe(2);
      expect(health['niche-hunter'].lastSuccess).toBeDefined();
    });
  });

  describe('recordFailure', () => {
    it('should increment failure count for agent', () => {
      const workers = [
        { name: 'niche-hunter', on: (e: string, h: (...a: unknown[]) => void) => nicheWorker.on(e, h as never) },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];
      healthMonitor.setup(workers);

      const job1 = new MockJob('job-1', 'niche-hunter', {});
      nicheWorker.emit('failed', job1, new Error('API error'));
      const job2 = new MockJob('job-2', 'niche-hunter', {});
      nicheWorker.emit('failed', job2, new Error('Timeout'));

      const health = healthMonitor.getHealth();
      expect(health['niche-hunter'].failureCount).toBe(2);
      expect(health['niche-hunter'].lastFailure).toBeDefined();
    });
  });

  describe('getHealth', () => {
    it('should return AgentHealthReport with all agent metrics', () => {
      const health = healthMonitor.getHealth();
      expect(health['niche-hunter']).toBeDefined();
      expect(health['manuscript-gen']).toBeDefined();
      expect(typeof health['niche-hunter'].successCount).toBe('number');
      expect(typeof health['niche-hunter'].failureCount).toBe('number');
    });
  });

  describe('DLQ routing', () => {
    it('should route exhausted jobs to DLQ (via mock DLQ add)', async () => {
      const workers = [
        { name: 'niche-hunter', on: (e: string, h: (...a: unknown[]) => void) => nicheWorker.on(e, h as never) },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];
      healthMonitor.setup(workers);

      const exhaustedJob = new MockJob('job-1', 'niche-hunter', { niche: 'journal' });
      exhaustedJob.attemptsMade = 3;
      nicheWorker.emit('failed', exhaustedJob, new Error('Max retries exceeded'));

      // Mock DLQ records the add internally
      const dlqJobs = (dlq as unknown as { jobs: Map<string, MockJob> }).jobs;
      expect(dlqJobs.size).toBeGreaterThan(0);
    });
  });

  describe('rate-limit handling', () => {
    it('should pause queue on 429 rate-limit error', async () => {
      const pausedQueues: string[] = [];
      const mockQueue = {
        name: 'listing-copywriter',
        pause: vi.fn(async () => pausedQueues.push('listing-copywriter')),
        resume: vi.fn(),
      } as unknown as Parameters<typeof healthMonitor.registerQueue>[1];

      healthMonitor.registerQueue('listing-copywriter', mockQueue);

      const workers = [
        {
          name: 'listing-copywriter',
          on: (e: string, h: (...a: unknown[]) => void) => {
            if (e === 'failed') {
              // Simulate 429 error
              const job = new MockJob('job-1', 'listing-copywriter', {});
              h(job, new Error('429 Too Many Requests'));
            }
          },
        },
      ] as unknown as Parameters<typeof healthMonitor.setup>[0];

      healthMonitor.setup(workers);

      // Trigger the rate limit
      const rateLimitJob = new MockJob('job-rl', 'listing-copywriter', {});
      rateLimitJob.attemptsMade = 1;
      nicheWorker.emit('failed', rateLimitJob, new Error('429 rate limit exceeded'));

      expect(mockQueue.pause).toHaveBeenCalled();
    });
  });
});