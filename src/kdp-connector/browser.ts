/**
 * Browser management for KDP Connector
 * Phase 6, Wave 1: Playwright browser + context management, stealth patches
 */
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import pino from 'pino';

const logger = pino.default({ name: 'kdp:browser' });

export interface BrowserResult {
  browser: Browser;
  context: BrowserContext;
  page: Page;
}

export interface BrowserConfig {
  headless: boolean;
  viewport?: { width: number; height: number };
}

/** Launch chromium with anti-detection arguments */
export async function createBrowser(config: BrowserConfig): Promise<Browser> {
  const browser = await chromium.launch({
    headless: config.headless,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-infobars',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ],
  });
  return browser;
}

/** Create fresh browser context per upload with stealth patches */
export async function createFreshContext(config: BrowserConfig): Promise<BrowserResult> {
  const browser = await createBrowser(config);
  const viewport = config.viewport ?? { width: 1920, height: 1080 };

  const context = await browser.newContext({
    viewport,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  });

  // Stealth: hide webdriver flag
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', {
      get: () => undefined,
      configurable: true,
    });
  });

  const page = await context.newPage();
  return { browser, context, page };
}

/** Create a new page in existing context */
export async function createPage(context: BrowserContext): Promise<Page> {
  return await (context as BrowserContext).newPage();
}

/** Clean browser shutdown */
export async function closeBrowser(browser: Browser): Promise<void> {
  try {
    await browser.close();
    logger.info('Browser closed');
  } catch (err) {
    logger.error({ err }, 'Browser close error');
    throw err;
  }
}
