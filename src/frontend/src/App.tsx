import { useCallback, useEffect, useState } from "react";
import { applyTheme } from "./game/board";
import type {
  GameScreen as AppScreen,
  Difficulty,
  ThemeId,
  WinResult,
} from "./game/types";
import { submitDailyResult, useActorSync } from "./lib/backendSingleton";
import DailyChallengeScreen, {
  type DailyGameResult,
  getTodayDate,
  loadDailySave,
} from "./screens/DailyChallengeScreen";
import DailyResultScreen from "./screens/DailyResultScreen";
import GameScreen from "./screens/GameScreen";
import MenuScreen from "./screens/MenuScreen";
import MultiplayerGameScreen from "./screens/MultiplayerGameScreen";
import MultiplayerLobbyScreen from "./screens/MultiplayerLobbyScreen";
import ShopScreen from "./screens/ShopScreen";
import StatsScreen from "./screens/StatsScreen";
import WinScreen from "./screens/WinScreen";
import { computeUnlockedDifficulties, loadSave, writeSave } from "./utils/save";

type ExtendedScreen =
  | AppScreen
  | "multiplayer-lobby"
  | "multiplayer-game"
  | "daily-challenge"
  | "daily-result"
  | "daily-already-played"
  | "shop";

function getIncomingRoomId(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  return params.get("room") ?? undefined;
}

export default function App() {
  const [screen, setScreen] = useState<ExtendedScreen>(() => {
    if (getIncomingRoomId()) return "multiplayer-lobby";
    return "menu";
  });
  const [save, setSave] = useState(() => loadSave());
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<Difficulty>("easy");
  const [playerName, setPlayerName] = useState("Player");
  const [lastWin, setLastWin] = useState<WinResult | null>(null);
  const [mpRoomId, setMpRoomId] = useState("");
  const [mpPlayerId, setMpPlayerId] = useState("");
  const [dailyResult, setDailyResult] = useState<DailyGameResult | null>(null);

  // Wire actor singleton
  useActorSync();

  // Apply theme on mount and whenever it changes
  useEffect(() => {
    applyTheme(save.activeTheme);
  }, [save.activeTheme]);

  const handleStartGame = useCallback(
    (name: string, difficulty: Difficulty) => {
      setPlayerName(name);
      setSelectedDifficulty(difficulty);
      setScreen("game");
    },
    [],
  );

  const handleWin = useCallback((result: WinResult) => {
    setLastWin(result);
    const current = loadSave();
    const isPlayerWin = result.winner === "player";
    const newStats = {
      wins: current.stats.wins + (isPlayerWin ? 1 : 0),
      gamesPlayed: current.stats.gamesPlayed + 1,
      totalCoinsEarned:
        current.stats.totalCoinsEarned + (isPlayerWin ? result.coinsEarned : 0),
    };
    const newCoins = isPlayerWin
      ? current.coins + result.coinsEarned
      : current.coins;
    const newUnlocked = computeUnlockedDifficulties(newStats.wins);
    const updated = {
      ...current,
      coins: newCoins,
      stats: newStats,
      unlockedDifficulties: newUnlocked,
    };
    writeSave(updated);
    setSave(updated);
    setScreen("win");
  }, []);

  const handleBuyTheme = useCallback((themeId: ThemeId, cost: number) => {
    const current = loadSave();
    if (current.coins < cost) return;
    const updated = {
      ...current,
      coins: current.coins - cost,
      unlockedThemes: current.unlockedThemes.includes(themeId)
        ? current.unlockedThemes
        : [...current.unlockedThemes, themeId],
    };
    writeSave(updated);
    setSave(updated);
  }, []);

  const handleSetTheme = useCallback((themeId: ThemeId) => {
    const current = loadSave();
    const updated = { ...current, activeTheme: themeId };
    writeSave(updated);
    setSave(updated);
    applyTheme(themeId);
  }, []);

  const handleDailyClick = useCallback((name: string) => {
    setPlayerName(name);
    const existing = loadDailySave();
    if (existing) {
      setDailyResult({
        playerName: name,
        moves: existing.moves,
        coinsCollected: existing.coinsCollected,
        date: getTodayDate(),
      });
      setScreen("daily-result");
    } else {
      setScreen("daily-challenge");
    }
  }, []);

  const handleDailyComplete = useCallback(async (result: DailyGameResult) => {
    setDailyResult(result);
    await submitDailyResult(
      result.playerName,
      result.moves,
      result.coinsCollected,
      result.date,
    );
    setScreen("daily-result");
  }, []);

  const handleMultiplayerReady = useCallback(
    (roomId: string, playerId: string) => {
      setMpRoomId(roomId);
      setMpPlayerId(playerId);
      setScreen("multiplayer-game");
    },
    [],
  );

  // ── Screens ──────────────────────────────────────────────────────────────────

  if (screen === "game") {
    return (
      <GameScreen
        playerName={playerName}
        difficulty={selectedDifficulty}
        activeTheme={save.activeTheme}
        coins={save.coins}
        onWin={handleWin}
        onQuit={() => setScreen("menu")}
      />
    );
  }

  if (screen === "win" && lastWin) {
    return (
      <WinScreen
        result={lastWin}
        playerName={playerName}
        coins={save.coins}
        onPlayAgain={() => setScreen("game")}
        onMenu={() => setScreen("menu")}
      />
    );
  }

  if (screen === "stats") {
    return (
      <StatsScreen
        stats={save.stats}
        onBack={() => setScreen("menu")}
        onShop={() => setScreen("shop")}
      />
    );
  }

  if (screen === "shop") {
    return (
      <ShopScreen
        onBack={() => setScreen("menu")}
        onCoinsAdded={(amount) => {
          const current = loadSave();
          const updated = { ...current, coins: current.coins + amount };
          writeSave(updated);
          setSave(updated);
        }}
      />
    );
  }

  if (screen === "multiplayer-lobby") {
    return (
      <MultiplayerLobbyScreen
        playerName={playerName}
        incomingRoomId={getIncomingRoomId()}
        onGameReady={handleMultiplayerReady}
        onBack={() => setScreen("menu")}
      />
    );
  }

  if (screen === "multiplayer-game") {
    return (
      <MultiplayerGameScreen
        roomId={mpRoomId}
        playerId={mpPlayerId}
        playerName={playerName}
        onBack={() => setScreen("menu")}
      />
    );
  }

  if (screen === "daily-challenge") {
    return (
      <DailyChallengeScreen
        playerName={playerName}
        onComplete={handleDailyComplete}
        onBack={() => setScreen("menu")}
      />
    );
  }

  if (screen === "daily-result" && dailyResult) {
    return (
      <DailyResultScreen
        result={dailyResult}
        onMenu={() => setScreen("menu")}
      />
    );
  }

  return (
    <MenuScreen
      save={save}
      onStart={handleStartGame}
      onViewStats={() => setScreen("stats")}
      onBuyTheme={handleBuyTheme}
      onSetTheme={handleSetTheme}
      onMultiplayer={(name) => {
        setPlayerName(name);
        setScreen("multiplayer-lobby");
      }}
      onDailyChallenge={handleDailyClick}
      onShop={() => setScreen("shop")}
    />
  );
}
