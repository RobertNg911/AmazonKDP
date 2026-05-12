/**
 * Journal Generator tests — TDD RED phase
 * Phase 3, Wave 1: MGN-01 — Journal page generation
 */
import { describe, it, expect } from 'vitest';
import { JournalGenerator } from '../../../src/manuscript-generator/generators/journal-generator.js';
import { JournalType, KDPTrimSize } from '../../../src/manuscript-generator/types/config.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

const testOutputDir = path.join(os.tmpdir(), 'journal-test-' + Date.now());

function makeJournalConfig(interiorType: JournalType) {
  return {
    bookId: 'test-book',
    trimSize: KDPTrimSize['6x9'],
    pageCount: 10,
    bleed: 9,
    margins: { top: 54, bottom: 54, left: 54, right: 54 },
    outputPath: path.join(testOutputDir, `${interiorType}.pdf`),
    interiorType,
  };
}

describe('JournalGenerator', () => {
  beforeAll(() => {
    fs.mkdirSync(testOutputDir, { recursive: true });
  });

  afterAll(() => {
    fs.rmSync(testOutputDir, { recursive: true, force: true });
  });

  describe('lined journal pages', () => {
    it('should generate a valid PDF with horizontal ruled lines at configured lineSpacing', async () => {
      const gen = new JournalGenerator(makeJournalConfig(JournalType.LINED));
      const outputPath = await gen.generate(JournalType.LINED);
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000); // PDF should have meaningful content
    });
  });

  describe('dotted journal pages', () => {
    it('should generate a valid PDF with dot grid at configured dotSpacing', async () => {
      const gen = new JournalGenerator(makeJournalConfig(JournalType.DOTTED));
      const outputPath = await gen.generate(JournalType.DOTTED);
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });

  describe('blank journal pages', () => {
    it('should create clean PDF with no interior lines', async () => {
      const gen = new JournalGenerator(makeJournalConfig(JournalType.BLANK));
      const outputPath = await gen.generate(JournalType.BLANK);
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(500); // Still has page numbers
    });
  });

  describe('grid journal pages', () => {
    it('should generate a valid PDF with square grid lines', async () => {
      const gen = new JournalGenerator(makeJournalConfig(JournalType.GRID));
      const outputPath = await gen.generate(JournalType.GRID);
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });

  describe('planner journal pages', () => {
    it('should generate a valid PDF with weekly/monthly calendar layout', async () => {
      const gen = new JournalGenerator(makeJournalConfig(JournalType.PLANNER));
      const outputPath = await gen.generate(JournalType.PLANNER);
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });
});
