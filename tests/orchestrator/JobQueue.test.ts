import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  initConnection,
  getQueue,
  createAgentQueues,
  closeAllQueues,
} from '../../src/orchestrator/JobQueue.js';
import { AgentType } from '../../src/orchestrator/PipelineTypes.js';

const mockConnectionOpts = { host: 'localhost', port: 6379 };

describe('JobQueue', () => {
  beforeEach(() => {
    closeAllQueues();
  });

  afterEach(() => {
    closeAllQueues();
  });

  describe('initConnection', () => {
    it('should set connection options', () => {
      initConnection(mockConnectionOpts);
      expect(() => getQueue('niche-hunter')).not.toThrow();
    });

    it('should throw if getQueue called before init', () => {
      expect(() => getQueue('niche-hunter')).toThrow('JobQueue not initialized');
    });
  });

  describe('createAgentQueues', () => {
    it('should create queues for all 7 agent types', () => {
      const queues = createAgentQueues(mockConnectionOpts);
      const agentTypes: AgentType[] = [
        'niche-hunter',
        'manuscript-gen',
        'cover-designer',
        'listing-copywriter',
        'quality-reviewer',
        'kdp-connector',
        'ads-manager',
      ];
      for (const agentType of agentTypes) {
        expect(queues[agentType]).toBeDefined();
      }
    });
  });

  describe('getQueue singleton', () => {
    it('should return the same queue instance on repeated calls', () => {
      initConnection(mockConnectionOpts);
      const queue1 = getQueue('manuscript-gen');
      const queue2 = getQueue('manuscript-gen');
      expect(queue1).toBe(queue2);
    });

    it('should return separate instances for different agent types', () => {
      initConnection(mockConnectionOpts);
      const q1 = getQueue('niche-hunter');
      const q2 = getQueue('manuscript-gen');
      expect(q1).not.toBe(q2);
    });
  });

  describe('closeAllQueues', () => {
    it('should clear all queue references', async () => {
      createAgentQueues(mockConnectionOpts);
      await closeAllQueues();
      expect(() => getQueue('niche-hunter')).toThrow('JobQueue not initialized');
    });
  });
});