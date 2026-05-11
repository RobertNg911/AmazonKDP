/**
 * Book-related types for KDP automation
 */

export type BookType = 'journal' | 'activity' | 'planner' | 'coloring';
export type PaperType = 'white' | 'cream' | 'premium';

export interface NicheData {
  id: string;
  keywords: string[];
  targetAudience: string;
  bookType: BookType;
  pageCount: number;
  trimSize: string;
  categorySuggestions?: string[];
}

export interface KdpTrimSize {
  name: string;
  widthInches: number;
  heightInches: number;
  bleed: number;
  safeZone: number;
}