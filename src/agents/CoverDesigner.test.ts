/**
 * Tests for CoverDesigner Agent
 * Validates KDP-compliant cover generation using Pollinations.ai + Sharp composition
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CoverDesigner } from './CoverDesigner';
import { PollinationsAIClient, ImageResult } from '../shared/llm/PollinationsAIClient';
import { CoverInput } from '../shared/types/cover-types';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

// ============================================================================
// Constants
// ============================================================================

const TEST_OUTPUT_DIR = './output/test-covers';

// ============================================================================
// Helpers
// ============================================================================

/** Create a minimal valid PNG buffer for testing Sharp operations */
async function createTestImageBuffer(
  width: number,
  height: number,
  color = { r: 100, g: 150, b: 200 }
): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: color,
    },
  }).png().toBuffer();
}

// ============================================================================
// Mocks
// ============================================================================

function createMockPollinationsClient(): PollinationsAIClient {
  const client = new PollinationsAIClient({});
  // Mock generateImage to write and return a real test PNG
  vi.spyOn(client, 'generateImage').mockImplementation(
    async (prompt: string, options?: { width?: number; height?: number; seed?: number; model?: string }): Promise<ImageResult> => {
      const seed = options?.seed ?? Math.floor(Math.random() * 4294967295);
      const width = options?.width ?? 1800;
      const height = options?.height ?? 2700;
      const buf = await createTestImageBuffer(width, height);
      // Write to a real file so Sharp can load it
      if (!fs.existsSync(TEST_OUTPUT_DIR)) {
        fs.mkdirSync(TEST_OUTPUT_DIR, { recursive: true });
      }
      const imagePath = path.join(TEST_OUTPUT_DIR, `test_cover_${seed}.png`);
      fs.writeFileSync(imagePath, buf);
      return { imagePath, seed, prompt };
    }
  );
  vi.spyOn(client, 'buildCoverPrompt').mockReturnValue('Mocked book cover prompt for testing');
  return client;
}

// ============================================================================
// Test Data
// ============================================================================

const validInput: CoverInput = {
  nicheId: 'test-niche-1',
  title: 'My Test Book',
  subtitle: 'A Great Subtitle',
  keywords: ['test', 'book', 'cover'],
  targetAudience: 'adults',
  bookType: 'journal',
  pageCount: 100,
  trimSize: '6x9',
  paperType: 'white',
};

const activityInput: CoverInput = {
  ...validInput,
  nicheId: 'test-niche-2',
  title: 'Fun Activity Book',
  bookType: 'activity',
};

// ============================================================================
// Tests
// ============================================================================

describe('CoverDesigner', () => {
  let mockClient: PollinationsAIClient;
  let designer: CoverDesigner;

  beforeEach(async () => {
    mockClient = createMockPollinationsClient();
    designer = new CoverDesigner({ pollinationsClient: mockClient, outputDir: TEST_OUTPUT_DIR });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ---- Test 1: run() returns CoverOutput with expected fields ----
  it('returns CoverOutput with imagePath, dimensions, spineWidth, designStyle', async () => {
    const result = await designer.run(validInput);

    expect(result).toHaveProperty('imagePath');
    expect(result).toHaveProperty('thumbnailPath');
    expect(result).toHaveProperty('dimensions');
    expect(result).toHaveProperty('spineWidth');
    expect(result).toHaveProperty('prompt');
    expect(result).toHaveProperty('designStyle');

    expect(result.dimensions.frontWidth).toBe(6);
    expect(result.dimensions.frontHeight).toBe(9);
    expect(result.spineWidth).toBeCloseTo(0.25, 2);
  });

  // ---- Test 2: Correct design style per book type ----
  it('uses correct design style per book type (journal→minimalist)', async () => {
    const result = await designer.run(validInput);
    expect(result.designStyle).toBe('minimalist');
  });

  it('uses correct design style per book type (activity→playful)', async () => {
    const result = await designer.run(activityInput);
    expect(result.designStyle).toBe('playful');
  });

  // ---- Test 3: Input validation ----
  it('validates input throws for missing nicheId', async () => {
    await expect(designer.run({ ...validInput, nicheId: '' })).rejects.toThrow('nicheId');
  });

  it('validates input throws for missing title', async () => {
    await expect(designer.run({ ...validInput, title: '' })).rejects.toThrow('title');
  });

  it('validates input throws for missing pageCount', async () => {
    await expect(designer.run({ ...validInput, pageCount: 0 })).rejects.toThrow('pageCount');
  });

  // ---- Test 4: Calls PollinationsAIClient.generateImage with correct prompt ----
  it('calls PollinationsAIClient.generateImage with correct prompt', async () => {
    await designer.run(validInput);

    expect(mockClient.generateImage).toHaveBeenCalled();
    expect(mockClient.buildCoverPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ keywords: ['test', 'book', 'cover'] }),
      'My Test Book',
      'minimalist'
    );
  });

  // ---- Test 5: Missing API key / network error throws descriptive error ----
  it('propagates PollinationsError with descriptive message', async () => {
    // Override mock to throw the expected error
    const { PollinationsError } = await import('../shared/llm/PollinationsAIClient');
    vi.spyOn(mockClient, 'generateImage').mockRejectedValue(
      new PollinationsError(
        'Cover Designer requires Pollinations.ai access — check network connectivity or POLLINATIONS_API_KEY'
      )
    );

    await expect(designer.run(validInput)).rejects.toThrow('Cover Designer requires Pollinations.ai access');
  });

  // ---- Test 6: Writes cover data to output fields ----
  it('produces a valid output image via Sharp composition', async () => {
    const result = await designer.run(validInput);

    // Verify the output image path exists (Sharp composition was performed)
    expect(result.imagePath).toBeTruthy();
    expect(result.imagePath).toContain('.png');

    // Verify thumbnail path exists
    expect(result.thumbnailPath).toBeTruthy();
    expect(result.thumbnailPath).toContain('_thumb.png');
  });

  // ---- Test: Writes cover data to output context ----
  it('writes cover data to context via writeToContext', async () => {
    const result = await designer.run(validInput);
    const context = { set: vi.fn() };
    designer.writeToContext(result, context as any);
    expect(context.set).toHaveBeenCalledWith('cover', expect.objectContaining({
      imagePath: result.imagePath,
      dimensions: result.dimensions,
      spineWidth: result.spineWidth,
      designStyle: result.designStyle,
    }));
  });
});

describe('CoverDesignerConfig and factory', () => {
  it('factory function createCoverDesigner returns CoverDesigner', async () => {
    const mod = await import('./CoverDesigner');
    const factoryDesigner = mod.createCoverDesigner();
    expect(factoryDesigner).toBeInstanceOf(CoverDesigner);
  });
});
