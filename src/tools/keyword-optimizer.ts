/**
 * Keyword Optimizer
 * Optimizes backend keywords for Amazon's search algorithm
 * Enforces 7 field limit with 249 bytes total across all fields
 */

import { KeywordOptimizationResult } from '../types/listing-types';

/**
 * Amazon backend keyword limits (2025+)
 */
export const KEYWORD_LIMITS = {
  maxFields: 7,
  maxBytesPerField: 249,
  maxBytesTotal: 249,
};

/**
 * Prohibited keywords that Amazon doesn't allow
 */
const PROHIBITED_KEYWORDS = [
  'amazon',
  'kindle',
  'kdp',
  'free',
  'best',
  'top',
  '#1',
  'new',
  'sale',
  'cheap',
  'guarantee',
];

/**
 * Calculate byte length of a string (not character length)
 * @param str - String to measure
 * @returns Byte length
 */
export function calculateBytes(str: string): number {
  return Buffer.byteLength(str, 'utf8');
}

/**
 * Remove prohibited keywords from a list
 * @param keywords - Array of keywords
 * @returns Filtered keywords without prohibited terms
 */
export function filterProhibitedKeywords(keywords: string[]): string[] {
  const lowerKeywords = keywords.map(k => k.toLowerCase().trim());
  
  return keywords.filter((keyword, index) => {
    const lowerKeyword = lowerKeywords[index];
    return !PROHIBITED_KEYWORDS.some(prohibited => 
      lowerKeyword.includes(prohibited)
    );
  });
}

/**
 * Deduplicate keywords while preserving order
 * @param keywords - Array of keywords
 * @returns Deduplicated array
 */
export function deduplicateKeywords(keywords: string[]): string[] {
  const seen = new Set<string>();
  return keywords.filter(keyword => {
    const normalized = keyword.toLowerCase().trim();
    if (seen.has(normalized)) {
      return false;
    }
    seen.add(normalized);
    return true;
  });
}

/**
 * Optimize backend keywords for Amazon
 * @param keywords - Array of keywords from niche
 * @param maxBytesPerField - Maximum bytes per field (default 249)
 * @returns Optimized keyword fields
 */
export function optimizeBackendKeywords(
  keywords: string[],
  maxBytesPerField: number = KEYWORD_LIMITS.maxBytesPerField
): KeywordOptimizationResult {
  const warnings: string[] = [];
  
  // Step 1: Filter prohibited keywords
  let optimized = filterProhibitedKeywords(keywords);
  
  // Step 2: Deduplicate
  optimized = deduplicateKeywords(optimized);
  
  // Step 3: Sort by relevance (assume first keywords are more important)
  // In production, could use keyword research data to score relevance
  
  // Step 4: Split into 7 fields
  const fields: string[] = [];
  let currentField = '';
  let fieldIndex = 0;
  
  for (const keyword of optimized) {
    const keywordWithSpace = currentField ? ` ${keyword}` : keyword;
    const potentialBytes = calculateBytes(currentField + keywordWithSpace);
    
    if (potentialBytes <= maxBytesPerField) {
      currentField += keywordWithSpace;
    } else {
      // Current field would exceed limit, save it and start new
      if (currentField) {
        fields.push(currentField);
        fieldIndex++;
      }
      
      // Check if keyword itself fits
      if (calculateBytes(keyword) > maxBytesPerField) {
        warnings.push(`Keyword "${keyword}" exceeds ${maxBytesPerField} bytes and was truncated`);
        // Truncate keyword to fit
        const truncated = keyword.slice(0, maxBytesPerField - 1);
        currentField = truncated;
      } else {
        currentField = keyword;
      }
    }
    
    // Stop at 7 fields
    if (fieldIndex >= KEYWORD_LIMITS.maxFields - 1 && currentField) {
      fields.push(currentField);
      currentField = '';
      break;
    }
  }
  
  // Add remaining content
  if (currentField && fields.length < KEYWORD_LIMITS.maxFields) {
    fields.push(currentField);
  }
  
  // Pad to 7 fields with empty strings if needed
  while (fields.length < KEYWORD_LIMITS.maxFields) {
    fields.push('');
  }
  
  // Calculate total bytes
  const totalBytes = fields.reduce((sum, field) => sum + calculateBytes(field), 0);
  
  // Check if total exceeds limit
  const valid = totalBytes <= KEYWORD_LIMITS.maxBytesTotal;
  
  if (!valid) {
    warnings.push(`Total backend keywords (${totalBytes} bytes) exceeds ${KEYWORD_LIMITS.maxBytesTotal} byte limit`);
  }
  
  return {
    fields: fields.slice(0, KEYWORD_LIMITS.maxFields),
    totalBytes,
    valid,
    warnings,
  };
}

/**
 * Validate keyword fields
 * @param fields - Array of keyword fields
 * @returns Validation result
 */
export function validateKeywordFields(fields: string[]): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Check field count
  if (fields.length !== KEYWORD_LIMITS.maxFields) {
    errors.push(`Expected ${KEYWORD_LIMITS.maxFields} fields, got ${fields.length}`);
  }
  
  // Check each field
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    const bytes = calculateBytes(field);
    
    if (bytes > KEYWORD_LIMITS.maxBytesPerField) {
      errors.push(`Field ${i + 1} exceeds ${KEYWORD_LIMITS.maxBytesPerField} bytes (${bytes} bytes)`);
    }
    
    if (bytes === 0) {
      warnings.push(`Field ${i + 1} is empty`);
    }
  }
  
  // Check total
  const totalBytes = fields.reduce((sum, field) => sum + calculateBytes(field), 0);
  if (totalBytes > KEYWORD_LIMITS.maxBytesTotal) {
    errors.push(`Total bytes (${totalBytes}) exceeds ${KEYWORD_LIMITS.maxBytesTotal} byte limit`);
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export default optimizeBackendKeywords;