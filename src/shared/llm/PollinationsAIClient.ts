/**
 * Pollinations AI Client for image generation
 * Uses Pollinations.ai free tier (no API key required) for cover art generation
 *
 * Free tier: image.pollinations.ai/prompt/{prompt}
 * Authenticated tier: gen.pollinations.ai (with optional apiKey)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface PollinationsConfig {
  /** Optional API key for authenticated tier (free tier works without key) */
  apiKey?: string;
  /** Base URL — default: 'https://image.pollinations.ai' */
  baseUrl?: string;
  /** Default model — default: 'flux' */
  defaultModel?: string;
  /** Default width — default: 1024 */
  defaultWidth?: number;
  /** Default height — default: 1024 */
  defaultHeight?: number;
}

export interface ImageOptions {
  width?: number;
  height?: number;
  seed?: number;
  model?: string;
}

export interface ImageResult {
  /** Local path where image was saved */
  imagePath: string;
  /** Seed used for generation */
  seed: number;
  /** Prompt that was used */
  prompt: string;
}

export interface NicheData {
  keywords: string[];
  targetAudience: string;
  bookType: string;
}

// ============================================================================
// Error Classes
// ============================================================================

export class PollinationsError extends Error {
  statusCode?: number;
  retryAfter?: number;

  constructor(message: string, statusCode?: number, retryAfter?: number) {
    super(message);
    this.name = 'PollinationsError';
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
  }
}

// ============================================================================
// Pollinations AI Client
// ============================================================================

export class PollinationsAIClient {
  private apiKey?: string;
  private baseUrl: string;
  private defaultModel: string;
  private defaultWidth: number;
  private defaultHeight: number;
  private outputDir: string;

  constructor(config: PollinationsConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || 'https://image.pollinations.ai';
    this.defaultModel = config.defaultModel || 'flux';
    this.defaultWidth = config.defaultWidth || 1024;
    this.defaultHeight = config.defaultHeight || 1024;
    this.outputDir = './output/covers';

    // Ensure output directory exists
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  /**
   * Generate an image from a text prompt using Pollinations.ai
   * @param prompt - Text description of the desired image
   * @param options - Optional generation parameters (width, height, seed, model)
   * @returns ImageResult with local path, seed, and prompt
   */
  async generateImage(prompt: string, options?: ImageOptions): Promise<ImageResult> {
    // Validate prompt
    if (!prompt || prompt.trim().length === 0) {
      throw new PollinationsError('Prompt cannot be empty');
    }

    const width = options?.width || this.defaultWidth;
    const height = options?.height || this.defaultHeight;
    const seed = options?.seed ?? Math.floor(Math.random() * 4294967295);
    const model = options?.model || this.defaultModel;

    // Build URL: GET {baseUrl}/prompt/{encodedPrompt}?width=...&height=...&seed=...&model=...
    const encodedPrompt = encodeURIComponent(prompt);
    let url = `${this.baseUrl}/prompt/${encodedPrompt}?width=${width}&height=${height}&seed=${seed}&model=${model}`;

    // Add API key if configured (authenticated tier)
    if (this.apiKey) {
      url += `&key=${encodeURIComponent(this.apiKey)}`;
    }

    try {
      const response = await fetch(url);

      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get('retry-after') || '5', 10);
          throw new PollinationsError('Rate limit exceeded', 429, retryAfter);
        }
        throw new PollinationsError(
          `Image generation failed with status ${response.status}`,
          response.status
        );
      }

      // Read binary image data
      const imageBuffer = Buffer.from(await response.arrayBuffer());

      // Save image locally with seed-based name
      const imagePath = path.join(this.outputDir, `cover_${seed}.png`);
      fs.writeFileSync(imagePath, imageBuffer);

      return {
        imagePath,
        seed,
        prompt,
      };
    } catch (error: unknown) {
      if (error instanceof PollinationsError) {
        throw error;
      }

      // Network errors and other failures
      throw new PollinationsError(
        'Cover Designer requires Pollinations.ai access — check network connectivity or POLLINATIONS_API_KEY'
      );
    }
  }

  /**
   * Build an optimized prompt for book cover generation
   * @param niche - Niche data with keywords, target audience, book type
   * @param title - Book title
   * @param style - Design style preference
   * @returns Optimized prompt string
   */
  buildCoverPrompt(
    niche: NicheData,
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
      journal: 'journal design, elegant cover',
      activity: 'activity book design, fun patterns, engaging',
      planner: 'planner design, organized layout, structured',
      coloring: 'coloring book design, artistic, creative',
    };

    const subject = `Book cover for "${title}", ${keywordStr}`;
    const styleDesc = stylePrompts[style] || stylePrompts.professional;
    const bookTypeDesc = bookTypePrompts[niche.bookType] || bookTypePrompts.journal;
    const audience = `Target audience: ${niche.targetAudience}`;

    const fullPrompt = `${subject}, ${styleDesc}, ${bookTypeDesc}, ${audience}, high quality, professional book cover design, no text overlay, clean composition`;

    return fullPrompt;
  }

  /**
   * Set output directory for generated images
   */
  setOutputDir(dir: string): void {
    this.outputDir = dir;
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a Pollinations AI client from environment variables
 * Free tier — no API key required
 */
export function createPollinationsClient(): PollinationsAIClient {
  return new PollinationsAIClient({
    apiKey: process.env.POLLINATIONS_API_KEY,
    baseUrl: process.env.POLLINATIONS_BASE_URL || 'https://image.pollinations.ai',
  });
}

export default PollinationsAIClient;
