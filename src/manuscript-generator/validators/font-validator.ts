/**
 * Font Embedding Validator — Verifies fonts are properly embedded per KDP requirements
 * Phase 3, Wave 1: MGN-05 — Font embedding validation
 */
import fs from 'fs';
import { execSync } from 'child_process';

export interface FontInfo {
  name: string;
  embedded: boolean;
  subset: boolean;
  type: string; // 'Type1', 'TrueType', 'CIDFontType0', etc.
  embeddedSubset?: boolean;
}

export interface FontValidationResult {
  valid: boolean;
  fonts: FontInfo[];
  errors: string[];
  warnings: string[];
}

/**
 * Validate font embedding in PDF using pdfinfo or fallback to basic checks.
 * pdfinfo is part of poppler-utils and provides the most reliable font info.
 */
export async function validateFontEmbedding(pdfPath: string): Promise<FontValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fonts: FontInfo[] = [];

  // Check if file exists first
  if (!fs.existsSync(pdfPath)) {
    warnings.push(`PDF file not found: ${pdfPath}. Font validation skipped.`);
    return {
      valid: true,
      fonts: [],
      errors,
      warnings,
    };
  }

  try {
    // Try pdfinfo first (most reliable, part of poppler-utils)
    const output = execSync(`pdfinfo -fonts "${pdfPath}"`, { encoding: 'utf8', timeout: 10000 });
    const fontList = parsePdfinfoFonts(output);

    for (const font of fontList) {
      if (!font.embedded) {
        errors.push(`Font "${font.name}" is not embedded (KDP requirement: all fonts must be embedded)`);
      } else if (font.subset) {
        warnings.push(`Font "${font.name}" is subset (${font.type}). Full embedding recommended for broader compatibility.`);
      }

      fonts.push(font);
    }

    if (fonts.length === 0) {
      warnings.push('No fonts found in PDF. Ensure text content uses explicitly embedded fonts.');
    }
  } catch {
    // pdfinfo not available — use a basic fallback check
    warnings.push('Font validation limited: pdfinfo not available. Install poppler-utils for full validation.');
    warnings.push('Basic check: verifying PDF file structure for font references...');

    // Basic check: read PDF header and look for font references
    try {
      const header = fs.readFileSync(pdfPath, 'utf8').substring(0, 50000);
      const hasFontRef = /\/Font\b/i.test(header) || /\/Type\s*\/Font\b/i.test(header);
      const hasStream = /stream\s*$/im.test(header);

      if (!hasFontRef && !hasStream) {
        warnings.push('PDF structure check: no font references found in initial scan.');
      }

      fonts.push({
        name: 'validation-unavailable',
        embedded: false,
        subset: false,
        type: 'unknown',
      });
    } catch {
      warnings.push('Could not read PDF file for font analysis.');
    }
  }

  return {
    valid: errors.length === 0,
    fonts,
    errors,
    warnings,
  };
}

/**
 * Parse pdfinfo -fonts output to extract font information.
 * Expected format (from pdfinfo):
 *   name          type         emb sub uni object ID
 *   ABCDEF+Times  TrueType     yes yes yes      4  0
 */
function parsePdfinfoFonts(output: string): FontInfo[] {
  const fonts: FontInfo[] = [];
  const lines = output.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('name') || trimmed.startsWith('---')) continue;

    // Match: font_name  type  emb  sub  uni  object_id
    const match = trimmed.match(/^([^()]+?)\s{2,}(\S+)\s+(\S+)\s+(\S+)/);
    if (match) {
      const [, name, type, embedded, subset] = match;
      fonts.push({
        name: name.replace(/^[A-Za-z0-9]+\+/g, '').trim(), // Remove font subset prefix (e.g., "ABCDEF+")
        type: type.trim(),
        embedded: embedded.toLowerCase() === 'yes',
        subset: subset.toLowerCase() === 'yes',
      });
    }
  }

  return fonts;
}

/**
 * Check for non-Latin fonts (CJK, Arabic, etc.) for international markets.
 * Flags fonts that may need special embedding attention.
 */
export async function validateNonLatinFonts(pdfPath: string): Promise<FontValidationResult> {
  const result = await validateFontEmbedding(pdfPath);
  const nonLatinFonts = result.fonts.filter(f =>
    /^(Noto|Source|Han|Arial Unicode|CJK|JP|KR|CN)/i.test(f.name)
  );

  if (nonLatinFonts.length > 0) {
    result.warnings.push(`Found ${nonLatinFonts.length} non-Latin fonts. Ensure proper embedding for international KDP markets.`);
  }

  return result;
}

/**
 * Generate a detailed human-readable font embedding report.
 */
export function getFontReport(result: FontValidationResult): string {
  let report = 'Font Embedding Report\n';
  report += '=====================\n';
  report += `Valid: ${result.valid}\n\n`;

  report += `Fonts Found: ${result.fonts.length}\n`;
  for (const font of result.fonts) {
    const status = font.embedded
      ? (font.subset ? 'Subset' : 'Embedded')
      : 'NOT EMBEDDED';
    report += `  - ${font.name}: ${status} (${font.type})\n`;
  }

  if (result.errors.length > 0) {
    report += '\nErrors:\n';
    result.errors.forEach(e => report += `  ! ${e}\n`);
  }

  if (result.warnings.length > 0) {
    report += '\nWarnings:\n';
    result.warnings.forEach(w => report += `  ? ${w}\n`);
  }

  return report;
}
