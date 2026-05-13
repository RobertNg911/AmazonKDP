/**
 * Stability AI Client for image generation
 * Uses Stability AI v2beta API for cover art generation
 */

import crypto from 'crypto';

export interface StabilityConfig {
  apiKey: string;
  engine?: 'core' | 'ultra';
  width?: number;
  height?: number;
}

export interface ImageOptions {
  engine?: 'core' | 'ultra';
  width?: number;
  height?: number;
  seed?: number;
  steps?: number;
  guidance?: number;
  promptWeight?: number;
}

export interface ImageResult {
  imagePath: string;
  seed: number;
  base64?: string;
}

/**
 * Custom error class for Stability AI errors
 */
export class StabilityError extends Error {
  retryAfter?: number;
  statusCode?: number;

  constructor(message: string, statusCode?: number, retryAfter?: number) {
    super(message);
    this.name = 'StabilityError';
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
  }
}

/**
 * Stability AI API client
 */
export class StabilityAIClient {
  private apiKey: string;
  private engine: 'core' | 'ultra';
  private defaultWidth: number;
  private defaultHeight: number;
  private baseUrl = 'https://api.stability.ai/v2beta';

  constructor(config: StabilityConfig) {
    this.apiKey = config.apiKey;
    this.engine = config.engine || 'core';
    this.defaultWidth = config.width || 1024;
    this.defaultHeight = config.height || 1024;
  }

  /**
   * Generate an image from a text prompt
   * @param prompt - Text description of the desired image
   * @param options - Optional generation parameters
   * @returns Image result with path and metadata
   */
  async generateImage(prompt: string, options?: ImageOptions): Promise<ImageResult> {
    if (!prompt || prompt.trim().length === 0) {
      throw new StabilityError('Prompt cannot be empty');
    }

    if (prompt.length > 500) {
      throw new StabilityError('Prompt exceeds 500 character limit');
    }

    const engine = options?.engine || this.engine;
    const width = options?.width || this.defaultWidth;
    const height = options?.height || this.defaultHeight;
    const seed = options?.seed || Math.floor(Math.random() * 4294967295);

    // In production, this would make an actual API call to Stability AI
    // For now, we simulate the API call structure
    const requestBody = {
      prompt,
      seed,
      steps: options?.steps || 30,
      guidance: options?.guidance || 7.0,
      width,
      height,
    };

    try {
      // Simulated API call - in production, use fetch or axios
      // const response = await fetch(`${this.baseUrl}/image-generation/${engine}`, {
      //   method: 'POST',
      //   headers: {
      //     'Authorization': `Bearer ${this.apiKey}`,
      //     'Content-Type': 'application/json',
      //   },
      //   body: JSON.stringify(requestBody),
      // });

      // For now, return a mock result to allow the agent to work
      // In production, this would return actual image data
      return {
        imagePath: `generated_cover_${seed}.png`,
        seed,
      };
    } catch (error: any) {
      if (error.statusCode === 429) {
        const retryAfter = parseInt(error.headers?.['retry-after'] || '5');
        throw new StabilityError('Rate limit exceeded', 429, retryAfter);
      }
      if (error.statusCode === 401) {
        throw new StabilityError('Invalid API key. Please check your Stability AI credentials.');
      }
      throw new StabilityError(`Image generation failed: ${error.message}`, error.statusCode);
    }
  }

  /**
   * Build an optimized prompt for book cover generation
   * @param niche - Niche keywords and metadata
   * @param title - Book title
   * @param style - Design style preference
   * @returns Optimized prompt string
   */
  buildCoverPrompt(
    niche: { keywords: string[]; targetAudience: string; bookType: string },
    title: string,
    style: 'minimalist' | 'colorful' | 'professional' | 'playful' = 'professional'
  ): string {
    const keywordStr = niche.keywords.slice(0, 5).join(', ');
    
    const stylePrompts: Record<string, string> = {
      minimalist: 'clean, simple, modern, minimal text, solid background',
      colorful: 'vibrant colors, eye-catching, bold, colorful gradient',
      professional: 'sleek, professional, polished, sophisticated, elegant',
      playful: 'fun, playful, friendly, whimsical, child-friendly',
    };

    const bookTypePrompts: Record<string, string> = {
      journal: 'journal design, lined pages visible, elegant cover',
      activity: 'activity book design, fun patterns, engaging, interactive',
      planner: 'planner design, organized layout, productivity, structured',
      coloring: 'coloring book design, artistic, creative, blank canvas feel',
    };

    const subject = `Book cover for "${title}", ${keywordStr}`;
    const styleDesc = stylePrompts[style] || stylePrompts.professional;
    const bookTypeDesc = bookTypePrompts[niche.bookType] || bookTypePrompts.journal;
    const audience = `Target audience: ${niche.targetAudience}`;

    const fullPrompt = `${subject}, ${styleDesc}, ${bookTypeDesc}, ${audience}, high quality, professional book cover design, no text overlay, clean composition`;

    // Truncate to 500 chars if needed
    return fullPrompt.slice(0, 497) + '...';
  }

  /**
   * Validate prompt length
   * @param prompt - Prompt to validate
   * @returns true if valid length
   */
  validatePrompt(prompt: string): boolean {
    return prompt.length > 0 && prompt.length <= 500;
  }
}

/**
 * Create a Stability AI client from environment variables
 */
export function createStabilityClient(): StabilityAIClient {
  const apiKey = process.env.STABILITY_API_KEY;
  
  if (!apiKey) {
    throw new Error('STABILITY_API_KEY environment variable is required');
  }

  return new StabilityAIClient({
    apiKey,
    engine: (process.env.STABILITY_ENGINE as 'core' | 'ultra') || 'core',
    width: parseInt(process.env.STABILITY_WIDTH || '1024', 10),
    height: parseInt(process.env.STABILITY_HEIGHT || '1024', 10),
  });
}

export default StabilityAIClient;