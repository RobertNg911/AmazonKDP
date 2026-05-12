/**
 * Amazon KDP Automation CLI
 * kdp — Command-line tool for running the KDP automation pipeline
 *
 * Usage:
 *   kdp run <agent>          — Run a single agent
 *   kdp pipeline             — Run the full pipeline
 *   kdp status               — Show pipeline status
 *   kdp --help               — Show help
 */

import { Command } from 'commander';
import dotenv from 'dotenv';
import { WorkflowEngine } from '../orchestrator/WorkflowEngine.js';
import { CheckpointManager } from '../orchestrator/CheckpointManager.js';
import { agentRegistry } from '../agents/agent-registry.js';
import '../agents/register.js';
import { logger } from '../shared/logger.js';

// Load environment variables
dotenv.config();

// ============================================================================
// Helpers
// ============================================================================

/**
 * Check if GROQ_API_KEY is configured
 * Returns true if key is available, false with instructions if not
 */
export function checkGroqKey(): boolean {
  if (!process.env.GROQ_API_KEY) {
    console.error('❌ GROQ_API_KEY not found.');
    console.error('');
    console.error('  To set up your environment:');
    console.error('    1. Copy .env.example to .env');
    console.error('    2. Add your Groq API key: GROQ_API_KEY=gsk_your_key_here');
    console.error('    3. Get a key at: https://console.groq.com/keys');
    console.error('');
    return false;
  }
  return true;
}

// ============================================================================
// Program Factory (for testability)
// ============================================================================

export function createProgram(): Command {
  const program = new Command();

  program
    .name('kdp')
    .description('Amazon KDP Automation CLI — Multi-agent book publishing pipeline')
    .version('0.1.0');

  // --------------------------------------------------------------------------
  // kdp run <agent>
  // --------------------------------------------------------------------------
  program
    .command('run')
    .description('Run a single agent')
    .argument('<agent>', 'Agent name (niche-hunter, manuscript-generator, cover-designer, listing-copywriter, quality-reviewer)')
    .option('-i, --input <json>', 'Input as JSON string')
    .action(async (agent: string, options: { input?: string }) => {
      try {
        if (!checkGroqKey()) process.exit(1);

        logger.info({ agent }, 'Running single agent');

        const engine = new WorkflowEngine(agentRegistry);
        let input: Record<string, unknown> | undefined;

        if (options.input) {
          try {
            input = JSON.parse(options.input);
          } catch {
            console.error('❌ Invalid JSON in --input option');
            process.exit(1);
          }
        }

        // For single agent execution, just run through the agent
        const result = await engine.executeAgent(agent);
        console.log('✅ Agent completed successfully');
        console.log(JSON.stringify(result, null, 2));
      } catch (error) {
        console.error('❌ Agent execution failed:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // --------------------------------------------------------------------------
  // kdp pipeline
  // --------------------------------------------------------------------------
  program
    .command('pipeline')
    .description('Run full KDP publishing pipeline')
    .option('-n, --niche <name>', 'Niche to target', 'journals')
    .option('-c, --count <number>', 'Number of books to generate', '1')
    .action(async (options: { niche: string; count: string }) => {
      try {
        if (!checkGroqKey()) process.exit(1);

        logger.info({ niche: options.niche, count: options.count }, 'Starting pipeline');

        const engine = new WorkflowEngine(agentRegistry);
        const result = await engine.runPipeline(options.niche);

        console.log('\n✅ Pipeline completed successfully!');
        console.log(`   Pipeline ID: ${result.getPipelineId()}`);
        console.log(`   Status: ${result.getPipeline().status}`);
        console.log(`   Phases completed: ${result.getPipeline().currentPhase}`);
      } catch (error) {
        console.error('❌ Pipeline execution failed:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // --------------------------------------------------------------------------
  // kdp status
  // --------------------------------------------------------------------------
  program
    .command('status')
    .description('Show pipeline status from latest checkpoint')
    .option('-p, --pipeline-id <id>', 'Pipeline ID to check')
    .action(async (options: { pipelineId?: string }) => {
      try {
        const checkpointManager = new CheckpointManager();

        if (options.pipelineId) {
          const state = await checkpointManager.load(options.pipelineId);
          if (state) {
            console.log(`\n📊 Pipeline: ${state.id}`);
            console.log(`   Status: ${state.status}`);
            console.log(`   Current Phase: ${state.currentPhase}`);
            console.log(`   Errors: ${state.errors.length}`);
            console.log(`   Started: ${state.startedAt}`);
            if (state.completedAt) console.log(`   Completed: ${state.completedAt}`);
          } else {
            console.log(`No pipeline found with ID: ${options.pipelineId}`);
          }
        } else {
          // Show list of all available checkpoints
          console.log('\n📊 Pipeline Status');
          console.log('   (Use --pipeline-id to check specific pipeline)');
          console.log('   Run "kdp pipeline" to start a new pipeline');
        }
      } catch (error) {
        console.error('❌ Failed to check status:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return program;
}

// ============================================================================
// Main entry point
// ============================================================================

// Only run if this is the main module
const isMainModule = process.argv[1]?.endsWith('cli/index.ts') ||
  process.argv[1]?.endsWith('cli/index.js');

if (isMainModule) {
  const program = createProgram();
  program.parse(process.argv);
}
