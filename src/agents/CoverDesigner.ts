/**
 * Cover Designer Agent
 * Generates KDP-compliant book covers using Pollinations.ai + Sharp composition
 *
 * Execution flow:
 * 1. Validate input (nicheId, title, keywords, bookType, pageCount, trimSize, paperType)
 * 2. Determine design style via static mapping (journal→minimalist, etc.)
 * 3. Build prompt using PollinationsClient.buildCoverPrompt()
 * 4. Calculate cover dimensions via kdp-cover-specs
 * 5. Generate front cover image via PollinationsClient.generateImage()
 * 6. Compose full cover (back + spine + front) using Sharp
 * 7. Add bleed (0.125in) via sharp.extend()
 * 8. Generate 100x150 thumbnail using sharp.resize()
 * 9. Validate thumbnail readability via thumbnail-validator
 * 10. Return CoverOutput with paths and metadata
 */

import { PollinationsAIClient, PollinationsError } from '../shared/llm/PollinationsAIClient';
import { createPollinationsClient } from '../shared/llm/PollinationsAIClient';
import {
  calculateCoverDimensions,
  getCoverPixelDimensions,
  getFrontCoverPixelDimensions,
} from '../config/kdp-cover-specs';
import { validateThumbnailReadability } from '../tools/thumbnail-validator';
import { CoverInput, CoverOutput, CoverDimensions } from '../shared/types/cover-types';
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

// ============================================================================
// Config
// ============================================================================

export interface CoverDesignerConfig {
  pollinationsClient: PollinationsAIClient;
  outputDir?: string;
}

const THUMBNAIL_WIDTH = 100;
const THUMBNAIL_HEIGHT = 150;

// ============================================================================
// Design Style Mapping
// ============================================================================

const BOOK_TYPE_TO_STYLE: Record<string, 'minimalist' | 'colorful' | 'professional' | 'playful'> = {
  journal: 'minimalist',
  activity: 'playful',
  planner: 'professional',
  coloring: 'colorful',
};

// ============================================================================
// Cover Designer Agent
// ============================================================================

export class CoverDesigner {
  private pollinationsClient: PollinationsAIClient;
  private outputDir: string;

  constructor(config: CoverDesignerConfig) {
    this.pollinationsClient = config.pollinationsClient;
    this.outputDir = config.outputDir || './output/covers';
  }

  /**
   * Run the Cover Designer agent
   * @param input - Cover input parameters
   * @returns Cover output with image paths and metadata
   * @throws Error on invalid input, PollinationsError on API/network failure
   */
  async run(input: CoverInput): Promise<CoverOutput> {
    // 1. Validate inputs
    this.validateInput(input);

    // 2. Determine design style based on book type
    const designStyle = this.getDesignStyle(input.bookType);

    // 3. Build prompt for Pollinations.ai
    const nicheData = {
      keywords: input.keywords,
      targetAudience: input.targetAudience,
      bookType: input.bookType,
    };

    const prompt = this.pollinationsClient.buildCoverPrompt(
      nicheData,
      input.title,
      designStyle
    );

    // 4. Calculate cover dimensions
    const dimensions = calculateCoverDimensions(
      input.trimSize,
      input.pageCount,
      input.paperType
    );

    // 5. Get front cover pixel dimensions and generate image
    const frontPixelDims = getFrontCoverPixelDimensions(dimensions);

    let imageResult;
    try {
      imageResult = await this.pollinationsClient.generateImage(prompt, {
        width: frontPixelDims.width,
        height: frontPixelDims.height,
      });
    } catch (error) {
      if (error instanceof PollinationsError) {
        throw error;
      }
      throw new PollinationsError(
        'Cover Designer requires Pollinations.ai access — check network connectivity or POLLINATIONS_API_KEY'
      );
    }

    // 6. Compose full cover using Sharp (front + spine + back)
    const fullCoverPath = await this.composeFullCover(
      imageResult.imagePath,
      dimensions,
      input.nicheId
    );

    // 7. Generate 100x150 thumbnail
    const thumbnailPath = await this.generateThumbnail(fullCoverPath, input.nicheId);

    // 8. Validate thumbnail readability
    await validateThumbnailReadability(
      thumbnailPath,
      input.title,
      input.subtitle
    );

    // 9. Return cover output
    return {
      imagePath: fullCoverPath,
      thumbnailPath,
      dimensions,
      spineWidth: dimensions.spineWidth,
      prompt,
      designStyle,
    };
  }

  /**
   * Compose full book cover using Sharp
   * Creates back + spine + front in a single image with bleed
   */
  private async composeFullCover(
    frontImagePath: string,
    dimensions: CoverDimensions,
    nicheId: string
  ): Promise<string> {
    const dpi = dimensions.dpi;
    const bleedInches = dimensions.bleed;

    // Calculate pixel dimensions for each component
    const frontW = Math.round(dimensions.frontWidth * dpi);
    const frontH = Math.round(dimensions.frontHeight * dpi);
    const spineW = Math.max(Math.round(dimensions.spineWidth * dpi), 1); // Minimum 1px
    const backW = frontW;
    const totalW = backW + spineW + frontW;
    const totalH = frontH;

    // Bleed extension in pixels
    const bleedPx = Math.round(bleedInches * dpi);

    try {
      // Load front cover image and resize to exact dimensions
      const frontImage = sharp(frontImagePath);
      const resizedFront = await frontImage
        .resize(frontW, frontH, { fit: 'fill' })
        .png()
        .toBuffer();

      // Get dominant color from front cover for spine and back
      const stats = await sharp(resizedFront).stats();
      const dominantColor = {
        r: Math.round(Math.min(255, Math.max(0, stats.channels[0].mean))),
        g: Math.round(Math.min(255, Math.max(0, stats.channels[1].mean))),
        b: Math.round(Math.min(255, Math.max(0, stats.channels[2].mean))),
      };

      // Slightly darker variant for back cover
      const backColor = {
        r: Math.max(0, dominantColor.r - 30),
        g: Math.max(0, dominantColor.g - 30),
        b: Math.max(0, dominantColor.b - 30),
      };

      // Create spine as a solid color bar
      // Ensure at least 1px width for the spine
      const spineBuffer = await sharp({
        create: {
          width: Math.max(spineW, 1),
          height: totalH,
          channels: 3,
          background: dominantColor,
        },
      })
        .png()
        .toBuffer();

      // Create back cover as a solid color
      const backBuffer = await sharp({
        create: {
          width: backW,
          height: totalH,
          channels: 3,
          background: backColor,
        },
      })
        .png()
        .toBuffer();

      // Composite: back (left) | spine (middle) | front (right)
      const compositeBuffer = await sharp({
        create: {
          width: totalW,
          height: totalH,
          channels: 3,
          background: { r: 255, g: 255, b: 255 },
        },
      })
        .composite([
          { input: backBuffer, top: 0, left: 0 },
          { input: spineBuffer, top: 0, left: backW },
          { input: resizedFront, top: 0, left: backW + spineW },
        ])
        .png()
        .toBuffer();

      // Add bleed (extend canvas on all sides)
      const withBleed = await sharp(compositeBuffer)
        .extend({
          top: bleedPx,
          bottom: bleedPx,
          left: bleedPx,
          right: bleedPx,
          background: { r: 255, g: 255, b: 255 },
        })
        .png()
        .toBuffer();

      // Save the full cover image
      const coverFilename = `cover_${nicheId}_full.png`;
      const coverPath = path.join(this.outputDir, coverFilename);
      if (!fs.existsSync(this.outputDir)) {
        fs.mkdirSync(this.outputDir, { recursive: true });
      }
      fs.writeFileSync(coverPath, withBleed);

      return coverPath;
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Cover composition failed: ${error.message}`);
      }
      throw new Error('Cover composition failed: unknown error');
    }
  }

  /**
   * Generate a 100x150 thumbnail of the full cover
   */
  private async generateThumbnail(
    imagePath: string,
    nicheId: string
  ): Promise<string> {
    const thumbnailFilename = `${nicheId}_thumb.png`;
    const thumbnailPath = path.join(this.outputDir, thumbnailFilename);

    await sharp(imagePath)
      .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'fill' })
      .png()
      .toFile(thumbnailPath);

    return thumbnailPath;
  }

  /**
   * Validate input parameters
   */
  private validateInput(input: CoverInput): void {
    if (!input.nicheId) {
      throw new Error('nicheId is required');
    }
    if (!input.title) {
      throw new Error('title is required');
    }
    if (!input.keywords || input.keywords.length === 0) {
      throw new Error('keywords are required');
    }
    if (!input.bookType) {
      throw new Error('bookType is required');
    }
    if (!input.pageCount || input.pageCount <= 0) {
      throw new Error('pageCount must be positive');
    }
    if (!input.trimSize) {
      throw new Error('trimSize is required');
    }
    if (!input.paperType) {
      throw new Error('paperType is required');
    }
  }

  /**
   * Get design style based on book type
   */
  private getDesignStyle(bookType: string): 'minimalist' | 'colorful' | 'professional' | 'playful' {
    return BOOK_TYPE_TO_STYLE[bookType] || 'professional';
  }

  /**
   * Write cover data to ProductContext for downstream agents
   * @param coverOutput - The cover output to write
   * @param context - A context object with set(key, value) method
   */
  writeToContext(
    coverOutput: CoverOutput,
    context: { set: (key: string, value: unknown) => void }
  ): void {
    context.set('cover', {
      imagePath: coverOutput.imagePath,
      thumbnailPath: coverOutput.thumbnailPath,
      dimensions: coverOutput.dimensions,
      spineWidth: coverOutput.spineWidth,
      prompt: coverOutput.prompt,
      designStyle: coverOutput.designStyle,
    });
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create Cover Designer with default configuration
 * Uses Pollinations.ai free tier (no API key required)
 */
export function createCoverDesigner(): CoverDesigner {
  const client = createPollinationsClient();

  return new CoverDesigner({
    pollinationsClient: client,
  });
}

export default CoverDesigner;
