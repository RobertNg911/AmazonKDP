/**
 * NicheHunterAgent — Reference agent implementation for the WorkflowEngine
 * Phase 1 (Foundation), Plan 2: Proves CLI → WorkflowEngine → BaseAgent → GroqClient → Context
 *
 * This is a proof-of-concept agent that demonstrates the full foundation stack
 * working end-to-end. In Phase 2, this agent will be fully fleshed out with
 * real research capabilities. For now, it returns mock data when no API key is
 * available, and real AI-generated results when GROQ_API_KEY is set.
 */

import { z } from 'zod';
import { BaseAgent } from '../BaseAgent.js';
import { NICHE_HUNTER_SYSTEM_PROMPT, buildNicheResearchPrompt } from './prompts.js';
import type { NicheHunterInput, NicheResult } from './types.js';
import type { AgentConfig, AgentResult } from '../../shared/types/agent-types.js';

// ============================================================================
// Zod schema for LLM output validation
// ============================================================================

const nicheResultSchema = z.object({
  niche: z.string(),
  category: z.string(),
  keywords: z.array(z.string()),
  competition: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  bsrRange: z.string(),
  opportunityScore: z.number().min(0).max(100),
  estimatedRoyalty: z.number().min(0),
});

const nicheHunterOutputSchema = z.object({
  niches: z.array(nicheResultSchema),
});

// ============================================================================
// Mock data for when no API key is available (proof-of-concept)
// ============================================================================

const MOCK_NICHES: NicheResult[] = [
  { niche: 'gratitude journal for anxiety', category: 'Journals', keywords: ['gratitude journal', 'anxiety relief', 'mental health'], competition: 'MEDIUM', bsrRange: '5,000-20,000', opportunityScore: 78, estimatedRoyalty: 3.50 },
  { niche: 'daily planner 2026', category: 'Planners', keywords: ['daily planner', '2026 planner', 'time management'], competition: 'HIGH', bsrRange: '1,000-10,000', opportunityScore: 55, estimatedRoyalty: 4.20 },
  { niche: 'word search puzzle book large print', category: 'Puzzle Books', keywords: ['word search', 'large print', 'puzzle book'], competition: 'LOW', bsrRange: '20,000-80,000', opportunityScore: 85, estimatedRoyalty: 2.80 },
  { niche: 'adult coloring book stress relief', category: 'Coloring', keywords: ['adult coloring', 'stress relief', 'relaxation'], competition: 'HIGH', bsrRange: '3,000-15,000', opportunityScore: 45, estimatedRoyalty: 3.00 },
  { niche: 'kids activity book ages 4-8', category: 'Activity Books', keywords: ['kids activity', 'ages 4-8', 'educational'], competition: 'MEDIUM', bsrRange: '8,000-30,000', opportunityScore: 72, estimatedRoyalty: 3.20 },
];

// ============================================================================
// NicheHunterAgent
// ============================================================================

export class NicheHunterAgent extends BaseAgent<NicheHunterInput, NicheResult[]> {
  readonly config: AgentConfig = {
    name: 'niche-hunter',
    model: 'llama-3.3-70b-versatile',
    temperature: 0.7,
    maxTokens: 4096,
  };

  readonly systemPrompt = NICHE_HUNTER_SYSTEM_PROMPT;
  readonly outputSchema = nicheHunterOutputSchema;

  /**
   * Validate and normalize input
   */
  async validate(input: NicheHunterInput): Promise<NicheHunterInput> {
    return {
      topic: input.topic,
      count: input.count ?? 20,
    };
  }

  /**
   * Execute niche research
   * Uses LLM when GROQ_API_KEY is available, falls back to mock data
   */
  async execute(input: NicheHunterInput): Promise<NicheResult[]> {
    // Try LLM-based research if GroqClient is available
    if (this.groqClient || process.env.GROQ_API_KEY) {
      try {
        return await this.executeWithLLM(input);
      } catch (error) {
        this.agentLogger.warn({ error }, 'LLM research failed, falling back to mock data');
        return this.executeWithMock(input);
      }
    }

    // Fall back to mock data for proof-of-concept
    this.agentLogger.info('No GROQ_API_KEY set, using mock niche data');
    return this.executeWithMock(input);
  }

  /**
   * Execute niche research using LLM
   */
  private async executeWithLLM(input: NicheHunterInput): Promise<NicheResult[]> {
    const prompt = buildNicheResearchPrompt(input);

    const response = await this.llmCallWithSchema(
      [
        { role: 'system', content: this.systemPrompt },
        { role: 'user', content: prompt },
      ],
      nicheHunterOutputSchema,
      { responseFormat: { type: 'json_object' } }
    );

    return response.niches;
  }

  /**
   * Execute with mock data (proof-of-concept)
   */
  private executeWithMock(input: NicheHunterInput): NicheResult[] {
    const count = input.count ?? 20;
    if (count <= MOCK_NICHES.length) {
      return MOCK_NICHES.slice(0, count);
    }

    // Generate additional mock niches if requested count exceeds available
    const result = [...MOCK_NICHES];
    const templates = [
      { niche: 'budget planner 2026', category: 'Planners', keywords: ['budget', 'finance', 'planner'], competition: 'MEDIUM' as const, bsrRange: '5,000-25,000', score: 70, royalty: 4.00 },
      { niche: 'habit tracker journal', category: 'Journals', keywords: ['habit tracker', 'self improvement', 'goals'], competition: 'MEDIUM' as const, bsrRange: '10,000-40,000', score: 68, royalty: 3.50 },
      { niche: 'travel planner journal', category: 'Journals', keywords: ['travel planner', 'vacation', 'itinerary'], competition: 'LOW' as const, bsrRange: '15,000-60,000', score: 82, royalty: 3.80 },
      { niche: 'reading log book', category: 'Logbooks', keywords: ['reading log', 'book review', 'library'], competition: 'LOW' as const, bsrRange: '30,000-100,000', score: 88, royalty: 2.50 },
      { niche: 'meal planner cookbook', category: 'Planners', keywords: ['meal planner', 'recipe organizer', 'weekly menu'], competition: 'MEDIUM' as const, bsrRange: '8,000-35,000', score: 74, royalty: 3.60 },
      { niche: 'fitness tracker journal', category: 'Journals', keywords: ['fitness journal', 'workout log', 'exercise tracker'], competition: 'LOW' as const, bsrRange: '20,000-70,000', opportunityScore: 80, estimatedRoyalty: 3.40 },
      { niche: 'garden planner logbook', category: 'Planners', keywords: ['garden planner', 'planting log', 'gardening journal'], competition: 'LOW' as const, bsrRange: '25,000-90,000', opportunityScore: 76, estimatedRoyalty: 3.30 },
      { niche: 'baby memory book', category: 'Journals', keywords: ['baby book', 'memory book', 'first years'], competition: 'MEDIUM' as const, bsrRange: '5,000-20,000', opportunityScore: 65, estimatedRoyalty: 5.00 },
      { niche: 'language learning notebook', category: 'Activity Books', keywords: ['language learning', 'vocabulary', 'study notebook'], competition: 'LOW' as const, bsrRange: '30,000-100,000', opportunityScore: 84, estimatedRoyalty: 3.00 },
      { niche: 'maze puzzle book for adults', category: 'Puzzle Books', keywords: ['maze book', 'adult puzzles', 'brain games'], competition: 'LOW' as const, bsrRange: '20,000-80,000', opportunityScore: 86, estimatedRoyalty: 2.90 },
      { niche: 'dot grid journal dotted', category: 'Journals', keywords: ['dot grid', 'bullet journal', 'dotted notebook'], competition: 'HIGH' as const, bsrRange: '3,000-12,000', opportunityScore: 42, estimatedRoyalty: 4.50 },
      { niche: 'keto diet food journal', category: 'Journals', keywords: ['keto journal', 'diet tracker', 'food log'], competition: 'MEDIUM' as const, bsrRange: '10,000-40,000', opportunityScore: 71, estimatedRoyalty: 3.20 },
      { niche: 'undated weekly planner', category: 'Planners', keywords: ['undated planner', 'weekly organizer', 'flexible planning'], competition: 'MEDIUM' as const, bsrRange: '8,000-30,000', opportunityScore: 66, estimatedRoyalty: 3.80 },
      { niche: 'pet health record logbook', category: 'Logbooks', keywords: ['pet health', 'veterinary log', 'pet records'], competition: 'LOW' as const, bsrRange: '40,000-150,000', opportunityScore: 90, estimatedRoyalty: 2.50 },
      { niche: 'mindfulness coloring book', category: 'Coloring', keywords: ['mindfulness', 'zen coloring', 'adult coloring'], competition: 'MEDIUM' as const, bsrRange: '10,000-50,000', opportunityScore: 60, estimatedRoyalty: 3.00 },
    ];

    const extraNeeded = count - result.length;
    for (let i = 0; i < extraNeeded && i < templates.length; i++) {
      const t = templates[i];
      result.push({
        niche: t.niche,
        category: t.category,
        keywords: t.keywords,
        competition: t.competition,
        bsrRange: t.bsrRange,
        opportunityScore: (t as any).opportunityScore ?? t.score,
        estimatedRoyalty: (t as any).estimatedRoyalty ?? t.royalty,
      });
    }

    return result;
  }
}
