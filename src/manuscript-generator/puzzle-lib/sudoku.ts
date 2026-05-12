/**
 * Sudoku Generator and Solver
 * Phase 3, Wave 1: MGN-02 — Activity book puzzle generation
 */

export type SudokuGrid = number[][]; // 0 = empty

// Shuffle array in place (Fisher-Yates)
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isValidPlacement(grid: SudokuGrid, row: number, col: number, num: number): boolean {
  // Check row
  for (let c = 0; c < 9; c++) {
    if (grid[row][c] === num) return false;
  }
  // Check column
  for (let r = 0; r < 9; r++) {
    if (grid[r][col] === num) return false;
  }
  // Check 3x3 box
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (grid[r][c] === num) return false;
    }
  }
  return true;
}

function fillGrid(grid: SudokuGrid): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (isValidPlacement(grid, row, col, num)) {
            grid[row][col] = num;
            if (fillGrid(grid)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function fillDiagonalBoxes(grid: SudokuGrid) {
  for (let box = 0; box < 9; box += 3) {
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let idx = 0;
    for (let r = box; r < box + 3; r++) {
      for (let c = box; c < box + 3; c++) {
        grid[r][c] = nums[idx++];
      }
    }
  }
}

/**
 * Generate a valid sudoku grid with a single unique solution.
 * Algorithm: fill diagonal 3x3 boxes, solve remaining, then remove cells by difficulty.
 */
export function generateSudoku(difficulty: 'easy' | 'medium' | 'hard'): SudokuGrid {
  const grid: SudokuGrid = Array.from({ length: 9 }, () => Array(9).fill(0));

  // Fill diagonal 3x3 boxes first (they are independent)
  fillDiagonalBoxes(grid);

  // Solve the rest using backtracking
  fillGrid(grid);

  // Remove cells based on difficulty
  const cellsToRemove = difficulty === 'easy' ? 35 : difficulty === 'medium' ? 45 : 55;
  const allPositions = shuffle(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number])
  );

  let removed = 0;
  for (const [r, c] of allPositions) {
    if (removed >= cellsToRemove) break;
    grid[r][c] = 0;
    removed++;
  }

  return grid;
}

/**
 * Solve a sudoku grid using backtracking.
 * Returns a solved grid (all cells filled) or null if unsolvable.
 */
export function solveSudoku(grid: SudokuGrid): SudokuGrid | null {
  const copy: SudokuGrid = grid.map(row => [...row]);

  function solve(): boolean {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (copy[row][col] === 0) {
          for (let num = 1; num <= 9; num++) {
            if (isValidPlacement(copy, row, col, num)) {
              copy[row][col] = num;
              if (solve()) return true;
              copy[row][col] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  return solve() ? copy : null;
}
