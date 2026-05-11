import fs from 'fs';
import type { ThumbnailResult } from '../types/result';

const THUMBNAIL_WIDTH = 100;
const THUMBNAIL_HEIGHT = 150;
const MIN_CONFIDENCE = 0.7;

export class ThumbnailValidator {
  async validate(coverImagePath: string): Promise<ThumbnailResult> {
    const errors: string[] = [];

    if (!fs.existsSync(coverImagePath)) {
      return {
        isValid: false,
        isReadable: false,
        confidence: 0,
        errors: [`Cover image not found: ${coverImagePath}`],
      };
    }

    try {
      const stats = fs.statSync(coverImagePath);
      if (stats.size === 0) {
        return {
          isValid: false,
          isReadable: false,
          confidence: 0,
          errors: ['Cover image is empty'],
        };
      }

      const fileBuffer = fs.readFileSync(coverImagePath);
      const fileExt = coverImagePath.toLowerCase().split('.').pop();

      if (!['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'].includes(fileExt)) {
        errors.push(`Unsupported image format: ${fileExt}`);
      }

      const imageSize = fileBuffer.length;
      if (imageSize < 1000) {
        errors.push(`Image file too small (${imageSize} bytes) - may be corrupted`);
      }

      const isReadable = await this.checkImageReadability(fileBuffer);
      const confidence = isReadable ? MIN_CONFIDENCE : 0;

      return {
        isValid: isReadable && errors.length === 0,
        isReadable,
        confidence,
        errors,
      };
    } catch (e) {
      return {
        isValid: false,
        isReadable: false,
        confidence: 0,
        errors: [`Failed to validate thumbnail: ${e}`],
      };
    }
  }

  private async checkImageReadability(buffer: Buffer): Promise<boolean> {
    try {
      const header = buffer.slice(0, 8).toString('hex');

      const isPNG = header.startsWith('89504e47');
      const isJPEG = header.startsWith('ffd8ff');
      const isGIF = header.startsWith('47494638');
      const isWEBP = header.startsWith('52494646');
      const isBMP = header.startsWith('424d');

      if (!isPNG && !isJPEG && !isGIF && !isWEBP && !isBMP) {
        return false;
      }

      if (isPNG) {
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);
        return width >= THUMBNAIL_WIDTH && height >= THUMBNAIL_HEIGHT;
      }

      if (isJPEG) {
        let offset = 2;
        while (offset < buffer.length) {
          if (buffer[offset] !== 0xff) break;
          const marker = buffer[offset + 1];
          if (marker === 0xc0 || marker === 0xc2) {
            const height = buffer.readUInt16BE(offset + 5);
            const width = buffer.readUInt16BE(offset + 7);
            return width >= THUMBNAIL_WIDTH && height >= THUMBNAIL_HEIGHT;
          }
          offset += 2 + buffer.readUInt16BE(offset + 2);
        }
        return true;
      }

      if (isGIF) {
        const width = buffer.readUInt16LE(6);
        const height = buffer.readUInt16LE(8);
        return width >= THUMBNAIL_WIDTH && height >= THUMBNAIL_HEIGHT;
      }

      if (isBMP) {
        const width = buffer.readUInt32LE(18);
        const height = Math.abs(buffer.readInt32LE(22));
        return width >= THUMBNAIL_WIDTH && height >= THUMBNAIL_HEIGHT;
      }

      if (isWEBP) {
        const signature = buffer.slice(0, 4).toString();
        if (signature === 'RIFP') {
          let offset = 12;
          while (offset < buffer.length - 8) {
            const chunk = buffer.slice(offset, offset + 4).toString();
            const size = buffer.readUInt32LE(offset + 4);
            if (chunk === 'VP8 ') {
              return true;
            }
            if (chunk === 'VP8L') {
              const bits = buffer[offset + 8];
              const width = (bits & 0x3fff) + 1;
              const height = ((bits >> 10) & 0x3fff) + 1;
              return width >= THUMBNAIL_WIDTH && height >= THUMBNAIL_HEIGHT;
            }
            offset += 8 + size;
          }
        }
      }

      return buffer.length > 5000;
    } catch {
      return false;
    }
  }
}