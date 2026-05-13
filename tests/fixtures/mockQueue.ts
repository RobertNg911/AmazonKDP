/**
 * Mock BullMQ Queue/Worker/Job for unit tests without Redis.
 * Provides minimal interface compatibility with BullMQ types.
 */

export interface MockJobOpts {
  attempts?: number;
  backoff?: { type: string; delay?: number };
  failParentOnFailure?: boolean;
}

export class MockJob {
  id: string;
  name: string;
  data: Record<string, unknown>;
  attemptsMade: number;
  opts: MockJobOpts;

  constructor(id: string, name: string, data: Record<string, unknown>, opts: MockJobOpts = {}) {
    this.id = id;
    this.name = name;
    this.data = data;
    this.attemptsMade = 0;
    this.opts = opts;
  }

  updateProgress(_progress: number | Record<string, unknown>): Promise<void> {
    return Promise.resolve();
  }

  log(message: string): void {
    // tslint:disable:no-console
    console.log(`[Job ${this.id}] ${message}`);
  }
}

type WorkerEventHandler = (job: MockJob, ...args: unknown[]) => void;

export class MockWorker {
  name: string;
  private handlers: Map<string, Set<WorkerEventHandler>> = new Map();
  private isPaused = false;

  constructor(name: string, _processor?: (job: MockJob) => Promise<unknown>, _opts?: Record<string, unknown>) {
    this.name = name;
  }

  on(event: string, handler: WorkerEventHandler): this {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);
    return this;
  }

  off(event: string, handler: WorkerEventHandler): this {
    this.handlers.get(event)?.delete(handler);
    return this;
  }

  emit(event: string, job: MockJob, ...args: unknown[]): boolean {
    const handlers = this.handlers.get(event);
    if (!handlers) return false;
    handlers.forEach((h) => h(job, ...args));
    return true;
  }

  async process(data: Record<string, unknown>): Promise<unknown> {
    const job = new MockJob(
      (data.jobId as string) || 'mock-job',
      this.name,
      data,
    );
    // Simulate completion
    setTimeout(() => {
      this.emit('completed', job);
    }, 0);
    return { success: true, jobId: job.id };
  }

  async pause(): Promise<void> {
    this.isPaused = true;
  }

  async resume(): Promise<void> {
    this.isPaused = false;
  }

  async close(): Promise<void> {
    this.handlers.clear();
  }
}

export class MockQueue {
  name: string;
  private jobs: Map<string, MockJob> = new Map();
  private isPaused = false;

  constructor(name: string, _opts?: Record<string, unknown>) {
    this.name = name;
  }

  async add(name: string, data: Record<string, unknown>, opts?: MockJobOpts): Promise<MockJob> {
    const job = new MockJob(`job-${Date.now()}-${Math.random()}`, name, data, opts);
    this.jobs.set(job.id, job);
    return job;
  }

  async addBulk(jobs: Array<{ name: string; data: Record<string, unknown>; opts?: MockJobOpts }>): Promise<MockJob[]> {
    return Promise.all(jobs.map((j) => this.add(j.name, j.data, j.opts)));
  }

  async getJob(id: string): Promise<MockJob | undefined> {
    return this.jobs.get(id);
  }

  async pause(): Promise<void> {
    this.isPaused = true;
  }

  async resume(): Promise<void> {
    this.isPaused = false;
  }

  async close(): Promise<void> {
    this.jobs.clear();
  }
}

/**
 * Factory to create mock Redis connection options for BullMQ.
 */
export function mockConnection() {
  return { host: 'localhost', port: 6379, lazyConnect: true };
}

/**
 * Create a DLQ mock for testing.
 */
export function createMockDLQ() {
  return new MockQueue('agents:dlq');
}