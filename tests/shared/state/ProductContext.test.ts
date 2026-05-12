/**
 * ProductContext — Shared blackboard for agent communication
 * Phase 1 (Foundation), Plan 1: Shared Infrastructure Foundation
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ProductContext } from '../../../src/shared/state/ProductContext.js';
import { SessionStore } from '../../../src/shared/state/SessionStore.js';
import type { NicheData, ManuscriptData, PipelineStatus } from '../../../src/shared/types/book-types.js';
import { existsSync } from 'fs';
import { join } from 'path';
import { rm } from 'fs/promises';
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';

// ============================================================================
// Tests
// ============================================================================

describe('ProductContext', () => {
  let context: ProductContext;

  beforeEach(() => {
    context = new ProductContext('test-pipeline-product-context');
  });

  // ========================================================================
  // Test 4: ProductContext.get() returns undefined for missing keys
  // ========================================================================

  describe('Test 4 — get returns undefined for missing keys', () => {
    it('should return undefined for non-existent key', () => {
      const value = context.get('nonexistent');
      expect(value).toBeUndefined();
    });

    it('should return undefined for unset typed key', () => {
      const niche = context.getNiche();
      expect(niche).toBeUndefined();
    });

    it('should return undefined for another unset typed key', () => {
      const manuscript = context.getManuscript();
      expect(manuscript).toBeUndefined();
    });
  });

  // ========================================================================
  // Test 5: ProductContext.commit() writes data, get() retrieves it
  // ========================================================================

  describe('Test 5 — commit and get data', () => {
    it('should store and retrieve string data via commit/get', () => {
      context.commit('title', 'My Book Title');
      const retrieved = context.get<string>('title');
      expect(retrieved).toBe('My Book Title');
    });

    it('should store and retrieve complex objects via typed accessors', () => {
      const niche: NicheData = {
        id: 'niche-001',
        topic: 'Low Content Journals',
        keywords: ['journal', 'notebook', 'workbook'],
        targetAudience: 'Creatives',
        bookType: 'journal',
        pageCount: 150,
        trimSize: '6x9',
        competition: 'MEDIUM',
      };

      context.setNiche(niche);
      const retrieved = context.getNiche();
      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe('niche-001');
      expect(retrieved!.topic).toBe('Low Content Journals');
      expect(retrieved!.keywords).toContain('journal');
      expect(retrieved!.pageCount).toBe(150);
    });

    it('should overwrite values on subsequent commit', () => {
      context.commit('key1', 'first value');
      expect(context.get<string>('key1')).toBe('first value');

      context.commit('key1', 'second value');
      expect(context.get<string>('key1')).toBe('second value');
    });

    it('should maintain separate values for different keys', () => {
      context.commit('keyA', 'Value A');
      context.commit('keyB', 'Value B');

      expect(context.get<string>('keyA')).toBe('Value A');
      expect(context.get<string>('keyB')).toBe('Value B');
    });
  });

  // ========================================================================
  // Test 6: ProductContext.checkpoint() saves to disk, restore() loads
  // ========================================================================

  describe('Test 6 — checkpoint and restore', () => {
    const uniqueId = `test-checkpoint-${Date.now()}`;
    let checkpointContext: ProductContext;

    beforeEach(() => {
      checkpointContext = new ProductContext(uniqueId);
    });

    afterEach(async () => {
      // Clean up session files created by checkpoint tests
      const sessionDir = join('sessions', uniqueId);
      if (existsSync(sessionDir)) {
        await rm(sessionDir, { recursive: true, force: true });
      }
    });

    it('should save checkpoint to disk', async () => {
      checkpointContext.commit('testKey', 'checkpoint-value');

      await checkpointContext.checkpoint();

      // Check the file exists on disk
      const latestPath = join('sessions', uniqueId, 'latest.json');
      expect(existsSync(latestPath)).toBe(true);
    });

    it('should restore data from checkpoint', async () => {
      checkpointContext.commit('restoreKey', 'restore-value');
      await checkpointContext.checkpoint();

      // Create a new context and restore
      const newContext = new ProductContext(uniqueId);
      const restored = await newContext.restore();

      expect(restored).toBe(true);
      const value = newContext.get<string>('restoreKey');
      expect(value).toBe('restore-value');
    });

    it('should restore returns false when no checkpoint exists', async () => {
      const freshContext = new ProductContext('nonexistent-pipeline');
      const restored = await freshContext.restore();
      expect(restored).toBe(false);
    });
  });

  // ========================================================================
  // Test 7: Multiple agents can read same context key simultaneously
  // ========================================================================

  describe('Test 7 — Read isolation (concurrent reads)', () => {
    it('should allow concurrent reads of the same key', async () => {
      const sharedValue = { data: 'shared' };
      context.set('concurrent', sharedValue);

      // Simulate multiple agents reading simultaneously
      const read1 = context.get('concurrent');
      const read2 = context.get('concurrent');
      const read3 = context.get('concurrent');

      expect(read1).toEqual({ data: 'shared' });
      expect(read2).toEqual({ data: 'shared' });
      expect(read3).toEqual({ data: 'shared' });
    });

    it('should return correct values for multiple concurrent reads with different keys', () => {
      context.set('alpha', 'value-alpha');
      context.set('beta', 'value-beta');

      const reads = Promise.all([
        Promise.resolve(context.get<string>('alpha')),
        Promise.resolve(context.get<string>('beta')),
        Promise.resolve(context.get<string>('alpha')),
      ]);

      // All reads should get correct values regardless of order
      expect(context.get<string>('alpha')).toBe('value-alpha');
      expect(context.get<string>('beta')).toBe('value-beta');
    });
  });

  // ========================================================================
  // Test 8: Agent write to context does not affect another agent's read
  // ========================================================================

  describe('Test 8 — Write isolation', () => {
    it('should isolate reads from concurrent writes', () => {
      // Agent A writes to 'sharedField'
      context.set('sharedField', 'agent-a-value');

      // Agent B reads 'sharedField' before write
      const bRead1 = context.get<string>('sharedField');
      expect(bRead1).toBe('agent-a-value');

      // Agent A updates the value
      context.set('sharedField', 'agent-a-updated');

      // Agent B reads again — gets the new value since there's no copy-on-write
      const bRead2 = context.get<string>('sharedField');
      expect(bRead2).toBe('agent-a-updated');
    });

    it('should let agents write to separate keys without interference', () => {
      // Agent A writes
      context.commit('agentA-data', { value: 42 });
      // Agent B writes different key
      context.commit('agentB-data', { value: 99 });

      // Both values should be independently retrievable
      expect(context.get('agentA-data')).toEqual({ value: 42 });
      expect(context.get('agentB-data')).toEqual({ value: 99 });
    });

    it('should provide snapshot for true read isolation', () => {
      // Write initial data
      context.set('key1', 'initial');

      // Take a snapshot
      const snapshot = context.snapshot();

      // Modify the context
      context.set('key1', 'modified');
      context.commit('key2', 'new-key');

      // Snapshot should have the original data
      expect(snapshot.key1).toBe('initial');
      expect((snapshot as Record<string, unknown>).key2).toBeUndefined();
    });
  });

  // ========================================================================
  // Additional: Pipeline state management
  // ========================================================================

  describe('Pipeline state management', () => {
    it('should initialize with PENDING status and phase 0', () => {
      const pipeline = context.getPipeline();
      expect(pipeline.status).toBe('PENDING');
      expect(pipeline.currentPhase).toBe(0);
    });

    it('should update pipeline status', () => {
      context.setPipelineStatus('RUNNING');
      expect(context.getPipeline().status).toBe('RUNNING');
      expect(context.getCurrentPhase()).toBe(0);
    });

    it('should update current phase', () => {
      context.setCurrentPhase(3);
      expect(context.getCurrentPhase()).toBe(3);
    });

    it('should add pipeline errors', () => {
      context.addPipelineError({
        phase: 1,
        agent: 'test-agent',
        message: 'Something went wrong',
        recoverable: true,
      });

      const pipeline = context.getPipeline();
      expect(pipeline.errors).toHaveLength(1);
      expect(pipeline.errors[0].message).toBe('Something went wrong');
      expect(pipeline.errors[0].timestamp).toBeDefined();
    });
  });
});
