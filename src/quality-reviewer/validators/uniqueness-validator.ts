import { PDFDocument } from 'pdf-lib';
import crypto from 'crypto';
import fs from 'fs';
import type { UniquenessResult } from '../types/result';

const MIN_UNIQUENESS_SCORE = 30;

interface CatalogEntry {
  bookId: string;
  contentHash: string;
  pageCount: number;
  generatedAt: string;
}

const catalog: CatalogEntry[] = [];

export class UniquenessValidator {
  async validate(pdfPath: string, bookId: string): Promise<UniquenessResult> {
    const errors: string[] = [];

    if (!fs.existsSync(pdfPath)) {
      return {
        isValid: false,
        uniquenessScore: 0,
        comparedBooks: [],
        errors: [`PDF not found: ${pdfPath}`],
      };
    }

    try {
      const contentHash = await this.hashPDFContent(pdfPath);
      const pdfBytes = fs.readFileSync(pdfPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pageCount = pdfDoc.getPageCount();

      if (catalog.length === 0) {
        catalog.push({ bookId, contentHash, pageCount, generatedAt: new Date().toISOString() });
        return {
          isValid: true,
          uniquenessScore: 100,
          comparedBooks: [],
          errors: [],
        };
      }

      let lowestScore = 100;
      const comparedBooks: string[] = [];

      for (const entry of catalog) {
        const similarity = this.calculateSimilarity(contentHash, entry.contentHash);
        const score = 100 - similarity;
        lowestScore = Math.min(lowestScore, score);
        comparedBooks.push(entry.bookId);
      }

      if (lowestScore < MIN_UNIQUENESS_SCORE) {
        errors.push(`Uniqueness score ${lowestScore}% below minimum ${MIN_UNIQUENESS_SCORE}% threshold`);
      }

      catalog.push({ bookId, contentHash, pageCount, generatedAt: new Date().toISOString() });

      return {
        isValid: lowestScore >= MIN_UNIQUENESS_SCORE,
        uniquenessScore: lowestScore,
        comparedBooks,
        errors,
      };
    } catch (e) {
      return {
        isValid: false,
        uniquenessScore: 0,
        comparedBooks: [],
        errors: [`Failed to validate uniqueness: ${e}`],
      };
    }
  }

  private async hashPDFContent(pdfPath: string): Promise<string> {
    const pdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);

    const hasher = crypto.createHash('sha256');
    const pageCount = pdfDoc.getPageCount();
    hasher.update(pageCount.toString());

    const pagesToHash = Math.min(pageCount, 10);
    for (let i = 0; i < pagesToHash; i++) {
      const page = pdfDoc.getPage(i);
      const text = await page.getTextContent();
      for (const item of text.items) {
        if ('str' in item && typeof item.str === 'string') {
          hasher.update(item.str);
        }
      }
    }

    return hasher.digest('hex');
  }

  private calculateSimilarity(hash1: string, hash2: string): number {
    let diff = 0;
    const len = Math.min(hash1.length, hash2.length);
    for (let i = 0; i < len; i++) {
      if (hash1[i] !== hash2[i]) diff++;
    }
    return (diff / len) * 100;
  }

  static clearCatalog(): void {
    catalog.length = 0;
  }

  static addToCatalog(entry: CatalogEntry): void {
    catalog.push(entry);
  }
}