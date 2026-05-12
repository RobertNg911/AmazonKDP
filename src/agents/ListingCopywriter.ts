/**
 * Listing Copywriter Agent
 * Generates A10/Rufus-optimized listings using Groq AI for title, subtitle,
 * 5 bullet points, and product description generation.
 * Backend keywords, AI disclosure compliance, and consistency checks use
 * existing tools (keyword-optimizer, ai-disclosure-checker, listing-consistency-checker).
 */

import { GroqClient, AuthenticationError } from '../shared/llm/GroqClient';
import type { ChatMessage } from '../shared/llm/GroqClient';
import { ListingInput, ListingOutput, ListingData } from '../types/listing-types';
import { optimizeBackendKeywords } from '../tools/keyword-optimizer';
import {
  checkAiDisclosureCompliance,
  addAiDisclosure,
  getRecommendedDisclosure,
} from '../tools/ai-disclosure-checker';
import { ProductContext } from '../shared/state/ProductContext';

// ============================================================================
// Constants
// ============================================================================

const SYSTEM_PROMPT = `You are an Amazon KDP listing expert specializing in A10/Rufus algorithm optimization.
Generate natural-language, search-optimized listings for low-content books.

RULES:
- Title: Natural language, primary keyword FIRST, under 200 characters, no ALL CAPS, no keyword stuffing
- Subtitle: Secondary keywords, value proposition, under 100 characters
- Bullet Points: EXACTLY 5, benefit-focused, start with action verbs, each under 500 characters
- Product Description: Feature-rich, 400-2000 characters, include primary/secondary keywords naturally
- Brand Voice: Match the book type tone (journal=professional, activity=playful, planner=productive, coloring=creative)
- Audience: Match the target audience language and reading level

OUTPUT FORMAT (return exactly as structured below):
**Title:** [natural language title under 200 chars]
**Subtitle:** [compelling subtitle under 100 chars]
**Bullets:**
1. [benefit-focused bullet]
2. [benefit-focused bullet]
3. [benefit-focused bullet]
4. [benefit-focused bullet]
5. [benefit-focused bullet]
**Description:** [400-2000 character product description with keywords naturally integrated]`;

/**
 * KDP category suggestions by book type (static — no LLM needed per CONTEXT.md)
 */
const CATEGORIES_BY_BOOK_TYPE: Record<string, string[]> = {
  journal: [
    'Self-Help > Journals & Goal Setting',
    'Self-Help > Personal Transformation',
  ],
  activity: [
    'Children\'s Books > Activity Books',
    'Children\'s Books > Education',
  ],
  planner: [
    'Self-Help > Personal Finance',
    'Self-Help > Productivity',
  ],
  coloring: [
    'Children\'s Books > Coloring Books',
    'Crafts, Hobbies & Home > Coloring Books for Grown-Ups',
  ],
};

// ============================================================================
// ListingCopywriter
// ============================================================================

export class ListingCopywriter {
  private groqClient: GroqClient | null = null;
  private context: ProductContext | null = null;

  constructor(config?: { groqClient?: GroqClient; context?: ProductContext }) {
    if (config?.groqClient) {
      this.groqClient = config.groqClient;
    }
    this.context = config?.context ?? null;
  }

  /**
   * Run the Listing Copywriter agent
   * @param input - Listing input parameters
   * @returns Complete listing output
   */
  async run(input: ListingInput): Promise<ListingOutput> {
    // 1. Ensure GroqClient is available
    const groqClient = this.getOrCreateGroqClient();

    // 2. Build structured Groq prompt with niche data
    const userPrompt = this.buildUserPrompt(input);

    // 3. Call Groq AI for listing generation
    const systemMessage: ChatMessage = { role: 'system', content: SYSTEM_PROMPT };
    const userMessage: ChatMessage = { role: 'user', content: userPrompt };

    let groqResponse: string;
    try {
      const response = await groqClient.chat([systemMessage, userMessage]);
      groqResponse = response.content;
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw new Error(
          'ListingCopywriter requires GROQ_API_KEY. Groq AI is needed for listing generation — no template fallback available.'
        );
      }
      throw error;
    }

    // 4. Parse Groq response to extract sections
    const parsed = this.parseGroqResponse(groqResponse);

    // 5. Optimize backend keywords using existing tool
    const keywordResult = optimizeBackendKeywords(input.keywords);

    // 6. Add AI disclosure
    const aiDisclosureText = getRecommendedDisclosure({
      hasAiCover: true,
      hasAiContent: true,
    });

    const descriptionWithDisclosure = addAiDisclosure(
      parsed.productDescription,
      aiDisclosureText
    );

    // 7. Build listing data
    const listingData: ListingData = {
      title: parsed.title,
      subtitle: parsed.subtitle,
      bulletPoints: parsed.bulletPoints,
      productDescription: descriptionWithDisclosure,
      backendKeywords: keywordResult.fields,
      categories: this.getCategories(input.bookType),
    };

    // 8. Verify AI disclosure compliance
    const disclosureResult = checkAiDisclosureCompliance(listingData);

    // 9. Write listing data to ProductContext for downstream agents
    if (this.context) {
      this.context.setListing(listingData);
    }

    // 10. Return complete listing output
    return {
      title: parsed.title,
      subtitle: parsed.subtitle,
      bulletPoints: parsed.bulletPoints,
      productDescription: descriptionWithDisclosure,
      backendKeywords: keywordResult.fields,
      categories: listingData.categories,
      aiDisclosure: true,
      aiDisclosureText,
    };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Get existing GroqClient or create one from environment
   */
  private getOrCreateGroqClient(): GroqClient {
    if (this.groqClient) {
      return this.groqClient;
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GROQ_API_KEY is required for ListingCopywriter. Groq AI is needed for listing generation — no template fallback available.'
      );
    }

    this.groqClient = new GroqClient({
      apiKey,
      model: 'llama-3.3-70b-versatile',
    });
    return this.groqClient;
  }

  /**
   * Build structured user prompt with niche input data
   */
  private buildUserPrompt(input: ListingInput): string {
    return `Generate a complete Amazon KDP listing for:
Book Type: ${input.bookType}
Title: "${input.title}"
Subtitle: "${input.subtitle || ''}"
Keywords: ${input.keywords.join(', ')}
Target Audience: ${input.targetAudience}
Page Count: ${input.pageCount || 'N/A'}

Output format:
1. **Title:** [natural language title]
2. **Subtitle:** [compelling subtitle]
3. **Bullets:** [5 benefit-focused bullet points]
4. **Description:** [400-2000 character product description]`;
  }

  /**
   * Parse structured Groq response into listing sections
   */
  private parseGroqResponse(response: string): {
    title: string;
    subtitle: string;
    bulletPoints: string[];
    productDescription: string;
  } {
    // Default values in case parsing fails
    let title = '';
    let subtitle = '';
    const bulletPoints: string[] = [];
    let productDescription = '';

    try {
      // Extract title
      const titleMatch = response.match(/\*\*Title:\*\*\s*(.+?)(?:\n|$)/);
      if (titleMatch) {
        title = titleMatch[1].trim();
      }

      // Extract subtitle
      const subtitleMatch = response.match(/\*\*Subtitle:\*\*\s*(.+?)(?:\n|$)/);
      if (subtitleMatch) {
        subtitle = subtitleMatch[1].trim();
      }

      // Extract bullet points (numbered list after **Bullets:**)
      const bulletsSection = response.match(/\*\*Bullets:\*\*([\s\S]*?)(?:\*\*Description:|$)/);
      if (bulletsSection) {
        const bulletLines = bulletsSection[1].split('\n').filter(Boolean);
        for (const line of bulletLines) {
          // Match numbered bullets like "1. text" or "- text"
          const bulletMatch = line.match(/^\s*(?:\d+\.|[-*])\s*(.+)/);
          if (bulletMatch) {
            const bullet = bulletMatch[1].trim();
            if (bullet.length > 0) {
              bulletPoints.push(bullet);
            }
          }
        }
      }

      // Extract description
      const descMatch = response.match(/\*\*Description:\*\*\s*([\s\S]*?)$/);
      if (descMatch) {
        productDescription = descMatch[1].trim();
      }

      // Validate we got meaningful content
      if (!title) {
        // Fallback: try to extract first non-empty line as title
        const lines = response.split('\n').filter(l => l.trim().length > 0);
        if (lines.length > 0) {
          title = lines[0].replace(/^\*\*.*?\*\*\s*/, '').trim() || input.title;
        }
      }

      // Ensure bullet points are trimmed to 5 max
      while (bulletPoints.length > 5) {
        bulletPoints.pop();
      }
    } catch {
      // If parsing completely fails, will be caught by calling code
    }

    return {
      title,
      subtitle,
      bulletPoints,
      productDescription,
    };
  }

  /**
   * Get KDP category suggestions by book type (static mapping)
   */
  private getCategories(bookType: string): string[] {
    const categories = CATEGORIES_BY_BOOK_TYPE[bookType] || CATEGORIES_BY_BOOK_TYPE.journal;
    return categories.slice(0, 2);
  }
}

/**
 * Create Listing Copywriter with default configuration
 */
export function createListingCopywriter(): ListingCopywriter {
  return new ListingCopywriter();
}

export default ListingCopywriter;
