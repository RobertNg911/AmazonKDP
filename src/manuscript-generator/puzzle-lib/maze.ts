/**
 * Maze Generator — Recursive backtracking maze algorithm
 * Phase 3, Wave 1: MGN-02 — Activity book puzzle generation
 */

export interface MazeCell {
  x: number;
  y: number;
  walls: { top: boolean; right: boolean; bottom: boolean; left: boolean };
  visited: boolean;
}

export interface MazeData {
  width: number;
  height: number;
  cells: MazeCell[][];
  start: { x: number; y: number };
  end: { x: number; y: number };
}

function initCells(width: number, height: number): MazeCell[][] {
  const cells: MazeCell[][] = [];
  for (let y = 0; y < height; y++) {
    const row: MazeCell[] = [];
    for (let x = 0; x < width; x++) {
      row.push({
        x, y,
        walls: { top: true, right: true, bottom: true, left: true },
        visited: false,
      });
    }
    cells.push(row);
  }
  return cells;
}

function getUnvisitedNeighbor(cells: MazeCell[][], x: number, y: number, width: number, height: number): { x: number; y: number } | null {
  const neighbors: { x: number; y: number }[] = [];
  if (x > 0) neighbors.push({ x: x - 1, y });
  if (x < width - 1) neighbors.push({ x: x + 1, y });
  if (y > 0) neighbors.push({ x, y: y - 1 });
  if (y < height - 1) neighbors.push({ x, y: y + 1 });

  const unvisited = neighbors.filter(n => !cells[n.y][n.x].visited);
  if (unvisited.length === 0) return null;
  return unvisited[Math.floor(Math.random() * unvisited.length)];
}

function removeWall(cells: MazeCell[][], from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 1) { cells[from.y][from.x].walls.right = false; cells[to.y][to.x].walls.left = false; }
  if (dx === -1) { cells[from.y][from.x].walls.left = false; cells[to.y][to.x].walls.right = false; }
  if (dy === 1) { cells[from.y][from.x].walls.bottom = false; cells[to.y][to.x].walls.top = false; }
  if (dy === -1) { cells[from.y][from.x].walls.top = false; cells[to.y][to.x].walls.bottom = false; }
}

/**
 * Generate a maze using recursive backtracking (depth-first search).
 * Start is top-left (0,0), end is bottom-right (width-1, height-1).
 */
export function generateMaze(width: number, height: number): MazeData {
  const cells = initCells(width, height);
  const stack: { x: number; y: number }[] = [];

  // Start at (0, 0)
  cells[0][0].visited = true;
  stack.push({ x: 0, y: 0 });

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbor = getUnvisitedNeighbor(cells, current.x, current.y, width, height);

    if (neighbor) {
      cells[neighbor.y][neighbor.x].visited = true;
      removeWall(cells, current, neighbor);
      stack.push(neighbor);
    } else {
      stack.pop();
    }
  }

  return {
    width,
    height,
    cells,
    start: { x: 0, y: 0 },
    end: { x: width - 1, y: height - 1 },
  };
}
