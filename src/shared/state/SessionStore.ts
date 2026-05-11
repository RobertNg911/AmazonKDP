// Session store for pipeline checkpoint/restore functionality

import { writeFile, readFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import type { ContextSchema } from './ProductContext.js';
import { logger } from '../logger.js';

const SESSIONS_DIR = 'sessions';

export class SessionStore {
  /**
   * Save context to disk as a checkpoint
   */
  static async save(pipelineId: string, data: ContextSchema): Promise<string> {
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
  static async load(pipelineId: string): Promise<ContextSchema | null> {
    const latestPath = join(SESSIONS_DIR, pipelineId, 'latest.json');

    if (!existsSync(latestPath)) {
      logger.debug({ pipelineId }, 'No checkpoint found');
      return null;
    }

    const content = await readFile(latestPath, 'utf-8');
    return JSON.parse(content) as ContextSchema;
  }

  /**
   * Load a specific checkpoint by filename
   */
  static async loadCheckpoint(pipelineId: string, filename: string): Promise<ContextSchema | null> {
    const filepath = join(SESSIONS_DIR, pipelineId, filename);

    if (!existsSync(filepath)) {
      return null;
    }

    const content = await readFile(filepath, 'utf-8');
    return JSON.parse(content) as ContextSchema;
  }

  /**
   * List all checkpoints for a pipeline
   */
  static list(pipelineId: string): string[] {
    const dir = join(SESSIONS_DIR, pipelineId);

    if (!existsSync(dir)) {
      return [];
    }

    // Synchronous read for simplicity - only used for CLI status command
    // In production, this would be async
    const { readdirSync } = require('fs');
    try {
      return readdirSync(dir)
        .filter((f: string) => f.endsWith('.json') && f !== 'latest.json')
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }
}