/**
 * Form filler tests for KDP Connector
 * Phase 6, Wave 1: KDP Connector — TDD RED tests
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('KDP Connector — Form Filler', () => {
  const mockPage = {
    evaluate: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('fillInput', () => {
    it('should call page.evaluate with selector and value args', async () => {
      const { fillInput } = await import('../../src/kdp-connector/form-filler.js');
      mockPage.evaluate.mockResolvedValue(undefined);
      await fillInput(mockPage as never, '#title', 'My Book');
      // page.evaluate receives function + [selector, value] array
      expect(mockPage.evaluate).toHaveBeenCalledTimes(1);
      const call = mockPage.evaluate.mock.calls[0];
      expect(call[1]).toEqual(['#title', 'My Book']);
    });
  });

  describe('selectOption', () => {
    it('should call page.evaluate with selector and value args', async () => {
      const { selectOption } = await import('../../src/kdp-connector/form-filler.js');
      mockPage.evaluate.mockResolvedValue(undefined);
      await selectOption(mockPage as never, '#category', 'journals');
      expect(mockPage.evaluate).toHaveBeenCalledTimes(1);
      const call = mockPage.evaluate.mock.calls[0];
      expect(call[1]).toEqual(['#category', 'journals']);
    });
  });

  describe('fillTextarea', () => {
    it('should call page.evaluate with selector and value args', async () => {
      const { fillTextarea } = await import('../../src/kdp-connector/form-filler.js');
      mockPage.evaluate.mockResolvedValue(undefined);
      await fillTextarea(mockPage as never, '#description', 'desc text');
      expect(mockPage.evaluate).toHaveBeenCalledTimes(1);
      const call = mockPage.evaluate.mock.calls[0];
      expect(call[1]).toEqual(['#description', 'desc text']);
    });
  });
});
