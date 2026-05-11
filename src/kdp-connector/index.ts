/**
 * KDP Connector — Main entry point
 * Phase 6, Wave 1: Orchestrates full KDP upload flow
 */
import { createFreshContext, closeBrowser } from './browser.js';
import { fillInput, selectOption, fillTextarea, clickButton } from './form-filler.js';
import { uploadManuscript, uploadCover } from './file-uploader.js';
import { withRetry } from './retry.js';
import { scheduleUpload, markUploadComplete, getUploadStatus } from './scheduler.js';
import type { BookData, KDPConfig, UploadResult } from './types.js';
import pino from 'pino';

const logger = pino.default({ name: 'kdp:connector' });

const KDP_URLS = {
  en_US: 'https://kdp.amazon.com/en_US/cover/interior.create',
  en_GB: 'https://kdp.amazon.co.uk/en_GB/cover/interior.create',
  de: 'https://kdp.amazon.de/de_DE/cover/interior.create',
};

async function login(page: { goto: (url: string) => Promise<void>; waitForLoadState: (state: string) => Promise<void> }, config: KDPConfig): Promise<void> {
  await page.goto('https://kdp.amazon.com/en_US/signin');
  await page.waitForLoadState('networkidle');

  await fillInput(page as never, '#ap_email', config.email);
  await page.waitForLoadState('networkidle');
  await clickButton(page as never, '#continue');
  await page.waitForLoadState('networkidle');

  await fillInput(page as never, '#ap_password', config.password);
  await clickButton(page as never, '#signInSubmit');
  await page.waitForLoadState('networkidle');
  logger.info('KDP login complete');
}

async function fillBookDetails(page: never, book: BookData): Promise<void> {
  // Title & subtitle
  await fillInput(page, '#data-print-book-title', book.title);
  if (book.subtitle) {
    await fillInput(page, '#data-print-book-subtitle', book.subtitle);
  }

  // Description
  await fillTextarea(page, '#data-print-book-description', book.description);

  // Categories — first category
  if (book.categories[0]) {
    await selectOption(page, '#data-print-book-category', book.categories[0]);
  }

  // Keywords (7 backend fields — fill first few)
  const keywordSelectors = [
    '#data-print-book-keyword-1',
    '#data-print-book-keyword-2',
    '#data-print-book-keyword-3',
  ];
  for (let i = 0; i < Math.min(book.keywords.length, keywordSelectors.length); i++) {
    await fillInput(page, keywordSelectors[i], book.keywords[i]);
  }

  // AI Disclosure checkbox — REQUIRED
  await page.evaluate(() => {
    const checkbox = document.querySelector('#ai-generated-disclosure') as HTMLInputElement;
    if (checkbox) checkbox.checked = true;
  });

  // Pricing
  await fillInput(page, '#data-print-book-price', book.price.toString());
}

/** Main KDP upload function */
export async function uploadToKDP(book: BookData, config: KDPConfig): Promise<UploadResult> {
  let attempts = 0;

  return withRetry(async () => {
    attempts++;
    logger.info({ title: book.title, attempt: attempts }, 'Starting KDP upload');

    const { browser, page } = await createFreshContext({ headless: config.headless });

    try {
      await page.goto(KDP_URLS[config.region]);
      await page.waitForLoadState('networkidle');

      // Login if needed
      const needsLogin = await page.evaluate(() => !!document.querySelector('#ap_email'));
      if (needsLogin) {
        await login(page, config);
      }

      // Fill book details
      await fillBookDetails(page as never, book);

      // Upload manuscript
      await uploadManuscript(page, book.manuscriptPath);

      // Upload cover
      await uploadCover(page, book.coverPath);

      // Submit
      await clickButton(page as never, '#publish-button');
      await page.waitForLoadState('networkidle');

      // Extract book URL / ASIN
      const currentUrl = page.url();
      const asinMatch = currentUrl.match(/\/dp\/([A-Z0-9]{10})/);
      const bookUrl = asinMatch
        ? `https://www.amazon.com/dp/${asinMatch[1]}`
        : currentUrl;
      const asin = asinMatch?.[1];

      markUploadComplete();
      logger.info({ bookUrl, asin }, 'KDP upload successful');

      return { success: true, bookUrl, asin, uploadAttempts: attempts };
    } finally {
      await closeBrowser(browser);
    }
  }, { maxAttempts: 3, initialDelayMs: 5000, maxDelayMs: 300000, backoffMultiplier: 2 });
}

export { scheduleUpload, getUploadStatus };
