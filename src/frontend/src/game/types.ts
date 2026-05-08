export type GameScreen = "menu" | "game" | "win" | "stats" | "shop";

export type Difficulty = "easy" | "medium" | "hard" | "expert";

export type ThemeId = "classic" | "neon" | "forest" | "space" | "premium";

export interface PlayerStats {
  wins: number;
  gamesPlayed: number;
  totalCoinsEarned: number;
}

export interface PlayerSave {
  coins: number;
  unlockedDifficulties: Difficulty[];
  unlockedThemes: ThemeId[];
  activeTheme: ThemeId;
  stats: PlayerStats;
}

export interface DiceAnimation {
  isRolling: boolean;
  value: number;
}

export interface PawnAnimation {
  isMoving: boolean;
  fromSquare: number;
  toSquare: number;
  intermediateSquares: number[];
  currentStep: number;
}

export interface GameState {
  playerPosition: number;
  aiPosition: number;
  currentTurn: "player" | "ai";
  diceResult: number;
  playerDiceAnimation: DiceAnimation;
  aiDiceAnimation: DiceAnimation;
  playerPawnAnimation: PawnAnimation | null;
  aiPawnAnimation: PawnAnimation | null;
  message: string;
  difficulty: Difficulty;
  isGameOver: boolean;
  winner: "player" | "ai" | null;
  moveCount: number;
  coinSquares: number[];
}

export interface WinResult {
  winner: "player" | "ai";
  difficulty: Difficulty;
  moveCount: number;
  coinsEarned: number;
  playerName: string;
}

export interface LeaderboardEntry {
  playerName: string;
  score: bigint;
  difficulty: string;
  timestamp: bigint;
}
