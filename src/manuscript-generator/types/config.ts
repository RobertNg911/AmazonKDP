/**
 * Manuscript Generator — Configuration types
 * Phase 3, Wave 1: KDP-compliant book configuration objects
 */

export enum KDPTrimSize {
  '5.5x8.5' = '5.5x8.5',
  '6x9' = '6x9',
  '7x10' = '7x10',
  '8.5x11' = '8.5x11',
  '8x10' = '8x10',
  '5x8' = '5x8',
}

export const KDP_TRIM_SIZES: Record<KDPTrimSize, [number, number]> = {
  [KDPTrimSize['5.5x8.5']]: [396, 612],   // points (1" = 72pt)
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
