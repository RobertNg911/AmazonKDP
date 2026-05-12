/**
 * Activity Generator — Produces KDP-compliant activity book interior PDFs
 * Phase 3, Wave 1: MGN-02 — Activity book page generation (maze, sudoku, wordsearch, crossword)
 */
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { generateMaze, MazeData } from '../puzzle-lib/maze.js';
import { generateSudoku, SudokuGrid } from '../puzzle-lib/sudoku.js';
import { generateWordSearch, WordSearchGrid } from '../puzzle-lib/wordsearch.js';
import { ActivityType, SudokuDifficulty, KDP_TRIM_SIZES } from '../types/config.js';
import { createLogger } from '../../shared/logger.js';

const logger = createLogger('ms:activity');

export class ActivityGenerator {
  private config: import('../types/config.js').ActivityConfig;

  constructor(config: import('../types/config.js').ActivityConfig) {
    this.config = config;
  }

  async generate(): Promise<string> {
    const trimPoints = KDP_TRIM_SIZES[this.config.trimSize];
    const doc = new PDFDocument({
      size: trimPoints,
      margins: this.config.margins,
      autoFirstPage: false,
    });

    const outputPath = this.config.outputPath ||
      path.join(os.tmpdir(), `${this.config.bookId}-activity.pdf`);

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
          this.drawWordSearchPage(doc, generateWordSearch(
            this.config.wordList || ['KDP', 'JOURNAL', 'AUTHOR'],
            25, 25,
          ));
          break;
        case ActivityType.CROSSWORD:
          this.drawCrosswordPage(doc);
          break;
      }

      // Page number (bottom center)
      doc.fontSize(9).fillColor('#999999')
        .text(String(pageNum + 1), 0, trimPoints[1] - 36, { align: 'center', width: trimPoints[0] });
    }

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        logger.info({ outputPath, pages: this.config.pageCount }, 'Activity PDF generated');
        resolve(outputPath);
      });
      stream.on('error', reject);
    });
  }

  private drawMazePage(doc: PDFKit.PDFDocument, maze: MazeData) {
    const cellSize = (doc.page.width - 144) / maze.width;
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
    doc.fillColor('#00AA00')
      .circle(startX + cellSize / 2, startY + cellSize / 2, cellSize / 4)
      .fill();
    doc.fillColor('#AA0000')
      .circle(
        startX + (maze.width - 0.5) * cellSize,
        startY + (maze.height - 0.5) * cellSize,
        cellSize / 4,
      )
      .fill();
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
          doc.fontSize(cellSize > 45 ? 16 : 12)
            .fillColor('#000000')
            .text(String(grid[r][c]),
              startX + c * cellSize,
              startY + r * cellSize + (cellSize > 45 ? 4 : 2),
              { width: cellSize, align: 'center' },
            );
        }
      }
    }

    // Thick borders for 3x3 boxes
    doc.lineWidth(1.5);
    [0, 3, 6, 9].forEach(n => {
      doc.moveTo(startX + n * cellSize, startY)
         .lineTo(startX + n * cellSize, startY + 9 * cellSize)
         .stroke();
      doc.moveTo(startX, startY + n * cellSize)
         .lineTo(startX + 9 * cellSize, startY + n * cellSize)
         .stroke();
    });
  }

  private drawWordSearchPage(doc: PDFKit.PDFDocument, ws: WordSearchGrid) {
    const cellSize = (doc.page.width - 144) / ws.grid[0].length;
    const startX = 72;
    const startY = 72;

    doc.fontSize(cellSize > 15 ? 10 : 8).fillColor('#333333');
    for (let y = 0; y < ws.grid.length; y++) {
      for (let x = 0; x < ws.grid[y].length; x++) {
        doc.text(ws.grid[y][x],
          startX + x * cellSize,
          startY + y * cellSize,
          { width: cellSize, height: cellSize, align: 'center' },
        );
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
      doc.moveTo(startX + i * cellSize, startY)
         .lineTo(startX + i * cellSize, startY + gridSize * cellSize)
         .stroke();
      doc.moveTo(startX, startY + i * cellSize)
         .lineTo(startX + gridSize * cellSize, startY + i * cellSize)
         .stroke();
    }
  }
}
