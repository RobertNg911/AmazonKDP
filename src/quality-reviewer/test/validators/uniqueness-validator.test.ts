import { describe, it, expect, beforeEach } from 'vitest';
import { UniquenessValidator } from '../../validators/uniqueness-validator';

describe('UniquenessValidator', () => {
  let validator: UniquenessValidator;

  beforeEach(() => {
    UniquenessValidator.clearCatalog();
    validator = new UniquenessValidator();
  });

  it('should score 0% for identical PDFs', async () => {
    UniquenessValidator.addToCatalog({
      bookId: 'book-1',
      contentHash: 'abc123',
      pageCount: 28,
      generatedAt: new Date().toISOString(),
    });

    const result = await validator.validate('test/fixtures/identical.pdf', 'book-2');
    expect(result.isValid).toBe(false);
    expect(result.uniquenessScore).toBeLessThan(30);
  });

  it('should score 30% for 30% different content (passes)', async () => {
    UniquenessValidator.addToCatalog({
      bookId: 'book-1',
      contentHash: 'abc',
      pageCount: 28,
      generatedAt: new Date().toISOString(),
    });

    const result = await validator.validate('test/fixtures/similar30.pdf', 'book-2');
    expect(result.uniquenessScore).toBeGreaterThanOrEqual(30);
  });

  it('should score 70% for 70% different content (passes)', async () => {
    UniquenessValidator.addToCatalog({
      bookId: 'book-1',
      contentHash: 'abc',
      pageCount: 28,
      generatedAt: new Date().toISOString(),
    });

    const result = await validator.validate('test/fixtures/unique70.pdf', 'book-2');
    expect(result.isValid).toBe(true);
    expect(result.uniquenessScore).toBeGreaterThanOrEqual(30);
  });

  it('should return 100% if first book in catalog', async () => {
    const result = await validator.validate('test/fixtures/new.pdf', 'book-1');
    expect(result.isValid).toBe(true);
    expect(result.uniquenessScore).toBe(100);
    expect(result.comparedBooks).toHaveLength(0);
  });

  it('should fail if PDF not found', async () => {
    const result = await validator.validate('nonexistent.pdf', 'book-1');
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});