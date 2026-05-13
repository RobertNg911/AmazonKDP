// Session store for pipeline checkpoint/restore functionality

import { writeFile, readFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { logger } from '../logger.js';

const SESSIONS_DIR = 'sessions';

export interface SessionData {
  pipeline?: {
    status: string;
    currentPhase: number;
    errors: Array<{
      phase: number;
      agent?: string;
      message: string;
      timestamp: string;
      recoverable: boolean;
    }>;
    startedAt: string;
    completedAt?: string;
    checkpointPath: string;
  };
  [key: string]: unknown;
}

export class SessionStore {
  /**
   * Save context to disk as a checkpoint
   */
  static async save(pipelineId: string, data: SessionData): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dir = join(SESSIONS_DIR, pipelineId);
    const filename = `${timestamp}.json`;
    const filepath = join(dir, filename);

    await mkdir(dir, { recursive: true });
    await writeFile(filepath, JSON.stringify(data, null, 2), 'utf-8');
    logger.info({ pipelineId, filepath }, 'Session checkpoint saved');

    // Write as latest checkpoint too
    const latestPath = join(dir, 'latest.json');
    await writeFile(latestPath, JSON.stringify(data, null, 2), 'utf-8');

    return filepath;
  }

  /**
   * Load the latest checkpoint for a pipeline
   */
  static async load(pipelineId: string): Promise<SessionData | null> {
    const latestPath = join(SESSIONS_DIR, pipelineId, 'latest.json');

    if (!existsSync(latestPath)) {
      logger.debug({ pipelineId }, 'No checkpoint found');
      return null;
    }

    try {
      const content = await readFile(latestPath, 'utf-8');
      return JSON.parse(content) as SessionData;
    } catch {
      return null;
    }
  }

  /**
   * Load a specific checkpoint by filename
   */
  static async loadCheckpoint(pipelineId: string, filename: string): Promise<SessionData | null> {
    const filepath = join(SESSIONS_DIR, pipelineId, filename);

    if (!existsSync(filepath)) {
      return null;
    }

    try {
      const content = await readFile(filepath, 'utf-8');
      return JSON.parse(content) as SessionData;
    } catch {
      return null;
    }
  }

  /**
   * List all checkpoints for a pipeline (excluding latest.json)
   */
  static list(pipelineId: string): string[] {
    const dir = join(SESSIONS_DIR, pipelineId);

    if (!existsSync(dir)) {
      return [];
    }

    try {
      const { readdirSync } = require('fs');
      return readdirSync(dir)
        .filter((f: string) => f.endsWith('.json') && f !== 'latest.json')
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }
}