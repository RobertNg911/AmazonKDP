/**
 * CDP file upload for KDP — PDF manuscript and cover image
 * Phase 6, Wave 1: DataTransfer API via evaluate (NOT setInputFiles)
 */
import type { Page } from 'playwright';
import { resolve } from 'path';
import { readFileSync } from 'fs';
import pino from 'pino';

const logger = pino.default({ name: 'kdp:uploader' });

const DEFAULT_PROCESSING_TIMEOUT_MS = 600000; // 10 minutes

/** Upload manuscript PDF via DataTransfer API */
export async function uploadManuscript(
  page: Page,
  filePath: string,
  selector = '#manuscript-file-input',
  timeoutMs = DEFAULT_PROCESSING_TIMEOUT_MS
): Promise<void> {
  const absolutePath = resolve(filePath);
  logger.info({ file: absolutePath }, 'Uploading manuscript');

  const fileInput = await page.locator(selector).elementHandle();
  if (!fileInput) throw new Error(`Manuscript file input not found: ${selector}`);

  const fileBuffer = readFileSync(absolutePath);
  const fileName = absolutePath.split(/[/\\]/).pop() ?? 'manuscript.pdf';
  const mimeType = fileName.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';

  await page.evaluate(
    async ([el, buffer, name, mime]) => {
      const inputEl = el as HTMLInputElement;
      const blob = new Blob([new Uint8Array(buffer)], { type: mime });
      const file = new File([blob], name, { type: mime });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      inputEl.files = dataTransfer.files;
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [fileInput, Array.from(fileBuffer), fileName, mimeType] as never
  );

  logger.info('Waiting for manuscript processing...');
  await page.waitForFunction(
    () => {
      const status = document.querySelector('[data-testid="processing-status"]');
      return status?.textContent?.includes('COMPLETED');
    },
    { timeout: timeoutMs }
  );
  logger.info('Manuscript processing complete');
}

/** Upload cover image via DataTransfer API */
export async function uploadCover(
  page: Page,
  filePath: string,
  selector = '#cover-file-input',
  timeoutMs = DEFAULT_PROCESSING_TIMEOUT_MS
): Promise<void> {
  const absolutePath = resolve(filePath);
  logger.info({ file: absolutePath }, 'Uploading cover');

  const fileInput = await page.locator(selector).elementHandle();
  if (!fileInput) throw new Error(`Cover file input not found: ${selector}`);

  const fileBuffer = readFileSync(absolutePath);
  const fileName = absolutePath.split(/[/\\]/).pop() ?? 'cover.jpg';
  const mimeType = fileName.match(/\.(png|jpe?g|gif)$/i)
    ? `image/${fileName.endsWith('.png') ? 'png' : 'jpeg'}`
    : 'image/jpeg';

  await page.evaluate(
    async ([el, buffer, name, mime]) => {
      const inputEl = el as HTMLInputElement;
      const blob = new Blob([new Uint8Array(buffer)], { type: mime });
      const file = new File([blob], name, { type: mime });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      inputEl.files = dataTransfer.files;
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [fileInput, Array.from(fileBuffer), fileName, mimeType] as never
  );

  logger.info('Waiting for cover processing...');
  await page.waitForFunction(
    () => {
      const status = document.querySelector('[data-testid="cover-processing-status"]');
      return status?.textContent?.includes('COMPLETED');
    },
    { timeout: timeoutMs }
  );
  logger.info('Cover processing complete');
}
