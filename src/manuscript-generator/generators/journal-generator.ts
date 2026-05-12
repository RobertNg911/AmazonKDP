/**
 * Journal Generator — Produces KDP-compliant journal interior PDFs
 * Phase 3, Wave 1: MGN-01 — Journal page generation (lined, dotted, blank, grid, planner)
 */
import PDFDocument from 'pdfkit';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { KDP_TRIM_SIZES, KDPTrimSize, JournalType } from '../types/config.js';
import { createLogger } from '../../shared/logger.js';

const logger = createLogger('ms:journal');

export interface LinedConfig {
  lineSpacing: number;      // 24-32pt
  lineColor: string;        // '#CCCCCC' etc.
  marginTop: number;
  marginBottom: number;
  showMarginLine: boolean;
}

export interface DottedConfig {
  dotSpacing: number;      // 18pt default
  dotRadius: number;       // 0.75pt default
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

    // Streaming — avoids memory exhaustion
    const stream = doc.pipe(fs.createWriteStream(outputPath));

    const contentTop = this.config.margins.top;
    const contentBottom = trimPoints[1] - this.config.margins.bottom;
    const leftMargin = this.config.margins.left;
    const rightMargin = trimPoints[0] - this.config.margins.right;

    for (let pageNum = 0; pageNum < this.config.pageCount; pageNum++) {
      doc.addPage();

      switch (type) {
        case JournalType.LINED:
          this.drawLinedPage(doc, {
            lineSpacing: 28, lineColor: '#CCCCCC',
            marginTop: contentTop, marginBottom: contentBottom, showMarginLine: false,
          }, leftMargin, rightMargin);
          break;
        case JournalType.DOTTED:
          this.drawDottedPage(doc, {
            dotSpacing: 18, dotRadius: 0.75, dotColor: '#DDDDDD',
          }, leftMargin, rightMargin, contentTop, contentBottom);
          break;
        case JournalType.BLANK:
          // No drawing — clean page
          break;
        case JournalType.GRID:
          this.drawGridPage(doc, {
            cellSize: 36, lineColor: '#CCCCCC',
          }, leftMargin, rightMargin, contentTop, contentBottom);
          break;
        case JournalType.PLANNER:
          this.drawPlannerPage(doc, leftMargin, rightMargin);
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

  private drawLinedPage(
    doc: PDFKit.PDFDocument,
    cfg: LinedConfig,
    leftMargin: number,
    rightMargin: number,
  ) {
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

  private drawDottedPage(
    doc: PDFKit.PDFDocument,
    cfg: DottedConfig,
    leftMargin: number,
    rightMargin: number,
    contentTop: number,
    contentBottom: number,
  ) {
    doc.fillColor(cfg.dotColor);
    const startX = leftMargin;
    const startY = contentTop;
    const cols = Math.floor((rightMargin - startX) / cfg.dotSpacing);
    const rows = Math.floor((contentBottom - startY) / cfg.dotSpacing);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        doc.circle(startX + col * cfg.dotSpacing, startY + row * cfg.dotSpacing, cfg.dotRadius).fill();
      }
    }
  }

  private drawGridPage(
    doc: PDFKit.PDFDocument,
    cfg: GridConfig,
    leftMargin: number,
    rightMargin: number,
    contentTop: number,
    contentBottom: number,
  ) {
    doc.strokeColor(cfg.lineColor).lineWidth(0.25);
    const startX = leftMargin;
    const startY = contentTop;
    const gridWidth = rightMargin - startX;
    const gridHeight = contentBottom - startY;
    const cols = Math.floor(gridWidth / cfg.cellSize);
    const rows = Math.floor(gridHeight / cfg.cellSize);
    // Vertical lines
    for (let c = 0; c <= cols; c++) {
      doc.moveTo(startX + c * cfg.cellSize, startY)
         .lineTo(startX + c * cfg.cellSize, startY + gridHeight)
         .stroke();
    }
    // Horizontal lines
    for (let r = 0; r <= rows; r++) {
      doc.moveTo(startX, startY + r * cfg.cellSize)
         .lineTo(startX + gridWidth, startY + r * cfg.cellSize)
         .stroke();
    }
  }

  private drawPlannerPage(
    doc: PDFKit.PDFDocument,
    leftMargin: number,
    rightMargin: number,
  ) {
    // Weekly layout: horizontal dividers + time slots
    doc.strokeColor('#CCCCCC').lineWidth(0.5);
    const startY = 72;
    const pageHeight = doc.page.height;
    // 7 days × 3 rows (morning/afternoon/evening)
    const rowHeight = (pageHeight - startY - 72) / 7;
    for (let i = 0; i <= 7; i++) {
      doc.moveTo(72, startY + i * rowHeight)
         .lineTo(doc.page.width - 72, startY + i * rowHeight)
         .stroke();
    }
  }
}
