/**
 * Upload rhythm scheduler for KDP Connector
 * Phase 6, Wave 1: Max 3 books/day with random jitter enforcement
 */
import { randomInt } from 'crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { resolve } from 'path';
import pino from 'pino';
import cron from 'node-cron';
import type { BookData, UploadSchedule } from './types.js';

const logger = pino.default({ name: 'kdp:scheduler' });
const SCHEDULE_DIR = join(process.cwd(), '.kdp');
const SCHEDULE_FILE = join(SCHEDULE_DIR, 'schedule.json');

export const MAX_PER_DAY = 3;
export const MIN_HOUR_GAP = 2;
export const RANDOM_JITTER_MIN = 30; // minutes
export const RANDOM_JITTER_MAX = 120; // minutes

export interface ScheduleResult {
  status: 'uploading' | 'queued' | 'pending' | 'scheduled';
  scheduledAt?: Date;
  waitMinutes?: number;
}

function loadSchedule(): UploadSchedule {
  if (!existsSync(SCHEDULE_FILE)) {
    return { queue: [], lastUpload: null, todayCount: 0, scheduledUploads: [] };
  }
  const raw = JSON.parse(readFileSync(SCHEDULE_FILE, 'utf-8'));
  return {
    ...raw,
    lastUpload: raw.lastUpload ? new Date(raw.lastUpload) : null,
  };
}

function saveSchedule(schedule: UploadSchedule): void {
  if (!existsSync(SCHEDULE_DIR)) mkdirSync(SCHEDULE_DIR, { recursive: true });
  writeFileSync(SCHEDULE_FILE, JSON.stringify(schedule, null, 2));
}

/** Schedule a book upload respecting rhythm rules */
export async function scheduleUpload(book: BookData): Promise<ScheduleResult> {
  const now = new Date();
  const schedule = loadSchedule();

  // Reset daily count if last upload was on a different day
  if (schedule.lastUpload && schedule.lastUpload.toDateString() !== now.toDateString()) {
    schedule.todayCount = 0;
    saveSchedule(schedule);
  }

  // Check daily limit
  if (schedule.todayCount >= MAX_PER_DAY) {
    logger.info(`Daily limit reached (${MAX_PER_DAY}). Queueing for tomorrow.`);
    schedule.queue.push(book);
    saveSchedule(schedule);
    return { status: 'queued' };
  }

  // Check minimum gap
  if (schedule.lastUpload) {
    const hoursSinceLast = (now.getTime() - schedule.lastUpload.getTime()) / (1000 * 60 * 60);
    if (hoursSinceLast < MIN_HOUR_GAP) {
      const waitMinutes = (MIN_HOUR_GAP - hoursSinceLast) * 60;
      logger.info({ waitMinutes }, `Waiting before next upload`);
      return { status: 'pending', waitMinutes };
    }
  }

  // Add random jitter
  const jitter = randomInt(RANDOM_JITTER_MIN, RANDOM_JITTER_MAX);
  const scheduledAt = new Date(now.getTime() + jitter * 60 * 1000);
  logger.info({ jitterMinutes: jitter, scheduledAt }, 'Upload scheduled');

  return { status: 'scheduled', scheduledAt };
}

/** Get current upload status */
export async function getUploadStatus(): Promise<{
  todayCount: number;
  lastUpload: Date | null;
  queuedCount: number;
}> {
  const schedule = loadSchedule();
  return {
    todayCount: schedule.todayCount,
    lastUpload: schedule.lastUpload,
    queuedCount: schedule.queue.length,
  };
}

/** Queue a book for tomorrow (used after daily limit reached) */
export function queueForTomorrow(book: BookData): void {
  const schedule = loadSchedule();
  schedule.queue.push(book);
  saveSchedule(schedule);
  logger.info({ queueLength: schedule.queue.length }, 'Book queued for tomorrow');
}

/** Mark an upload as complete and update schedule */
export function markUploadComplete(): void {
  const schedule = loadSchedule();
  schedule.lastUpload = new Date();
  schedule.todayCount++;
  saveSchedule(schedule);
  logger.info({ todayCount: schedule.todayCount }, 'Upload marked complete');
}

// Reset counter at midnight
cron.schedule('0 0 * * *', () => {
  const schedule = loadSchedule();
  schedule.todayCount = 0;
  saveSchedule(schedule);
  logger.info('Daily upload counter reset');
});
