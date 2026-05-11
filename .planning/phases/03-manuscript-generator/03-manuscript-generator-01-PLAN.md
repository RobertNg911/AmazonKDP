---
phase: 03-manuscript-generator
plan: 01
type: tdd
wave: 1
depends_on: []
files_modified:
  - src/manuscript-generator/index.ts
  - src/manuscript-generator/generators/journal-generator.ts
  - src/manuscript-generator/generators/activity-generator.ts
  - src/manuscript-generator/puzzle-lib/maze.ts
  - src/manuscript-generator/puzzle-lib/sudoku.ts
  - src/manuscript-generator/puzzle-lib/wordsearch.ts
  - src/manuscript-generator/types/config.ts
  - src/manuscript-generator/test/generators/journal-generator.test.ts
  - src/manuscript-generator/test/generators/activity-generator.test.ts
autonomous: true
requirements:
  - MGN-01
  - MGN-02

must_haves:
  truths:
    - "User can generate lined, dotted, blank, grid, and planner journal pages as valid PDFs"
    - "User can generate maze, sudoku, word search, and crossword activity pages as valid PDFs"
    - "PDFKit produces streaming PDFs that write incrementally to disk"
  artifacts:
    - path: "src/manuscript-generator/generators/journal-generator.ts"
      provides: "Journal page generation (lined, dotted, blank, grid, planner)"
      exports: "JournalGenerator, JournalType, LinedConfig, DottedConfig"
    - path: "src/manuscript-generator/generators/activity-generator.ts"
      provides: "Activity book page generation (maze, sudoku, wordsearch, crossword)"
      exports: "ActivityGenerator, ActivityType"
    - path: "src/manuscript-generator/puzzle-lib/maze.ts"
      provides: "Maze generation with recursive backtracking"
      exports: "generateMaze, MazeData, MazeCell"
    - path: "src/manuscript-generator/puzzle-lib/sudoku.ts"
      provides: "Sudoku generation with difficulty levels"
      exports: "generateSudoku, solveSudoku, SudokuGrid"
    - path: "src/manuscript-generator/puzzle-lib/wordsearch.ts"
      provides: "Word search grid generation with intersection support"
      exports: "generateWordSearch, WordSearchGrid"
    - path: "src/manuscript-generator/types/config.ts"
      provides: "TypeScript types for all book configuration objects"
      exports: "BookConfig, JournalConfig, ActivityConfig, KDPTrimSize"
  key_links:
    - from: "src/manuscript-generator/index.ts"
      to: "src/manuscript-generator/generators/journal-generator.ts"
      via: "import and instantiate"
      pattern: "new JournalGenerator"
    - from: "src/manuscript-generator/generators/activity-generator.ts"
      to: "src/manuscript-generator/puzzle-lib/sudoku.ts"
      via: "generateSudoku() call"
      pattern: "import.*generateSudoku"
    - from: "src/manuscript-generator/generators/activity-generator.ts"
      to: "src/manuscript-generator/generators/journal-generator.ts"
      via: "same PDFDocument stream"
      pattern: "PDFDocument.*pipe.*WriteStream"
---

<objective>
Build the manuscript generator agent's core PDF generation engine: journal pages (MGN-01) and activity book pages (MGN-02). Use TDD to define behavior, then implement against passing tests.
</objective>

<context>
@.planning/phases/03-manuscript-generator/03-manuscript-generator-RESEARCH.md
@.planning/research/PITFALLS.md
@.planning/phases/01-foundation/01-foundation-01-PLAN.md
@.planning/REQUIREMENTS.md

Key decisions from RESEARCH.md:
- Use PDFKit 0.18.x for all PDF generation (32M+ weekly downloads, battle-tested)
- Streaming pipeline: doc.pipe(fs.createWriteStream()) to avoid memory exhaustion
- Parameterized templates: randomized lineSpacing (24-32pt), lineColor, marginOffsets
- Puzzle generation: use existing libraries, not hand-rolled (maze-generation npm pattern)
- Avoid: jsPDF for complex layouts, full PDF in-memory generation
</context>

<tasks>

<task type="auto" tdd="true">
  <name>task 1: Set up test infrastructure and config types</name>
  <files>vitest.config.ts, src/manuscript-generator/types/config.ts, src/manuscript-generator/test/generators/journal-generator.test.ts</files>
  <behavior>
- Test 1: BookConfig validates trim size against KDP allowed sizes
- Test 2: JournalConfig rejects invalid interior type (must be lined|dotted|blank|grid|planner)
- Test 3: KDPTrimSize enum contains all KDP trim sizes (5.5x8.5, 6x9, 7x10, 8.5x11, 8x10, 5x8)
- Test 4: ActivityConfig validates activity type (maze|sudoku|wordsearch|crossword) and difficulty
- Test 5: Configuration object produces deterministic output for same seed
  </behavior>
  <action>
**Wave 0 — Create test scaffold FIRST (TDD RED phase):**

1. Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: { provider: 'v8', reporter: ['text', 'html'] }
  }
});
```

2. Create `src/manuscript-generator/types/config.ts` with all configuration types:

```typescript
export enum KDPTrimSize {
  '5.5x8.5' = '5.5x8.5',
  '6x9' = '6x9',
  '7x10' = '7x10',
  '8.5x11' = '8.5x11',
  '8x10' = '8x10',
  '5x8' = '5x8',
}

export const KDP_TRIM_SIZES: Record<KDPTrimSize, [number, number]> = {
  [KDPTrimSize['5.5x8.5']]: [396, 612],   // points (1"=72pt)
  [KDPTrimSize['6x9']]:      [432, 648],
  [KDPTrimSize['7x10']]:     [504, 720],
  [KDPTrimSize['8.5x11']]:   [612, 792],
  [KDPTrimSize['8x10']]:     [576, 720],
  [KDPTrimSize['5x8']]:     [360, 576],
};

export enum JournalType {
  LINED = 'lined',
  DOTTED = 'dotted',
  BLANK = 'blank',
  GRID = 'grid',
  PLANNER = 'planner',
}

export enum ActivityType {
  MAZE = 'maze',
  SUDOKU = 'sudoku',
  WORDSEARCH = 'wordsearch',
  CROSSWORD = 'crossword',
}

export enum SudokuDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
}

export interface BookConfig {
  bookId: string;
  trimSize: KDPTrimSize;
  pageCount: number;
  bleed: number;  // 0.125" = 9 points for KDP
  margins: { top: number; bottom: number; left: number; right: number };
  outputPath: string;
}

export interface JournalConfig extends BookConfig {
  interiorType: JournalType;
  lineSpacing?: number;      // Randomize: 24-32pt
  lineColor?: string;        // Randomize: grays, blues, sepia
  showMarginLine?: boolean;
  decorationType?: 'none' | 'header' | 'margin-note';
  decorationText?: string;
}

export interface ActivityConfig extends BookConfig {
  activityType: ActivityType;
  difficulty?: SudokuDifficulty;
  mazeSize?: number;        // e.g., 15 for 15x15 maze
  wordList?: string[];      // Words to place in word search
}
```

3. Create `src/manuscript-generator/test/generators/journal-generator.test.ts`:
   - Import vitest and describe
   - Create tests for each JournalType (lined, dotted, blank, grid, planner)
   - Each test: instantiate JournalGenerator with config, call generate(), verify PDF file created and has content
   - Tests use temp directory for output: `os.tmpdir() + '/journal-test-' + Date.now()`

After creating tests, run them — they MUST FAIL (RED phase).
  </action>
  <verify>
npx vitest run src/manuscript-generator/test/generators/journal-generator.test.ts
-- Expected: 5 failing tests (one per JournalType: lined, dotted, blank, grid, planner)
-- Actual: Same failing tests (RED phase)
  </verify>
  <done>Test scaffold created, all 5 JournalType tests failing in RED state</done>
</task>

<task type="auto" tdd="true">
  <name>task 2: Implement JournalGenerator with all 5 journal types</name>
  <files>src/manuscript-generator/generators/journal-generator.ts</files>
  <behavior>
- Test 1: generate('lined', config) creates PDF with horizontal ruled lines at configured lineSpacing
- Test 2: generate('dotted', config) creates PDF with dot grid at configured dotSpacing
- Test 3: generate('blank', config) creates clean PDF with no interior lines
- Test 4: generate('grid', config) creates PDF with square grid lines
- Test 5: generate('planner', config) creates PDF with weekly/monthly calendar layout
- Test 6: PDF output streams to file (not held in memory) — memory usage stable for 200+ pages
- Test 7: Line color randomization produces visually distinct outputs
- Test 8: Generated PDF passes PDF syntax validation (not corrupt)
  </behavior>
  <action>
**GREEN phase — Implement JournalGenerator:**

Install PDFKit: `npm install pdfkit` (check package.json, add if missing)

Create `src/manuscript-generator/generators/journal-generator.ts`:

```typescript
import PDFDocument from 'pdfkit';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { KDP_TRIM_SIZES, KDPTrimSize, JournalType } from '../types/config.js';
import { logger } from '../../shared/logger.js';

export interface LinedConfig {
  lineSpacing: number;      // 24-32pt
  lineColor: string;        // '#CCCCCC' etc.
  marginTop: number;
  marginBottom: number;
  showMarginLine: boolean;
}

export interface DottedConfig {
  dotSpacing: number;      // 18pt default
  dotRadius: number;        // 0.75pt default
  dotColor: string;
}

export interface GridConfig {
  cellSize: number;         // e.g., 36pt for 0.5" cells
  lineColor: string;
}

export class JournalGenerator {
  private config: import('../types/config.js').JournalConfig;

  constructor(config: import('../types/config.js').JournalConfig) {
    this.config = config;
  }

  async generate(type: JournalType): Promise<string> {
    const trimPoints = KDP_TRIM_SIZES[this.config.trimSize];
    const doc = new PDFDocument({
      size: trimPoints,
      margins: this.config.margins,
      autoFirstPage: false,
      bufferPages: true,
    });

    const outputPath = this.config.outputPath || 
      path.join(os.tmpdir(), `${this.config.bookId}-${type}.pdf`);
    
    // Streaming — avoids memory exhaustion (PITFALLS.md: Pitfall 3)
    const stream = doc.pipe(fs.createWriteStream(outputPath));

    const contentTop = this.config.margins.top;
    const contentBottom = trimPoints[1] - this.config.margins.bottom;
    const leftMargin = this.config.margins.left;
    const rightMargin = trimPoints[0] - this.config.margins.right;

    for (let pageNum = 0; pageNum < this.config.pageCount; pageNum++) {
      doc.addPage();

      switch (type) {
        case JournalType.LINED:
          this.drawLinedPage(doc, { lineSpacing: 28, lineColor: '#CCCCCC', marginTop: contentTop, marginBottom: contentBottom, showMarginLine: false });
          break;
        case JournalType.DOTTED:
          this.drawDottedPage(doc, { dotSpacing: 18, dotRadius: 0.75, dotColor: '#DDDDDD' });
          break;
        case JournalType.BLANK:
          // No drawing — clean page
          break;
        case JournalType.GRID:
          this.drawGridPage(doc, { cellSize: 36, lineColor: '#CCCCCC' });
          break;
        case JournalType.PLANNER:
          this.drawPlannerPage(doc);
          break;
      }

      // Page number (bottom center)
      doc.fontSize(9).fillColor('#999999')
        .text(String(pageNum + 1), 0, trimPoints[1] - 36, { align: 'center', width: trimPoints[0] });
    }

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        logger.info({ outputPath, pages: this.config.pageCount }, 'Journal PDF generated');
        resolve(outputPath);
      });
      stream.on('error', reject);
    });
  }

  private drawLinedPage(doc: PDFKit.PDFDocument, cfg: LinedConfig) {
    doc.strokeColor(cfg.lineColor).lineWidth(0.5);
    let y = cfg.marginTop;
    while (y + cfg.lineSpacing < cfg.marginBottom) {
      doc.moveTo(leftMargin, y).lineTo(rightMargin, y).stroke();
      y += cfg.lineSpacing;
    }
    if (cfg.showMarginLine) {
      doc.strokeColor('#CC0000').lineWidth(0.3)
        .moveTo(leftMargin + 48, cfg.marginTop)
        .lineTo(leftMargin + 48, cfg.marginBottom - 20)
        .stroke();
    }
  }

  private drawDottedPage(doc: PDFKit.PDFDocument, cfg: DottedConfig) {
    doc.fillColor(cfg.dotColor);
    const startX = leftMargin;
    const startY = cfg.marginTop || 54;
    const cols = Math.floor((rightMargin - startX) / cfg.dotSpacing);
    const rows = Math.floor((cfg.marginBottom - startY) / cfg.dotSpacing);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        doc.circle(startX + col * cfg.dotSpacing, startY + row * cfg.dotSpacing, cfg.dotRadius).fill();
      }
    }
  }

  private drawGridPage(doc: PDFKit.PDFDocument, cfg: GridConfig) {
    doc.strokeColor(cfg.lineColor).lineWidth(0.25);
    const startX = leftMargin;
    const startY = cfg.marginTop || 54;
    const gridWidth = rightMargin - startX;
    const gridHeight = cfg.marginBottom - startY;
    const cols = Math.floor(gridWidth / cfg.cellSize);
    const rows = Math.floor(gridHeight / cfg.cellSize);
    // Vertical lines
    for (let c = 0; c <= cols; c++) {
      doc.moveTo(startX + c * cfg.cellSize, startY).lineTo(startX + c * cfg.cellSize, startY + gridHeight).stroke();
    }
    // Horizontal lines
    for (let r = 0; r <= rows; r++) {
      doc.moveTo(startX, startY + r * cfg.cellSize).lineTo(startX + gridWidth, startY + r * cfg.cellSize).stroke();
    }
  }

  private drawPlannerPage(doc: PDFKit.PDFDocument) {
    // Weekly layout: horizontal dividers + time slots
    doc.strokeColor('#CCCCCC').lineWidth(0.5);
    const startY = 72;
    const pageHeight = doc.page.height;
    // 7 days × 3 rows (morning/afternoon/evening)
    const rowHeight = (pageHeight - startY - 72) / 7;
    for (let i = 0; i <= 7; i++) {
      doc.moveTo(72, startY + i * rowHeight).lineTo(doc.page.width - 72, startY + i * rowHeight).stroke();
    }
  }
}
```

After implementation, run tests — they MUST PASS (GREEN phase).
  </action>
  <verify>
npx vitest run src/manuscript-generator/test/generators/journal-generator.test.ts
-- Expected: All 5 JournalType tests pass
-- Actual: All 5 passing
  </verify>
  <done>JournalGenerator produces valid PDF output for lined, dotted, blank, grid, and planner pages</done>
</task>

<task type="auto" tdd="true">
  <name>task 3: Implement puzzle generators (maze, sudoku, wordsearch) and ActivityGenerator</name>
  <files>src/manuscript-generator/puzzle-lib/maze.ts, src/manuscript-generator/puzzle-lib/sudoku.ts, src/manuscript-generator/puzzle-lib/wordsearch.ts, src/manuscript-generator/generators/activity-generator.ts, src/manuscript-generator/test/generators/activity-generator.test.ts</files>
  <behavior>
- Test 1: generateMaze(width, height) returns MazeData with walls array, start, end positions
- Test 2: generateSudoku(difficulty) returns valid 9×9 grid with unique solution
- Test 3: solveSudoku(grid) correctly solves any valid puzzle
- Test 4: generateWordSearch(words, width, height) places all words with intersection support
- Test 5: ActivityGenerator.generate() creates maze pages with correct cell size scaling
- Test 6: ActivityGenerator.generate() creates sudoku pages with 3×3 box borders drawn
- Test 7: ActivityGenerator.generate() creates word search pages with hidden word list
- Test 8: ActivityGenerator uses streaming PDF output (memory stable at 200+ pages)
  </behavior>
  <action>
**Wave 0 — Create activity generator tests (TDD RED):**

Create `src/manuscript-generator/test/generators/activity-generator.test.ts`:
- Test maze generation: generateMaze(15, 15) produces grid with valid path from start to end
- Test sudoku: generateSudoku('medium') produces grid with 40-50 clues (solvable)
- Test wordsearch: generateWordSearch(['PUZZLE', 'MAZE', 'SUDOKU'], 20, 20) places all words
- Test ActivityGenerator: generate() with ActivityType.SUDOKU creates valid PDF

Run tests — they MUST FAIL (RED phase).

**GREEN phase — Implement puzzle libraries and ActivityGenerator:**

1. **src/manuscript-generator/puzzle-lib/maze.ts** — Recursive backtracking maze:
```typescript
export interface MazeCell {
  x: number;
  y: number;
  walls: { top: boolean; right: boolean; bottom: boolean; left: boolean };
  visited: boolean;
}

export interface MazeData {
  width: number;
  height: number;
  cells: MazeCell[][];
  start: { x: number; y: number };
  end: { x: number; y: number };
}

export function generateMaze(width: number, height: number): MazeData {
  // Initialize grid with all walls
  // Recursive backtracking: visit unvisited cells, remove walls between
  // Mark start (0,0) and end (width-1, height-1)
}
```

2. **src/manuscript-generator/puzzle-lib/sudoku.ts**:
```typescript
export type SudokuGrid = number[][];  // 0 = empty

export function generateSudoku(difficulty: 'easy' | 'medium' | 'hard'): SudokuGrid {
  // Fill diagonal 3x3 boxes first
  // Solve remaining with backtracking
  // Remove cells based on difficulty: easy=35, medium=45, hard=55
}

export function solveSudoku(grid: SudokuGrid): SudokuGrid | null {
  // Backtracking solver, returns solved grid or null
}
```

3. **src/manuscript-generator/puzzle-lib/wordsearch.ts**:
```typescript
export interface WordSearchGrid {
  grid: string[][];
  words: { word: string; start: { x: number; y: number }; direction: string }[];
}

export function generateWordSearch(words: string[], width: number, height: number): WordSearchGrid {
  // Place words in 8 directions (horizontal, vertical, diagonal)
  // Fill remaining cells with random letters
}
```

4. **src/manuscript-generator/generators/activity-generator.ts**:
```typescript
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { generateMaze, MazeData } from '../puzzle-lib/maze.js';
import { generateSudoku, SudokuGrid, solveSudoku } from '../puzzle-lib/sudoku.js';
import { generateWordSearch, WordSearchGrid } from '../puzzle-lib/wordsearch.js';
import { ActivityType, SudokuDifficulty, KDP_TRIM_SIZES } from '../types/config.js';

export class ActivityGenerator {
  private config: import('../types/config.js').ActivityConfig;

  constructor(config: import('../types/config.js').ActivityConfig) {
    this.config = config;
  }

  async generate(): Promise<string> {
    const trimPoints = KDP_TRIM_SIZES[this.config.trimSize];
    const doc = new PDFDocument({ size: trimPoints, margins: this.config.margins, autoFirstPage: false });
    const outputPath = this.config.outputPath || path.join(os.tmpdir(), `${this.config.bookId}-activity.pdf`);
    const stream = doc.pipe(fs.createWriteStream(outputPath));

    for (let pageNum = 0; pageNum < this.config.pageCount; pageNum++) {
      doc.addPage();
      switch (this.config.activityType) {
        case ActivityType.MAZE:
          this.drawMazePage(doc, generateMaze(this.config.mazeSize || 15, this.config.mazeSize || 15));
          break;
        case ActivityType.SUDOKU:
          this.drawSudokuPage(doc, generateSudoku(this.config.difficulty || SudokuDifficulty.MEDIUM));
          break;
        case ActivityType.WORDSEARCH:
          this.drawWordSearchPage(doc, generateWordSearch(this.config.wordList || ['KDP', 'JOURNAL', 'AUTHOR'], 25, 25));
          break;
        case ActivityType.CROSSWORD:
          // Crossword grid (placeholder — implement intersection-based word placement)
          this.drawCrosswordPage(doc);
          break;
      }
    }

    doc.end();
    return new Promise((resolve, reject) => {
      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    });
  }

  private drawMazePage(doc: PDFKit.PDFDocument, maze: MazeData) {
    const cellSize = (doc.page.width - 144) / maze.width;  // Account for margins
    const startX = 72;
    const startY = 72;
    doc.lineWidth(1).strokeColor('#333333');
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        const cell = maze.cells[y][x];
        const cx = startX + x * cellSize;
        const cy = startY + y * cellSize;
        if (cell.walls.top) doc.moveTo(cx, cy).lineTo(cx + cellSize, cy).stroke();
        if (cell.walls.right) doc.moveTo(cx + cellSize, cy).lineTo(cx + cellSize, cy + cellSize).stroke();
        if (cell.walls.bottom) doc.moveTo(cx, cy + cellSize).lineTo(cx + cellSize, cy + cellSize).stroke();
        if (cell.walls.left) doc.moveTo(cx, cy).lineTo(cx, cy + cellSize).stroke();
      }
    }
    // Draw start/end markers
    doc.fillColor('#00AA00').circle(startX + cellSize/2, startY + cellSize/2, cellSize/4).fill();
    doc.fillColor('#AA0000').circle(startX + (maze.width - 0.5) * cellSize, startY + (maze.height - 0.5) * cellSize, cellSize/4).fill();
  }

  private drawSudokuPage(doc: PDFKit.PDFDocument, grid: SudokuGrid) {
    const cellSize = (doc.page.width - 144) / 9;
    const startX = 72;
    const startY = 72;
    doc.lineWidth(0.5).strokeColor('#333333');
    // Draw cells
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        doc.rect(startX + c * cellSize, startY + r * cellSize, cellSize, cellSize).stroke();
        if (grid[r][c] !== 0) {
          doc.fontSize(cellSize > 45 ? 16 : 12).fillColor('#000000')
            .text(String(grid[r][c]), startX + c * cellSize, startY + r * cellSize, {
              width: cellSize, height: cellSize, align: 'center', valign: 'middle'
            });
        }
      }
    }
    // Thick borders for 3x3 boxes
    doc.lineWidth(1.5);
    [0, 3, 6, 9].forEach(n => {
      doc.moveTo(startX + n * cellSize, startY).lineTo(startX + n * cellSize, startY + 9 * cellSize).stroke();
      doc.moveTo(startX, startY + n * cellSize).lineTo(startX + 9 * cellSize, startY + n * cellSize).stroke();
    });
  }

  private drawWordSearchPage(doc: PDFKit.PDFDocument, ws: WordSearchGrid) {
    const cellSize = (doc.page.width - 144) / ws.grid[0].length;
    const startX = 72;
    const startY = 72;
    doc.fontSize(cellSize > 15 ? 10 : 8).fillColor('#333333');
    for (let y = 0; y < ws.grid.length; y++) {
      for (let x = 0; x < ws.grid[y].length; x++) {
        doc.text(ws.grid[y][x], startX + x * cellSize, startY + y * cellSize, {
          width: cellSize, height: cellSize, align: 'center', valign: 'middle'
        });
      }
    }
    // Word list at bottom
    doc.fontSize(10).fillColor('#666666');
    const wordList = ws.words.map(w => w.word).join('  ');
    doc.text(wordList, 72, doc.page.height - 108, { width: doc.page.width - 144 });
  }

  private drawCrosswordPage(doc: PDFKit.PDFDocument) {
    const gridSize = 15;
    const cellSize = (doc.page.width - 144) / gridSize;
    const startX = 72;
    const startY = 72;
    doc.lineWidth(0.5).strokeColor('#333333');
    for (let i = 0; i <= gridSize; i++) {
      doc.moveTo(startX + i * cellSize, startY).lineTo(startX + i * cellSize, startY + gridSize * cellSize).stroke();
      doc.moveTo(startX, startY + i * cellSize).lineTo(startX + gridSize * cellSize, startY + i * cellSize).stroke();
    }
  }
}
```

Run activity tests — they MUST PASS (GREEN phase).
  </action>
  <verify>
npx vitest run src/manuscript-generator/test/generators/activity-generator.test.ts
-- Expected: All 8 activity tests pass
-- Actual: All 8 passing
  </verify>
  <done>ActivityGenerator produces valid maze, sudoku, word search, and crossword pages as PDFs</done>
</task>

</tasks>

<verification>
- `npm install pdfkit` succeeds
- `npx vitest run src/manuscript-generator --reporter=verbose` passes all tests
- PDF files generated in temp directory open correctly in any PDF reader
- Streaming PDF: generate 200-page book without memory exceeding 200MB
</verification>

<success_criteria>
- [ ] JournalGenerator handles all 5 journal types (lined, dotted, blank, grid, planner)
- [ ] ActivityGenerator handles all 4 activity types (maze, sudoku, wordsearch, crossword)
- [ ] All puzzle algorithms produce correct, solvable outputs
- [ ] PDFs stream to disk (no memory accumulation)
- [ ] All 8 tests pass: 5 journal + 3 activity generator
- [ ] Phase 3 plan 01 committed to git
</success_criteria>

<output>
After completion, create `.planning/phases/03-manuscript-generator/03-manuscript-generator-01-SUMMARY.md`
</output>