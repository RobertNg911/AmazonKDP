/**
 * File uploader tests for KDP Connector
 * Phase 6, Wave 1: KDP Connector — TDD RED tests
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync as originalReadFileSync } from 'fs';

vi.mock('fs', async () => {
  const actual = await vi.importActual('fs');
  return {
    ...actual,
    readFileSync: vi.fn().mockReturnValue(Buffer.from('mock pdf content')),
  };
});

describe('KDP Connector — File Uploader', () => {
  const mockPage = {
    evaluate: vi.fn(),
    locator: vi.fn(),
    waitForFunction: vi.fn(),
    waitForSelector: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('uploadManuscript', () => {
    it('should call page.evaluate with DataTransfer approach', async () => {
      const { uploadManuscript } = await import('../../src/kdp-connector/file-uploader.js');
      mockPage.evaluate.mockResolvedValue(undefined);
      mockPage.locator.mockReturnValue({ elementHandle: vi.fn().mockResolvedValue({}) });
      await uploadManuscript(mockPage as never, '/path/to/book.pdf');
      expect(mockPage.evaluate).toHaveBeenCalled();
      expect(mockPage.evaluate.mock.calls.length).toBeGreaterThan(0);
    });
  });

  describe('uploadCover', () => {
    it('should call page.evaluate with DataTransfer approach', async () => {
      const { uploadCover } = await import('../../src/kdp-connector/file-uploader.js');
      mockPage.evaluate.mockResolvedValue(undefined);
      mockPage.locator.mockReturnValue({ elementHandle: vi.fn().mockResolvedValue({}) });
      await uploadCover(mockPage as never, '/path/to/cover.jpg');
      expect(mockPage.evaluate).toHaveBeenCalled();
      expect(mockPage.evaluate.mock.calls.length).toBeGreaterThan(0);
    });
  });
});
