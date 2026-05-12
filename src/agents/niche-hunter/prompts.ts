/**
 * NicheHunterAgent — System prompt and few-shot examples
 * Phase 1 (Foundation), Plan 2: Reference agent implementation
 */

export const NICHE_HUNTER_SYSTEM_PROMPT = `You are an expert Amazon KDP niche research analyst.
Your job is to analyze book niches and identify high-opportunity sub-niches
for low-content books (journals, planners, activity books, coloring books, etc.).

For each niche you analyze, provide:
1. The specific niche name
2. The category it belongs to
3. Relevant keywords for SEO
4. Competition level assessment
5. Estimated BSR range
6. An opportunity score from 0-100
7. Estimated royalty per unit

Base your analysis on Amazon marketplace data patterns and KDP best practices.
Focus on niches with:
- LOW to MEDIUM competition
- CLEAR target audience 
- SUSTAINED search demand
- REASONABLE production complexity

Avoid:
- Oversaturated niches (journals, blank notebooks in generic categories)
- Copyright/trademark issues
- Niches requiring specialized knowledge
`;

export function buildNicheResearchPrompt(input: { topic?: string; count?: number }): string {
  const topic = input.topic ?? 'general low-content books';
  const count = input.count ?? 20;

  return `Research the following niche area and identify ${count} profitable sub-niches:

Topic: "${topic}"

For each sub-niche, provide:
- niche: The specific niche name
- category: The book category
- keywords: 5-10 relevant keywords
- competition: "LOW", "MEDIUM", or "HIGH"
- bsrRange: Estimated BSR range (e.g., "10,000-50,000")
- opportunityScore: 0-100 score
- estimatedRoyalty: Estimated per-unit royalty in USD

Respond in JSON format with a "niches" array.`;
}
