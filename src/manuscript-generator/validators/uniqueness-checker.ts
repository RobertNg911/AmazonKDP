/**
 * Cross-catalog Uniqueness Checker — Enforces ≥30% unique content threshold
 * Phase 3, Wave 1: MGN-04 — Cross-catalog uniqueness enforcement
 */
import fs from 'fs';
import crypto from 'crypto';

export interface CatalogEntry {
  bookId: string;
  filePath: string;
  checksum: string;
  pageChecksums: string[];
}

export interface UniquenessResult {
  unique: boolean;
  similarityScores: { bookId: string; score: number }[];
  minUniqueness: number;
}

const UNIQUENESS_THRESHOLD = 0.30; // 30% minimum

/**
 * Compute SHA-256 checksum of entire file
 */
export function computeChecksum(filePath: string): string {
  const content = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Calculate uniqueness percentage between two files
 * Uniqueness = (1 - matching_chunks / total_chunks) * 100
 * Compares chunks of the file to estimate content similarity.
 */
export function calculateUniqueness(filePath1: string, filePath2: string): number {
  const hash1 = computeChecksum(filePath1);
  const hash2 = computeChecksum(filePath2);

  if (hash1 === hash2) return 0;

  // Compare chunks of the file to estimate similarity
  const chunkSize = 4096;
  const fd1 = fs.openSync(filePath1, 'r');
  const fd2 = fs.openSync(filePath2, 'r');

  let matchingChunks = 0;
  const numChunks = Math.min(
    Math.ceil(fs.statSync(filePath1).size / chunkSize),
    Math.ceil(fs.statSync(filePath2).size / chunkSize),
  );

  for (let i = 0; i < numChunks; i++) {
    const buf1 = Buffer.alloc(chunkSize);
    const buf2 = Buffer.alloc(chunkSize);
    fs.readSync(fd1, buf1, 0, chunkSize, i * chunkSize);
    fs.readSync(fd2, buf2, 0, chunkSize, i * chunkSize);
    if (buf1.equals(buf2)) matchingChunks++;
  }

  fs.closeSync(fd1);
  fs.closeSync(fd2);

  const similarity = matchingChunks / numChunks;
  return Math.max(0, (1 - similarity) * 100);
}

/**
 * Compare a new book against all books in catalog
 * Returns uniqueness scores for each catalog entry and the minimum uniqueness.
 */
export function compareToCatalog(newFilePath: string, catalog: CatalogEntry[]): UniquenessResult {
  const scores = catalog.map(entry => {
    const uniqueness = calculateUniqueness(newFilePath, entry.filePath);
    return { bookId: entry.bookId, score: uniqueness };
  });

  const minUniqueness = scores.length > 0
    ? Math.min(...scores.map(s => s.score))
    : 100;

  return {
    unique: minUniqueness >= (UNIQUENESS_THRESHOLD * 100),
    similarityScores: scores,
    minUniqueness,
  };
}

/**
 * Enforce uniqueness threshold (≥30%).
 * Returns true if the new book passes the threshold against all catalog entries.
 */
export function enforceThreshold(newFilePath: string, catalog: CatalogEntry[]): boolean {
  const result = compareToCatalog(newFilePath, catalog);
  return result.unique;
}
