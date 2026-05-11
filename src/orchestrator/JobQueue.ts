import { Queue, ConnectionOptions } from 'bullmq';
import { AgentType, AgentQueueMap } from './PipelineTypes.js';

const queues: Partial<AgentQueueMap> = {};
let connectionOptions: ConnectionOptions | null = null;

/**
 * Initialize connection options. Must be called before getQueue.
 */
export function initConnection(opts: ConnectionOptions): void {
  connectionOptions = opts;
}

/**
 * Create/get a singleton Queue for a given agent type.
 */
export function getQueue(agentType: AgentType): Queue {
  if (!connectionOptions) {
    throw new Error('JobQueue not initialized. Call initConnection() first.');
  }
  if (!queues[agentType]) {
    queues[agentType] = new Queue(agentType, { connection: connectionOptions });
  }
  return queues[agentType] as Queue;
}

/**
 * Create all agent queues with the given Redis connection.
 */
export function createAgentQueues(opts: ConnectionOptions): AgentQueueMap {
  initConnection(opts);
  const map = {} as AgentQueueMap;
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
    map[agentType] = getQueue(agentType);
  }
  return map;
}

/**
 * Close all queue connections.
 */
export async function closeAllQueues(): Promise<void> {
  await Promise.all(Object.values(queues).map((q) => q?.close()));
  Object.keys(queues).forEach((k) => delete queues[k as AgentType]);
  connectionOptions = null;
}

export { Queue };
export type { AgentQueueMap };