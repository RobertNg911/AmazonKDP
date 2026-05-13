/**
 * AI Disclosure Checker
 * Verifies Amazon 2025+ AI disclosure policy compliance
 */

import { DisclosureResult, ListingData } from '../types/listing-types';

/**
 * Standard AI disclosure phrases recognized by Amazon
 */
const REQUIRED_DISCLOSURE_PATTERNS = [
  /ai[\s-]?generated/gi,
  /artificial[\s-]?intelligence/gi,
  /ai[\s-]?assisted/gi,
  /created with ai/gi,
  /generated using ai/gi,
  /created using ai/gi,
  /ai[\s-]?created/gi,
  /machine[\s-]?generated/gi,
];

/**
 * Recommended disclosure text options
 */
export const RECOMMENDED_DISCLOSURES = [
  'This book was created using AI-assisted technology.',
  'Cover design generated using artificial intelligence.',
  'AI was used to help create this product.',
  'This product was created with AI assistance.',
];

/**
 * Check if product description contains AI disclosure
 * @param description - Product description text
 * @returns true if disclosure found
 */
function hasAiDisclosure(description: string): boolean {
  if (!description || description.trim().length === 0) {
    return false;
  }
  
  return REQUIRED_DISCLOSURE_PATTERNS.some(pattern => 
    pattern.test(description)
  );
}

/**
 * Find where disclosure is missing
 * @param listing - Listing data to check
 * @returns Array of missing disclosure types
 */
function findMissingDisclosures(listing: ListingData): string[] {
  const missing: string[] = [];
  
  // Check product description
  if (!listing.productDescription) {
    missing.push('productDescription');
  } else if (!hasAiDisclosure(listing.productDescription)) {
    missing.push('productDescription (no AI disclosure found)');
  }
  
  return missing;
}

/**
 * Check AI disclosure compliance for a listing
 * @param listing - Listing data to verify
 * @returns Compliance result
 */
export function checkAiDisclosureCompliance(listing: ListingData): DisclosureResult {
  const issues: string[] = [];
  let disclosureRequired = true;
  let compliant = true;
  
  // Check if any AI was used (would be set by the agent)
  // For now, we assume AI is used for covers and content
  
  // Check product description
  if (!listing.productDescription || listing.productDescription.trim().length === 0) {
    issues.push('Product description is empty');
    compliant = false;
  } else if (!hasAiDisclosure(listing.productDescription)) {
    issues.push('AI disclosure not found in product description');
    compliant = false;
  }
  
  // Check bullet points if AI-generated
  if (listing.bulletPoints && listing.bulletPoints.length > 0) {
    const bulletsContainAi = listing.bulletPoints.some(bullet => 
      hasAiDisclosure(bullet)
    );
    if (bulletsContainAi && !hasAiDisclosure(listing.productDescription)) {
      issues.push('Bullets contain AI disclosure but description does not');
      compliant = false;
    }
  }
  
  // Check backend keywords don't contain prohibited terms
  // (handled by keyword optimizer, but we can double-check)
  
  // If no issues found, compliance is true
  const recommendedDisclosureText = RECOMMENDED_DISCLOSURES[0];
  
  return {
    compliant,
    disclosureRequired,
    recommendedDisclosureText,
    issues,
  };
}

/**
 * Add AI disclosure to product description
 * @param description - Original product description
 * @param disclosureText - Disclosure text to add
 * @returns Updated description with disclosure
 */
export function addAiDisclosure(
  description: string,
  disclosureText: string = RECOMMENDED_DISCLOSURES[0]
): string {
  // Check if already has disclosure
  if (hasAiDisclosure(description)) {
    return description;
  }
  
  // Add disclosure at the end
  return `${description}\n\n${disclosureText}`;
}

/**
 * Validate disclosure placement
 * @param description - Product description
 * @returns Validation result
 */
export function validateDisclosurePlacement(description: string): {
  valid: boolean;
  message: string;
} {
  if (!description) {
    return { valid: false, message: 'Description is empty' };
  }
  
  if (!hasAiDisclosure(description)) {
    return { valid: false, message: 'No AI disclosure found' };
  }
  
  // Check if disclosure is in a visible place (not hidden)
  const descLower = description.toLowerCase();
  const disclosureIndex = descLower.search(/ai[\s-]?(generated|assisted|created)/);
  
  if (disclosureIndex === -1) {
    return { valid: false, message: 'AI disclosure not found in description' };
  }
  
  // Ensure disclosure is not at the very end (might be hidden)
  if (disclosureIndex > description.length - 50) {
    return { 
      valid: true, 
      message: 'Warning: disclosure is at the very end of description' 
    };
  }
  
  return { valid: true, message: 'Disclosure placement is good' };
}

/**
 * Get recommended disclosure text
 * @param context - Context for which disclosure is needed
 * @returns Appropriate disclosure text
 */
export function getRecommendedDisclosure(context: {
  hasAiCover?: boolean;
  hasAiContent?: boolean;
  hasAiTitle?: boolean;
}): string {
  const parts: string[] = [];
  
  if (context.hasAiCover) {
    parts.push('Cover design generated using artificial intelligence.');
  }
  
  if (context.hasAiContent || context.hasAiTitle) {
    parts.push('This book was created using AI-assisted technology.');
  }
  
  if (parts.length === 0) {
    return RECOMMENDED_DISCLOSURES[0];
  }
  
  return parts.join(' ');
}

export default checkAiDisclosureCompliance;