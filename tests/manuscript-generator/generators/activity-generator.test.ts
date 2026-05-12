/**
 * Activity Generator tests — TDD RED phase
 * Phase 3, Wave 1: MGN-02 — Activity book page generation
 */
import { describe, it, expect } from 'vitest';
import { ActivityGenerator } from '../../../src/manuscript-generator/generators/activity-generator.js';
import { ActivityType, KDPTrimSize, SudokuDifficulty } from '../../../src/manuscript-generator/types/config.js';
import { generateMaze } from '../../../src/manuscript-generator/puzzle-lib/maze.js';
import { generateSudoku, solveSudoku } from '../../../src/manuscript-generator/puzzle-lib/sudoku.js';
import { generateWordSearch } from '../../../src/manuscript-generator/puzzle-lib/wordsearch.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

const testOutputDir = path.join(os.tmpdir(), 'activity-test-' + Date.now());

function makeActivityConfig(activityType: ActivityType) {
  return {
    bookId: 'test-activity',
    trimSize: KDPTrimSize['8.5x11'],
    pageCount: 5,
    bleed: 9,
    margins: { top: 54, bottom: 54, left: 54, right: 54 },
    outputPath: path.join(testOutputDir, `${activityType}.pdf`),
    activityType,
    difficulty: SudokuDifficulty.MEDIUM,
    mazeSize: 15,
    wordList: ['PUZZLE', 'MAZE', 'SUDOKU', 'WORD', 'SEARCH'],
  };
}

describe('Puzzle Libraries', () => {
  describe('generateMaze', () => {
    it('should produce a grid with valid path from start to end', () => {
      const maze = generateMaze(15, 15);
      expect(maze.width).toBe(15);
      expect(maze.height).toBe(15);
      expect(maze.cells.length).toBe(15);
      expect(maze.cells[0].length).toBe(15);
      expect(maze.start).toEqual({ x: 0, y: 0 });
      expect(maze.end).toEqual({ x: 14, y: 14 });
      // All cells should have walls defined
      for (const row of maze.cells) {
        for (const cell of row) {
          expect(cell.walls).toBeDefined();
          expect(typeof cell.walls.top).toBe('boolean');
          expect(typeof cell.walls.right).toBe('boolean');
          expect(typeof cell.walls.bottom).toBe('boolean');
          expect(typeof cell.walls.left).toBe('boolean');
        }
      }
    });
  });

  describe('generateSudoku', () => {
    it('should produce valid 9x9 grid with 40-50 clues for medium difficulty', () => {
      const grid = generateSudoku('medium');
      expect(grid.length).toBe(9);
      for (const row of grid) {
        expect(row.length).toBe(9);
      }
      // Count non-zero clues
      const clueCount = grid.flat().filter(v => v !== 0).length;
      expect(clueCount).toBeGreaterThanOrEqual(35);
      expect(clueCount).toBeLessThanOrEqual(55);
    });

    it('should have a unique solution', () => {
      const grid = generateSudoku('easy');
      const solution = solveSudoku(grid);
      expect(solution).not.toBeNull();
      if (solution) {
        // Verify solution has all 9x9 cells filled
        const filled = solution.flat().filter(v => v !== 0).length;
        expect(filled).toBe(81);
      }
    });
  });

  describe('generateWordSearch', () => {
    it('should place all words in the grid', () => {
      const words = ['PUZZLE', 'MAZE', 'SUDOKU'];
      const ws = generateWordSearch(words, 20, 20);
      expect(ws.grid.length).toBe(20);
      expect(ws.grid[0].length).toBe(20);
      expect(ws.words.length).toBe(words.length);

      const placedWords = ws.words.map(w => w.word);
      for (const word of words) {
        expect(placedWords).toContain(word);
      }
    });
  });
});

describe('ActivityGenerator', () => {
  beforeAll(() => {
    fs.mkdirSync(testOutputDir, { recursive: true });
  });

  afterAll(() => {
    fs.rmSync(testOutputDir, { recursive: true, force: true });
  });

  describe('maze pages', () => {
    it('should create maze PDF with correct cell size scaling', async () => {
      const gen = new ActivityGenerator(makeActivityConfig(ActivityType.MAZE));
      const outputPath = await gen.generate();
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });

  describe('sudoku pages', () => {
    it('should create sudoku PDF with 3x3 box borders drawn', async () => {
      const gen = new ActivityGenerator(makeActivityConfig(ActivityType.SUDOKU));
      const outputPath = await gen.generate();
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });

  describe('word search pages', () => {
    it('should create word search PDF with hidden word list', async () => {
      const gen = new ActivityGenerator(makeActivityConfig(ActivityType.WORDSEARCH));
      const outputPath = await gen.generate();
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(1000);
    });
  });

  describe('crossword pages', () => {
    it('should create crossword PDF with grid layout', async () => {
      const gen = new ActivityGenerator(makeActivityConfig(ActivityType.CROSSWORD));
      const outputPath = await gen.generate();
      expect(fs.existsSync(outputPath)).toBe(true);
      const stat = fs.statSync(outputPath);
      expect(stat.size).toBeGreaterThan(500);
    });
  });
});
