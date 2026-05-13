import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  MockJob,
  MockWorker,
  MockQueue,
  mockConnection,
  createMockDLQ,
} from '../../tests/fixtures/mockQueue.js';

describe('mockQueue fixtures', () => {
  describe('MockJob', () => {
    it('should create a job with id, name, data', () => {
      const job = new MockJob('job-1', 'niche-hunter', { niche: 'journal' });
      expect(job.id).toBe('job-1');
      expect(job.name).toBe('niche-hunter');
      expect(job.data).toEqual({ niche: 'journal' });
      expect(job.attemptsMade).toBe(0);
    });

    it('should have default opts', () => {
      const job = new MockJob('job-1', 'test', {});
      expect(job.opts).toEqual({});
    });

    it('should support updateProgress', async () => {
      const job = new MockJob('job-1', 'test', {});
      await expect(job.updateProgress(50)).resolves.toBeUndefined();
    });
  });

  describe('MockWorker', () => {
    it('should emit completed event', () => {
      const worker = new MockWorker('manuscript-gen');
      const completedHandler = vi.fn();
      worker.on('completed', completedHandler);

      const job = new MockJob('job-1', 'manuscript-gen', { bookId: 'book-1' });
      worker.emit('completed', job);

      expect(completedHandler).toHaveBeenCalledWith(job);
    });

    it('should emit failed event', () => {
      const worker = new MockWorker('quality-reviewer');
      const failedHandler = vi.fn();
      worker.on('failed', failedHandler);

      const job = new MockJob('job-1', 'quality-reviewer', { bookId: 'book-1' });
      worker.emit('failed', job, new Error('Quality check failed'));

      expect(failedHandler).toHaveBeenCalled();
    });

    it('should support pause/resume', async () => {
      const worker = new MockWorker('cover-designer');
      await expect(worker.pause()).resolves.toBeUndefined();
      await expect(worker.resume()).resolves.toBeUndefined();
    });

    it('should support off to remove handlers', () => {
      const worker = new MockWorker('listing-copywriter');
      const handler = vi.fn();
      worker.on('completed', handler);
      worker.off('completed', handler);

      const job = new MockJob('job-1', 'listing-copywriter', {});
      worker.emit('completed', job);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('MockQueue', () => {
    it('should add jobs and retrieve them', async () => {
      const queue = new MockQueue('niche-hunter');
      const job = await queue.add('search', { niche: 'journal' });
      expect(job.name).toBe('search');
      expect(job.data).toEqual({ niche: 'journal' });

      const retrieved = await queue.getJob(job.id);
      expect(retrieved?.id).toBe(job.id);
    });

    it('should support addBulk', async () => {
      const queue = new MockQueue('manuscript-gen');
      const jobs = await queue.addBulk([
        { name: 'gen-1', data: { bookId: 'b1' } },
        { name: 'gen-2', data: { bookId: 'b2' } },
      ]);
      expect(jobs).toHaveLength(2);
    });

    it('should support pause/resume/close', async () => {
      const queue = new MockQueue('kdp-connector');
      await expect(queue.pause()).resolves.toBeUndefined();
      await expect(queue.resume()).resolves.toBeUndefined();
      await expect(queue.close()).resolves.toBeUndefined();
    });
  });

  describe('mockConnection', () => {
    it('should return valid connection options', () => {
      const conn = mockConnection();
      expect(conn.host).toBe('localhost');
      expect(conn.port).toBe(6379);
      expect(conn.lazyConnect).toBe(true);
    });
  });

  describe('createMockDLQ', () => {
    it('should create a DLQ with agents:dlq name', () => {
      const dlq = createMockDLQ();
      expect(dlq.name).toBe('agents:dlq');
    });
  });
});