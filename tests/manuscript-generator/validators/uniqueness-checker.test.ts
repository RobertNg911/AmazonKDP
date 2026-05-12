/**
 * Cross-catalog Uniqueness Checker tests — TDD RED phase
 * Phase 3, Wave 1: MGN-04 — Cross-catalog uniqueness enforcement
 */
import { describe, it, expect } from 'vitest';
import { computeChecksum, calculateUniqueness, compareToCatalog, enforceThreshold } from '../../../src/manuscript-generator/validators/uniqueness-checker.js';
import type { CatalogEntry } from '../../../src/manuscript-generator/validators/uniqueness-checker.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

const testDir = path.join(os.tmpdir(), 'uniqueness-test-' + Date.now());

function createTestPdf(filePath: string, content: string): void {
  // Create a minimal PDF-like file for checksum comparison
  fs.writeFileSync(filePath, content, 'utf8');
}

describe('Uniqueness Checker', () => {
  beforeAll(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  describe('computeChecksum', () => {
    it('should return consistent SHA-256 hash for same content', () => {
      const filePath = path.join(testDir, 'test1.pdf');
      createTestPdf(filePath, 'Hello World');
      const hash1 = computeChecksum(filePath);
      const hash2 = computeChecksum(filePath);
      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64); // SHA-256 hex length
    });
  });

  describe('calculateUniqueness', () => {
    it('should return 0 for identical files', () => {
      const file1 = path.join(testDir, 'identical1.pdf');
      const file2 = path.join(testDir, 'identical2.pdf');
      createTestPdf(file1, 'Same content');
      createTestPdf(file2, 'Same content');
      const score = calculateUniqueness(file1, file2);
      expect(score).toBe(0);
    });

    it('should return >0 for different files', () => {
      const file1 = path.join(testDir, 'diff1.pdf');
      const file2 = path.join(testDir, 'diff2.pdf');
      createTestPdf(file1, 'Content A is here and it is unique');
      createTestPdf(file2, 'Content B is completely different stuff');
      const score = calculateUniqueness(file1, file2);
      expect(score).toBeGreaterThan(0);
    });
  });

  describe('compareToCatalog', () => {
    it('should return uniqueness scores for all books in catalog', () => {
      const newFile = path.join(testDir, 'new.pdf');
      createTestPdf(newFile, 'Brand new content');

      const catalog: CatalogEntry[] = [
        { bookId: 'book-1', filePath: path.join(testDir, 'cat1.pdf'), checksum: '', pageChecksums: [] },
        { bookId: 'book-2', filePath: path.join(testDir, 'cat2.pdf'), checksum: '', pageChecksums: [] },
      ];
      createTestPdf(catalog[0].filePath, 'Catalog content 1');
      createTestPdf(catalog[1].filePath, 'Catalog content 2');

      const result = compareToCatalog(newFile, catalog);
      expect(result.similarityScores).toHaveLength(2);
      expect(result.similarityScores[0]).toHaveProperty('bookId');
      expect(result.similarityScores[0]).toHaveProperty('score');
    });
  });

  describe('enforceThreshold', () => {
    it('should return true when uniqueness is >= 30% vs all catalog entries', () => {
      const newFile = path.join(testDir, 'unique-book.pdf');
      createTestPdf(newFile, 'Completely unique content that differs significantly');

      const catalog: CatalogEntry[] = [
        { bookId: 'old-book', filePath: path.join(testDir, 'old1.pdf'), checksum: '', pageChecksums: [] },
      ];
      createTestPdf(catalog[0].filePath, 'Very old and different content here');

      const result = enforceThreshold(newFile, catalog);
      expect(result).toBe(true);
    });
  });
});
