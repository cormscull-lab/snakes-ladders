import type { Difficulty, PlayerSave, ThemeId } from "../game/types";

const SAVE_KEY = "snakes_ladders_save_v1";

export const DEFAULT_SAVE: PlayerSave = {
  coins: 0,
  unlockedDifficulties: ["easy"],
  unlockedThemes: ["classic"],
  activeTheme: "classic",
  stats: {
    wins: 0,
    gamesPlayed: 0,
    totalCoinsEarned: 0,
  },
};

export function loadSave(): PlayerSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerSave>;
      return {
        coins: parsed.coins ?? DEFAULT_SAVE.coins,
        unlockedDifficulties:
          (parsed.unlockedDifficulties as Difficulty[]) ??
          DEFAULT_SAVE.unlockedDifficulties,
        unlockedThemes:
          (parsed.unlockedThemes as ThemeId[]) ?? DEFAULT_SAVE.unlockedThemes,
        activeTheme:
          (parsed.activeTheme as ThemeId) ?? DEFAULT_SAVE.activeTheme,
        stats: {
          wins: parsed.stats?.wins ?? 0,
          gamesPlayed: parsed.stats?.gamesPlayed ?? 0,
          totalCoinsEarned: parsed.stats?.totalCoinsEarned ?? 0,
        },
      };
    }
  } catch {
    // ignore parse errors
  }
  return { ...DEFAULT_SAVE, stats: { ...DEFAULT_SAVE.stats } };
}

export function writeSave(save: PlayerSave): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

export const DIFFICULTY_UNLOCK_WINS: Record<Difficulty, number> = {
  easy: 0,
  medium: 1,
  hard: 3,
  expert: 7,
};

export function computeUnlockedDifficulties(wins: number): Difficulty[] {
  const all: Difficulty[] = ["easy", "medium", "hard", "expert"];
  return all.filter((d) => wins >= DIFFICULTY_UNLOCK_WINS[d]);
}
