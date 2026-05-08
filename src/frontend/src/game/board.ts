import type { Difficulty, ThemeId } from "./types";

// Snakes: head -> tail (you slide DOWN)
export const SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
};

// Ladders: bottom -> top (you climb UP)
export const LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

export const BASE_COINS = 100;
// Squares that are forbidden for board coins (snake/ladder endpoints + square 1 + square 100)
export const FORBIDDEN_COIN_SQUARES: Set<number> = new Set([
  1,
  100,
  ...Object.keys(SNAKES).map(Number),
  ...Object.values(SNAKES),
  ...Object.keys(LADDERS).map(Number),
  ...Object.values(LADDERS),
]);

/**
 * Generate `count` random coin squares that are:
 * - not in FORBIDDEN_COIN_SQUARES
 * - not currently occupied by any player
 * - not already in existingCoins
 */
export function generateCoinSquares(
  count: number,
  occupiedSquares: number[] = [],
  existingCoins: number[] = [],
): number[] {
  const taken = new Set([...occupiedSquares, ...existingCoins]);
  const available: number[] = [];
  for (let sq = 2; sq <= 99; sq++) {
    if (!FORBIDDEN_COIN_SQUARES.has(sq) && !taken.has(sq)) {
      available.push(sq);
    }
  }
  // Fisher-Yates shuffle, then take first `count`
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }
  return available.slice(0, count);
}

export function getDifficultyMultiplier(difficulty: Difficulty): number {
  const map: Record<Difficulty, number> = {
    easy: 1,
    medium: 2,
    hard: 3,
    expert: 5,
  };
  return map[difficulty];
}

export const THEME_COSTS: Record<ThemeId, number> = {
  classic: 0,
  neon: 300,
  forest: 500,
  space: 800,
  premium: 0,
};

// Apply theme to document root
export function applyTheme(themeId: ThemeId): void {
  const root = document.documentElement;
  // Remove all theme classes
  root.classList.remove(
    "theme-classic",
    "theme-neon",
    "theme-forest",
    "theme-space",
  );
  if (themeId !== "classic") {
    root.classList.add(`theme-${themeId}`);
  }
}

// Convert square number (1-100) to board grid [row, col]
// The board is numbered from bottom-left, snaking left-right on even rows, right-left on odd rows
export function squareToGridPos(square: number): { row: number; col: number } {
  if (square < 1 || square > 100) return { row: 0, col: 0 };
  const idx = square - 1;
  const row = Math.floor(idx / 10); // 0 = bottom, 9 = top
  const col = row % 2 === 0 ? idx % 10 : 9 - (idx % 10);
  return { row, col };
}

// For isometric rendering, convert grid pos to pixel position
export function gridToIsoPos(
  row: number,
  col: number,
  cellSize: number,
  boardOffsetX: number,
  boardOffsetY: number,
): { x: number; y: number } {
  // Isometric projection
  const isoX = (col - row) * (cellSize / 2);
  const isoY = (col + row) * (cellSize / 4);
  return {
    x: boardOffsetX + isoX,
    y: boardOffsetY - isoY,
  };
}

// AI move strategy based on difficulty
export function getAiMove(
  difficulty: Difficulty,
  diceRoll: number,
  currentPos: number,
): number {
  let newPos = currentPos + diceRoll;
  if (newPos > 100) newPos = currentPos; // Can't go past 100

  // Check for ladder at new position (used to calculate final position)
  const _ladder = LADDERS[newPos];
  // Check for snake at new position
  const snake = SNAKES[newPos];

  if (difficulty === "easy") {
    // Random: always use the dice result as-is
    return newPos;
  }

  if (difficulty === "medium") {
    // 50% chance to recognize and avoid the worst snake
    if (snake && Math.random() > 0.5) {
      // Try to see if staying is better
      return currentPos;
    }
    return newPos;
  }

  if (difficulty === "hard") {
    // Always take ladders, sometimes avoid snakes
    if (snake && Math.random() > 0.3) return currentPos;
    return newPos;
  }

  // Expert: always take ladders, avoid big snakes
  if (snake) {
    const penalty = currentPos - snake;
    if (penalty > 10) return currentPos; // Avoid big snakes
  }
  return newPos;
}
