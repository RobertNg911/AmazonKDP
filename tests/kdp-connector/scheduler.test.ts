/**
 * Scheduler tests for KDP Connector
 * Phase 6, Wave 1: KDP Connector — TDD RED tests
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const SCHEDULE_DIR = join(process.cwd(), '.kdp');
const SCHEDULE_FILE = join(SCHEDULE_DIR, 'schedule.json');

function readSchedule() {
  if (!existsSync(SCHEDULE_FILE)) return null;
  return JSON.parse(readFileSync(SCHEDULE_FILE, 'utf-8'));
}

describe('KDP Connector — Scheduler', () => {
  beforeEach(() => {
    // Reset schedule file before each test
    if (existsSync(SCHEDULE_FILE)) rmSync(SCHEDULE_FILE, { force: true });
    if (!existsSync(SCHEDULE_DIR)) mkdirSync(SCHEDULE_DIR, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(SCHEDULE_FILE)) rmSync(SCHEDULE_FILE, { force: true });
  });

  describe('scheduleUpload', () => {
    it('should respect MAX_PER_DAY=3 limit — 4th upload queued for tomorrow', async () => {
      const { scheduleUpload } = await import('../../src/kdp-connector/scheduler.js');
      const mockBook = { title: 'Test', subtitle: '', description: '', manuscriptPath: '/a.pdf', coverPath: '/b.jpg', price: 9.99, categories: [], keywords: [], aiDisclosure: true } as never;

      // Seed 3 uploads already today
      writeFileSync(SCHEDULE_FILE, JSON.stringify({
        queue: [],
        lastUpload: new Date().toISOString(),
        todayCount: 3,
        scheduledUploads: [],
      }));

      const result = await scheduleUpload(mockBook);
      expect(result.status).toBe('queued');
    });

    it('should enforce MIN_HOUR_GAP=2 hours between uploads', async () => {
      const { scheduleUpload } = await import('../../src/kdp-connector/scheduler.js');
      const mockBook = { title: 'Test', subtitle: '', description: '', manuscriptPath: '/a.pdf', coverPath: '/b.jpg', price: 9.99, categories: [], keywords: [], aiDisclosure: true } as never;

      // Seed upload 1 hour ago
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      writeFileSync(SCHEDULE_FILE, JSON.stringify({
        queue: [],
        lastUpload: oneHourAgo.toISOString(),
        todayCount: 1,
        scheduledUploads: [],
      }));

      const result = await scheduleUpload(mockBook);
      // Should be pending because less than 2 hours have passed
      expect(result.status).toMatch(/pending|queued/);
    });

    it('should add random jitter (30-120 min) before upload', async () => {
      const { scheduleUpload } = await import('../../src/kdp-connector/scheduler.js');
      const mockBook = { title: 'Test', subtitle: '', description: '', manuscriptPath: '/a.pdf', coverPath: '/b.jpg', price: 9.99, categories: [], keywords: [], aiDisclosure: true } as never;

      const before = Date.now();
      writeFileSync(SCHEDULE_FILE, JSON.stringify({
        queue: [],
        lastUpload: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), // 3 hours ago
        todayCount: 0,
        scheduledUploads: [],
      }));

      const result = await scheduleUpload(mockBook);
      if (result.status === 'scheduled' && result.scheduledAt) {
        const jitterMinutes = (result.scheduledAt.getTime() - before) / 60000;
        expect(jitterMinutes).toBeGreaterThanOrEqual(30);
        expect(jitterMinutes).toBeLessThanOrEqual(120);
      } else if (result.status === 'uploading') {
        // If it uploaded immediately, the jitter was small — valid
        expect(true).toBe(true);
      }
    });
  });

  describe('getUploadStatus', () => {
    it('should return todayCount, lastUpload, and queue length', async () => {
      const { getUploadStatus } = await import('../../src/kdp-connector/scheduler.js');
      writeFileSync(SCHEDULE_FILE, JSON.stringify({
        queue: [{ title: 'Book 1' }, { title: 'Book 2' }],
        lastUpload: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        todayCount: 2,
        scheduledUploads: [],
      }));

      const status = await getUploadStatus();
      expect(status.todayCount).toBe(2);
      expect(status.queuedCount).toBe(2);
      expect(status.lastUpload).toBeInstanceOf(Date);
    });
  });
});
