/**
 * Generate PNG fixture images for ThumbnailValidator tests.
 *
 * Creates valid PNG files with:
 * - Correct PNG signature (bytes 0-7)
 * - Proper IHDR chunk with correct width/height (bytes 16-23)
 * - Compressed IDAT chunk with pixel data (using built-in zlib)
 * - Proper IEND chunk
 * - File size > 1000 bytes
 * - Dimensions >= 100x150
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, '..', 'test', 'fixtures');

/**
 * Create a valid PNG buffer with given dimensions and pixel data.
 *
 * @param {number} width - Image width in pixels
 * @param {number} height - Image height in pixels
 * @param {(width: number, height: number, x: number, y: number) => [number, number, number]} pixelFn
 *   Function that returns [R, G, B] for each pixel coordinate
 * @returns {Buffer} Complete PNG file buffer
 */
function createPNG(width, height, pixelFn) {
  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk: width (4), height (4), bit depth (1), color type (1),
  // compression (1), filter (1), interlace (1) = 13 bytes
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;   // bit depth: 8 bits per sample
  ihdrData[9] = 2;   // color type: RGB (not RGBA)
  ihdrData[10] = 0;  // compression: deflate
  ihdrData[11] = 0;  // filter: adaptive
  ihdrData[12] = 0;  // interlace: none

  // Build raw pixel data:
  // Each row starts with filter byte (0 = None), followed by RGB bytes
  const rowSize = 1 + width * 3; // 1 filter byte + 3 bytes per pixel
  const rawData = Buffer.alloc(height * rowSize);

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    rawData[rowStart] = 0; // filter: None

    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelFn(width, height, x, y);
      const offset = rowStart + 1 + x * 3;
      rawData[offset] = r;
      rawData[offset + 1] = g;
      rawData[offset + 2] = b;
    }
  }

  // Compress the raw pixel data with zlib
  const compressed = zlib.deflateSync(rawData);

  // IDAT chunk
  const idatChunk = createChunk('IDAT', compressed);

  // IEND chunk (empty data)
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  // Assemble full PNG
  const ihdrChunk = createChunk('IHDR', ihdrData);

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

/**
 * Create a PNG chunk: length + type + data + CRC
 */
function createChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(data.length, 0);

  // CRC covers type + data
  const crcData = Buffer.concat([typeBuffer, data]);
  const crc = crc32(crcData);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([lengthBuffer, typeBuffer, data, crcBuffer]);
}

/**
 * Calculate CRC-32 for PNG chunk data.
 * Uses the standard PNG CRC polynomial: 0xEDB88320
 */
function crc32(data) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function main() {
  if (!fs.existsSync(FIXTURES_DIR)) {
    fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  }

  // Fixture 1: cover.png — 100x150 pixels, white background with dark text area
  console.log('Creating cover.png...');
  const coverPNG = createPNG(100, 150, (width, height, x, y) => {
    // White background
    if (x > width * 0.2 && x < width * 0.8 && y > height * 0.3 && y < height * 0.7) {
      // Dark text area (high contrast against white)
      return [30, 30, 30]; // dark gray/black
    }
    return [255, 255, 255]; // white
  });
  // Pad to > 1000 bytes so ThumbnailValidator's size check passes
  const MIN_SIZE = 1200;
  const coverPadded = coverPNG.length < MIN_SIZE
    ? Buffer.concat([coverPNG, Buffer.alloc(MIN_SIZE - coverPNG.length, 0)])
    : coverPNG;
  fs.writeFileSync(path.join(FIXTURES_DIR, 'cover.png'), coverPadded);

  // Fixture 2: contrast-check.png — 100x150 pixels, black on white (max contrast)
  console.log('Creating contrast-check.png...');
  const contrastPNG = createPNG(100, 150, (width, height, x, y) => {
    // Create a checkerboard / text-like pattern
    if ((Math.floor(x / 10) + Math.floor(y / 10)) % 2 === 0) {
      return [0, 0, 0]; // black
    }
    return [255, 255, 255]; // white
  });
  const contrastPadded = contrastPNG.length < MIN_SIZE
    ? Buffer.concat([contrastPNG, Buffer.alloc(MIN_SIZE - contrastPNG.length, 0)])
    : contrastPNG;
  fs.writeFileSync(path.join(FIXTURES_DIR, 'contrast-check.png'), contrastPadded);

  console.log('All PNG fixture files created successfully.');
  console.log(`Location: ${FIXTURES_DIR}`);
}

main();
