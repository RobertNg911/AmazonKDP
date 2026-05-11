/**
 * CDP-level form field filling for KDP
 * Phase 6, Wave 1: Uses page.evaluate() for direct DOM manipulation (NOT page.fill())
 */
import type { Page } from 'playwright';

/** Fill an input field via CDP DOM manipulation */
export async function fillInput(page: Page, selector: string, value: string): Promise<void> {
  await page.evaluate(
    ([sel, val]) => {
      const input = document.querySelector(sel) as HTMLInputElement;
      if (!input) throw new Error(`Input not found: ${sel}`);
      input.value = val;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [selector, value]
  );
}

/** Select an option in a dropdown via CDP */
export async function selectOption(page: Page, selector: string, value: string): Promise<void> {
  await page.evaluate(
    ([sel, val]) => {
      const select = document.querySelector(sel) as HTMLSelectElement;
      if (!select) throw new Error(`Select not found: ${sel}`);
      select.value = val;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [selector, value]
  );
}

/** Fill a textarea via CDP DOM manipulation */
export async function fillTextarea(page: Page, selector: string, value: string): Promise<void> {
  await page.evaluate(
    ([sel, val]) => {
      const textarea = document.querySelector(sel) as HTMLTextAreaElement;
      if (!textarea) throw new Error(`Textarea not found: ${sel}`);
      textarea.value = val;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [selector, value]
  );
}

/** Click a button via CDP */
export async function clickButton(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel) => {
    const btn = document.querySelector(sel) as HTMLButtonElement;
    if (!btn) throw new Error(`Button not found: ${sel}`);
    btn.click();
  }, selector);
}
