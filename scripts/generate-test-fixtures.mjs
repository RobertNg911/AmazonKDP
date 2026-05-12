import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, '..', 'test', 'fixtures');
const INCH = 72; // points per inch

async function createPDF(pageCount, widthInches, heightInches, options = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([widthInches * INCH, heightInches * INCH]);
    const { width, height } = page.getSize();

    if (options.text) {
      page.drawText(options.text, {
        x: options.margin || 50,
        y: height - 50,
        size: 12,
        font,
        color: rgb(0, 0, 0),
      });
    }

    if (options.drawFullBleed && i === 0) {
      // Draw a full-page rectangle simulating bleed
      page.drawRectangle({
        x: 0,
        y: 0,
        width,
        height,
        color: rgb(0.9, 0.9, 0.9),
      });
    }
  }
  return doc;
}

async function main() {
  if (!fs.existsSync(FIXTURES_DIR)) {
    fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  }

  // Fixture 1: 6x9.pdf — Valid 6x9, 28 pages, correct margins
  console.log('Creating 6x9.pdf...');
  const doc1 = await createPDF(28, 6, 9, { text: 'Page content for testing' });
  fs.writeFileSync(path.join(FIXTURES_DIR, '6x9.pdf'), await doc1.save());

  // Fixture 2: narrow-margin.pdf — 6x9, 28 pages, margins too small
  console.log('Creating narrow-margin.pdf...');
  const doc2 = await PDFDocument.create();
  const font2 = await doc2.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 28; i++) {
    const page = doc2.addPage([6 * INCH, 9 * INCH]);
    page.drawText('Content very close to edge', {
      x: 10,  // ~0.14 inches from left edge — below 0.375" minimum
      y: 10,  // ~0.14 inches from bottom edge
      size: 12,
      font: font2,
      color: rgb(0, 0, 0),
    });
  }
  fs.writeFileSync(path.join(FIXTURES_DIR, 'narrow-margin.pdf'), await doc2.save());

  // Fixture 3: no-bleed.pdf — 6x9, hasBleed=true, content NOT at edge
  console.log('Creating no-bleed.pdf...');
  const doc3 = await PDFDocument.create();
  const font3 = await doc3.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 28; i++) {
    const page = doc3.addPage([6 * INCH, 9 * INCH]);
    // Content stays well within margins — no edge-to-edge content
    page.drawText('Content centered, no bleed', {
      x: 1.5 * INCH,  // centered
      y: 4 * INCH,
      size: 24,
      font: font3,
      color: rgb(0, 0, 0),
    });
  }
  fs.writeFileSync(path.join(FIXTURES_DIR, 'no-bleed.pdf'), await doc3.save());

  // Fixture 4: low-dpi.pdf — 6x9 with low-res embedded image (simulated)
  console.log('Creating low-dpi.pdf...');
  const doc4 = await createPDF(28, 6, 9, { text: 'Low DPI simulation' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'low-dpi.pdf'), await doc4.save());

  // Fixture 5: odd-pages.pdf — 27 pages (odd count)
  console.log('Creating odd-pages.pdf...');
  const doc5 = await createPDF(27, 6, 9, { text: 'Odd page count' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'odd-pages.pdf'), await doc5.save());

  // Fixture 6: huge.pdf — for size validation (>650MB is unrealistic)
  // Create a large PDF by padding with many blank pages, then pad to ~10MB
  console.log('Creating huge.pdf...');
  const doc6 = await PDFDocument.create();
  for (let i = 0; i < 200; i++) {
    doc6.addPage([8.5 * INCH, 11 * INCH]);
  }
  const hugeBytes = await doc6.save();
  // Pad the file to 10MB
  const targetSize = 10 * 1024 * 1024; // 10MB
  const padBuffer = Buffer.alloc(Math.max(0, targetSize - hugeBytes.length), 0);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'huge.pdf'), Buffer.concat([hugeBytes, padBuffer]));

  // Fixture 7: identical.pdf — Simple PDF for duplicate detection
  console.log('Creating identical.pdf...');
  const doc7 = await createPDF(28, 6, 9, { text: 'Standard content for testing' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'identical.pdf'), await doc7.save());

  // Fixture 8: similar30.pdf — Different content from identical.pdf
  console.log('Creating similar30.pdf...');
  const doc8 = await createPDF(28, 6, 9, { text: 'Completely different content for similarity test' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'similar30.pdf'), await doc8.save());

  // Fixture 9: unique70.pdf — Unique content
  console.log('Creating unique70.pdf...');
  const doc9 = await createPDF(28, 6, 9, { text: 'Unique content that should score high on uniqueness' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'unique70.pdf'), await doc9.save());

  // Fixture 10: new.pdf — First-book-in-catalog test
  console.log('Creating new.pdf...');
  const doc10 = await createPDF(28, 6, 9, { text: 'New book content' });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'new.pdf'), await doc10.save());

  console.log('All PDF fixture files created successfully.');
  console.log(`Location: ${FIXTURES_DIR}`);
}

main().catch(console.error);
