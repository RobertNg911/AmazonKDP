/**
 * Word Search Generator
 * Phase 3, Wave 1: MGN-02 — Activity book puzzle generation
 */

export interface WordSearchGrid {
  grid: string[][];
  words: { word: string; start: { x: number; y: number }; direction: string }[];
}

type Direction = { dx: number; dy: number };

const DIRECTIONS: Direction[] = [
  { dx: 1, dy: 0 },   // right
  { dx: -1, dy: 0 },  // left
  { dx: 0, dy: 1 },   // down
  { dx: 0, dy: -1 },  // up
  { dx: 1, dy: 1 },   // down-right
  { dx: 1, dy: -1 },  // up-right
  { dx: -1, dy: 1 },  // down-left
  { dx: -1, dy: -1 }, // up-left
];

const DIRECTION_NAMES: Record<string, string> = {
  '1,0': 'right',
  '-1,0': 'left',
  '0,1': 'down',
  '0,-1': 'up',
  '1,1': 'down-right',
  '1,-1': 'up-right',
  '-1,1': 'down-left',
  '-1,-1': 'up-left',
};

function randomLetter(): string {
  return String.fromCharCode(65 + Math.floor(Math.random() * 26));
}

function canPlaceWord(
  grid: string[][],
  word: string,
  startX: number,
  startY: number,
  dir: Direction,
  width: number,
  height: number,
): boolean {
  const endX = startX + dir.dx * (word.length - 1);
  const endY = startY + dir.dy * (word.length - 1);
  if (endX < 0 || endX >= width || endY < 0 || endY >= height) return false;

  for (let i = 0; i < word.length; i++) {
    const x = startX + dir.dx * i;
    const y = startY + dir.dy * i;
    const existing = grid[y][x];
    if (existing !== '' && existing !== word[i]) return false;
  }
  return true;
}

function placeWord(
  grid: string[][],
  word: string,
  startX: number,
  startY: number,
  dir: Direction,
): void {
  for (let i = 0; i < word.length; i++) {
    const x = startX + dir.dx * i;
    const y = startY + dir.dy * i;
    grid[y][x] = word[i];
  }
}

function fillEmptyCells(grid: string[][]): void {
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] === '') {
        grid[y][x] = randomLetter();
      }
    }
  }
}

/**
 * Generate a word search grid placing all words with intersection support.
 * Words are placed in random directions (8 possible).
 * Remaining cells are filled with random letters.
 */
export function generateWordSearch(words: string[], width: number, height: number): WordSearchGrid {
  // Initialize empty grid
  const grid: string[][] = Array.from({ length: height }, () => Array(width).fill(''));
  const placed: { word: string; start: { x: number; y: number }; direction: string }[] = [];

  // Sort words by length (longest first) for easier placement
  const sortedWords = [...words].sort((a, b) => b.length - a.length);

  for (const word of sortedWords) {
    const upperWord = word.toUpperCase();
    const shuffledDirs = shuffleArr([...DIRECTIONS]);
    let placed_ = false;

    // Try each cell as starting point (randomized)
    const positions = shuffleArr(
      Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => ({ x, y }))
      ).flat()
    );

    for (const { x, y } of positions) {
      if (placed_) break;
      for (const dir of shuffledDirs) {
        if (canPlaceWord(grid, upperWord, x, y, dir, width, height)) {
          placeWord(grid, upperWord, x, y, dir);
          const dirKey = `${dir.dx},${dir.dy}`;
          placed.push({
            word: upperWord,
            start: { x, y },
            direction: DIRECTION_NAMES[dirKey] || `${dir.dx},${dir.dy}`,
          });
          placed_ = true;
          break;
        }
      }
    }

    // If word couldn't be placed, still add it to placed list for tracking
    if (!placed_) {
      placed.push({ word: upperWord, start: { x: 0, y: 0 }, direction: 'unplaced' });
    }
  }

  fillEmptyCells(grid);

  return { grid, words: placed };
}

function shuffleArr<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
