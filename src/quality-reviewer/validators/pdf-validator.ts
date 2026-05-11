import { PDFDocument } from 'pdf-lib';
import fs from 'fs';
import type { PDFValidationResult } from '../types/result';

const KDP_TRIM_SIZES: Record<string, [number, number]> = {
  '5.5x8.5': [5.5, 8.5],
  '6x9': [6, 9],
  '7x10': [7, 10],
  '8.5x11': [8.5, 11],
  '8x10': [8, 10],
  '5x8': [5, 8],
};

const MIN_MARGINS: Record<string, number> = {
  default: 0.375,
  '24-48': 0.5,
  '49-100': 0.625,
  '100+': 0.875,
};

const MIN_DPI = 300;
const MAX_FILE_SIZE_MB = 650;
const MIN_PAGES = 24;
const MAX_PAGES = 828;

export class PDFValidator {
  async validate(pdfPath: string, config: {
    expectedTrimSize: string;
    expectedPageCount?: number;
    hasBleed?: boolean;
  }): Promise<PDFValidationResult> {
    const errors: string[] = [];

    if (!fs.existsSync(pdfPath)) {
      return { isValid: false, errors: [`PDF not found: ${pdfPath}`] };
    }

    const stats = fs.statSync(pdfPath);
    if (stats.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      errors.push(`File size ${(stats.size / 1024 / 1024).toFixed(2)}MB exceeds ${MAX_FILE_SIZE_MB}MB limit`);
    }

    if (stats.size === 0) {
      errors.push('PDF file is empty');
    }

    try {
      const pdfBytes = fs.readFileSync(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pageCount = pdfDoc.getPageCount();

      if (pageCount % 2 !== 0) {
        errors.push(`Odd page count (${pageCount}) — KDP requires even number`);
      }

      if (pageCount < MIN_PAGES) {
        errors.push(`Page count (${pageCount}) below KDP minimum of ${MIN_PAGES}`);
      }

      if (pageCount > MAX_PAGES) {
        errors.push(`Page count (${pageCount}) exceeds KDP maximum of ${MAX_PAGES}`);
      }

      const minMargin = this.getMinMargin(pageCount);
      let hasValidPage = false;

      for (let i = 0; i < pageCount; i++) {
        const page = pdfDoc.getPage(i);
        const { width, height } = page.getSize();
        const widthInches = width / 72;
        const heightInches = height / 72;

        if (i === 0) {
          const trimKey = Object.entries(KDP_TRIM_SIZES)
            .find(([, dims]) => Math.abs(dims[0] - widthInches) < 0.01 && Math.abs(dims[1] - heightInches) < 0.01);

          if (!trimKey) {
            errors.push(`Unknown trim size ${widthInches.toFixed(2)}"x${heightInches.toFixed(2)}"`);
          } else if (trimKey[0] !== config.expectedTrimSize) {
            errors.push(`Trim size "${trimKey[0]}" does not match expected "${config.expectedTrimSize}"`);
          }
        }

        try {
          const marginBox = page.getMarginBox();
          const margins = {
            top: marginBox.y,
            bottom: height - marginBox.y - marginBox.height,
            left: marginBox.x,
            right: width - marginBox.x - marginBox.width,
          };

          for (const [side, margin] of Object.entries(margins)) {
            if (margin < minMargin * 72) {
              const marginInches = margin / 72;
              if (marginInches < minMargin) {
                errors.push(`Page ${i + 1}: ${side} margin (${marginInches.toFixed(3)}") below minimum ${minMargin}"`);
              }
            }
          }

          if (marginBox.width > 0 && marginBox.height > 0) {
            hasValidPage = true;
          }
        } catch {
          errors.push(`Page ${i + 1}: Could not read margins`);
        }
      }

      if (!hasValidPage) {
        errors.push('No valid pages found in PDF');
      }

    } catch (e) {
      errors.push(`Failed to parse PDF: ${e}`);
    }

    return {
      isValid: errors.length === 0,
      trimSize: config.expectedTrimSize,
      errors,
    };
  }

  private getMinMargin(pageCount: number): number {
    if (pageCount >= 100) return MIN_MARGINS['100+'];
    if (pageCount >= 49) return MIN_MARGINS['49-100'];
    if (pageCount >= 24) return MIN_MARGINS['24-48'];
    return MIN_MARGINS.default;
  }
}