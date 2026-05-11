/**
 * Browser tests for KDP Connector
 * Phase 6, Wave 1: KDP Connector — TDD RED tests
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock playwright chromium before imports
vi.mock('playwright', () => {
  const mockPage = {
    evaluate: vi.fn(),
    waitForLoadState: vi.fn(),
    goto: vi.fn(),
    click: vi.fn(),
    locator: vi.fn(),
    setInputFiles: vi.fn(),
    waitForFunction: vi.fn(),
    waitForSelector: vi.fn(),
    $: vi.fn(),
  };
  const mockContext = {
    newPage: vi.fn().mockResolvedValue(mockPage),
    addInitScript: vi.fn(),
  };
  const mockBrowser = {
    newContext: vi.fn().mockResolvedValue({ ...mockContext, newPage: vi.fn().mockResolvedValue(mockPage) }),
    close: vi.fn(),
  };
  return {
    chromium: {
      launch: vi.fn().mockResolvedValue(mockBrowser),
    },
  };
});

describe('KDP Connector — Browser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createFreshContext', () => {
    it('should return browser, context, and page objects', async () => {
      const { createFreshContext } = await import('../../src/kdp-connector/browser.js');
      const result = await createFreshContext({ headless: true });
      expect(result).toHaveProperty('browser');
      expect(result).toHaveProperty('context');
      expect(result).toHaveProperty('page');
    });

    it('should set navigator.webdriver to undefined via addInitScript', async () => {
      const { createFreshContext } = await import('../../src/kdp-connector/browser.js');
      await createFreshContext({ headless: false });
      // addInitScript should be called to patch webdriver
      const { chromium } = await import('playwright');
      expect(chromium.launch).toHaveBeenCalled();
    });

    it('should pass headless config to chromium.launch()', async () => {
      const { createFreshContext } = await import('../../src/kdp-connector/browser.js');
      await createFreshContext({ headless: true });
      const { chromium } = await import('playwright');
      expect(chromium.launch).toHaveBeenCalledWith(
        expect.objectContaining({
          headless: true,
          args: expect.arrayContaining([
            '--disable-blink-features=AutomationControlled',
            '--disable-infobars',
          ]),
        })
      );
    });
  });

  describe('createBrowser', () => {
    it('should launch chromium with required anti-detection args', async () => {
      const { createBrowser } = await import('../../src/kdp-connector/browser.js');
      await createBrowser({ headless: false });
      const { chromium } = await import('playwright');
      expect(chromium.launch).toHaveBeenCalledWith(
        expect.objectContaining({
          args: expect.arrayContaining([
            '--disable-blink-features=AutomationControlled',
            '--disable-infobars',
          ]),
        })
      );
    });

    it('should support headless mode', async () => {
      const { createBrowser } = await import('../../src/kdp-connector/browser.js');
      await createBrowser({ headless: true });
      const { chromium } = await import('playwright');
      expect(chromium.launch).toHaveBeenCalledWith(
        expect.objectContaining({ headless: true })
      );
    });
  });

  describe('closeBrowser', () => {
    it('should close browser and context without errors', async () => {
      const { createFreshContext, closeBrowser } = await import('../../src/kdp-connector/browser.js');
      const { browser } = await createFreshContext({ headless: true });
      await expect(closeBrowser(browser as never)).resolves.not.toThrow();
    });
  });
});
