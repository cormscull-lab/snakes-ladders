import { useEffect, useState } from "react";
import { SubscriptionStatus } from "../backend";
import { THEME_COSTS } from "../game/board";
import type { Difficulty, ThemeId } from "../game/types";
import { getSubscriptionStatus } from "../lib/backendSingleton";
import { DIFFICULTY_UNLOCK_WINS } from "../utils/save";

// Premium theme — subscription-exclusive, not in THEME_COSTS
const PREMIUM_THEME_ID = "premium" as const;

interface MenuScreenProps {
  save: PlayerSave;
  onStart: (name: string, difficulty: Difficulty) => void;
  onViewStats: () => void;
  onBuyTheme: (themeId: ThemeId, cost: number) => void;
  onSetTheme: (themeId: ThemeId) => void;
  onMultiplayer: (name: string) => void;
  onDailyChallenge: (name: string) => void;
  onShop: () => void;
}

import type { PlayerSave } from "../game/types";

const DIFFICULTIES: {
  id: Difficulty;
  label: string;
  description: string;
  multiplier: string;
  color: string;
}[] = [
  {
    id: "easy",
    label: "Easy",
    description: "Relaxed AI",
    multiplier: "1×",
    color: "#7fff7f",
  },
  {
    id: "medium",
    label: "Medium",
    description: "Smart AI",
    multiplier: "2×",
    color: "#63e0ff",
  },
  {
    id: "hard",
    label: "Hard",
    description: "Tactical AI",
    multiplier: "3×",
    color: "#6c63ff",
  },
  {
    id: "expert",
    label: "Expert",
    description: "Expert AI",
    multiplier: "5×",
    color: "#ff6b9d",
  },
];

const COIN_THEMES: {
  id: ThemeId;
  label: string;
  emoji: string;
  gradient: string;
}[] = [
  {
    id: "neon",
    label: "Neon",
    emoji: "💜",
    gradient: "linear-gradient(135deg, #0d0d1a, #6c63ff)",
  },
  {
    id: "forest",
    label: "Forest",
    emoji: "🌿",
    gradient: "linear-gradient(135deg, #1a3a2a, #4a7c59)",
  },
  {
    id: "space",
    label: "Space",
    emoji: "🚀",
    gradient: "linear-gradient(135deg, #0a0e27, #6c0aff)",
  },
];

interface PurchaseModal {
  themeId: ThemeId;
  label: string;
  cost: number;
}

export default function MenuScreen({
  save,
  onStart,
  onViewStats,
  onBuyTheme,
  onSetTheme,
  onMultiplayer,
  onDailyChallenge,
  onShop,
}: MenuScreenProps) {
  const [playerName, setPlayerName] = useState("Player");
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<Difficulty>("easy");
  const [purchaseModal, setPurchaseModal] = useState<PurchaseModal | null>(
    null,
  );
  const [cannotAffordId, setCannotAffordId] = useState<ThemeId | null>(null);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>(
    SubscriptionStatus.none,
  );

  useEffect(() => {
    getSubscriptionStatus()
      .then(setSubStatus)
      .catch(() => {});
  }, []);

  const isSubscribed = subStatus === SubscriptionStatus.active;

  const handleStart = () =>
    onStart(playerName.trim() || "Player", selectedDifficulty);
  const handleMultiplayer = () => onMultiplayer(playerName.trim() || "Player");
  const handleDailyChallenge = () =>
    onDailyChallenge(playerName.trim() || "Player");

  const handleThemeClick = (themeId: ThemeId, label: string, cost: number) => {
    const owned = save.unlockedThemes.includes(themeId);
    if (owned) {
      onSetTheme(themeId);
    } else if (save.coins >= cost) {
      setPurchaseModal({ themeId, label, cost });
    } else {
      setCannotAffordId(themeId);
      setTimeout(() => setCannotAffordId(null), 2000);
    }
  };

  const confirmPurchase = () => {
    if (!purchaseModal) return;
    onBuyTheme(purchaseModal.themeId, purchaseModal.cost);
    onSetTheme(purchaseModal.themeId);
    setPurchaseModal(null);
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center overflow-y-auto"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="menu.page"
    >
      {/* Header */}
      <header
        className="w-full max-w-6xl px-6 py-4 flex items-center justify-between sticky top-0 z-10"
        style={{
          background: "rgba(10,10,26,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(99,224,255,0.15)",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="text-3xl neon-flicker">🎲</span>
          <h1
            className="font-display text-2xl font-black"
            style={{
              color: "#63e0ff",
              textShadow: "0 0 20px rgba(99,224,255,0.7)",
            }}
          >
            Snakes &amp; Ladders
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Shop Button */}
          <button
            type="button"
            onClick={onShop}
            className="flex items-center gap-2 px-4 py-2 rounded-full font-display text-xs font-bold tracking-wider transition-smooth hover:scale-105"
            style={{
              background:
                "linear-gradient(135deg, rgba(255,204,68,0.25), rgba(255,150,0,0.2))",
              border: "1px solid rgba(255,204,68,0.6)",
              color: "#ffcc44",
              boxShadow: "0 0 16px rgba(255,204,68,0.25)",
            }}
            data-ocid="menu.shop_button"
          >
            ⭐ SHOP
          </button>
          {/* Coin Display */}
          <div
            className="flex items-center gap-2 px-4 py-2 rounded-full"
            style={{
              background: "rgba(255,204,68,0.15)",
              border: "1px solid rgba(255,204,68,0.4)",
              boxShadow: "0 0 12px rgba(255,204,68,0.2)",
            }}
            data-ocid="menu.coins_display"
          >
            <span className="text-lg">🪙</span>
            <span
              className="font-display font-bold text-sm"
              style={{ color: "#ffcc44" }}
            >
              {save.coins.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onViewStats}
            className="px-4 py-2 rounded-full font-display text-xs font-bold tracking-wider transition-smooth hover:scale-105"
            style={{
              background: "rgba(108,99,255,0.2)",
              border: "1px solid rgba(108,99,255,0.5)",
              color: "#a89fff",
            }}
            data-ocid="menu.stats_button"
          >
            📊 STATS
          </button>
        </div>
      </header>

      <main className="w-full max-w-6xl px-6 py-8 flex flex-col gap-8">
        {/* Hero */}
        <div className="text-center py-6">
          <h2
            className="font-display text-5xl font-black mb-2 neon-flicker"
            style={{
              color: "#63e0ff",
              textShadow:
                "0 0 30px rgba(99,224,255,0.8), 0 0 60px rgba(99,224,255,0.4)",
            }}
          >
            SNAKES &amp; LADDERS
          </h2>
          <p
            className="font-body text-sm"
            style={{ color: "rgba(99,224,255,0.6)" }}
          >
            Roll the dice · Climb ladders · Dodge snakes
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Player + Start */}
          <div className="flex flex-col gap-6">
            {/* Player Name */}
            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(26,26,62,0.7)",
                border: "1px solid rgba(99,224,255,0.2)",
                backdropFilter: "blur(8px)",
              }}
            >
              <label
                htmlFor="player-name-input"
                className="block font-display text-xs font-bold mb-2"
                style={{ color: "rgba(99,224,255,0.7)" }}
              >
                YOUR NAME
              </label>
              <input
                id="player-name-input"
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.slice(0, 16))}
                className="w-full px-4 py-3 rounded-xl font-display text-lg text-center focus:outline-none transition-smooth"
                style={{
                  background: "rgba(10,10,42,0.8)",
                  border: "1px solid rgba(99,224,255,0.3)",
                  color: "#63e0ff",
                }}
                placeholder="Player"
                maxLength={16}
                data-ocid="menu.name_input"
              />
            </div>

            {/* Difficulty */}
            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(26,26,62,0.7)",
                border: "1px solid rgba(99,224,255,0.2)",
                backdropFilter: "blur(8px)",
              }}
            >
              <p
                className="font-display text-xs font-bold mb-4"
                style={{ color: "rgba(99,224,255,0.7)" }}
              >
                DIFFICULTY
              </p>
              <div className="grid grid-cols-2 gap-3">
                {DIFFICULTIES.map((d) => {
                  const unlocked = save.unlockedDifficulties.includes(d.id);
                  const selected = selectedDifficulty === d.id;
                  const winsNeeded = DIFFICULTY_UNLOCK_WINS[d.id];
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => unlocked && setSelectedDifficulty(d.id)}
                      disabled={!unlocked}
                      data-ocid={`menu.difficulty.${d.id}`}
                      className="relative p-4 rounded-xl text-left transition-smooth overflow-hidden"
                      style={{
                        background: selected
                          ? "linear-gradient(135deg, rgba(99,224,255,0.2), rgba(108,99,255,0.2))"
                          : unlocked
                            ? "rgba(10,10,42,0.6)"
                            : "rgba(10,10,42,0.3)",
                        border: selected
                          ? `2px solid ${d.color}`
                          : unlocked
                            ? "1px solid rgba(99,224,255,0.2)"
                            : "1px solid rgba(99,224,255,0.1)",
                        boxShadow: selected ? `0 0 20px ${d.color}40` : "none",
                        opacity: unlocked ? 1 : 0.5,
                        cursor: unlocked ? "pointer" : "not-allowed",
                      }}
                    >
                      {!unlocked && (
                        <span className="absolute top-2 right-2 text-sm">
                          🔒
                        </span>
                      )}
                      {selected && (
                        <span
                          className="absolute top-2 right-2"
                          style={{ color: d.color }}
                        >
                          ✓
                        </span>
                      )}
                      <div
                        className="font-display text-sm font-bold mb-1"
                        style={{
                          color: unlocked ? d.color : "rgba(255,255,255,0.4)",
                        }}
                      >
                        {d.label}
                      </div>
                      <div
                        className="font-body text-xs"
                        style={{ color: "rgba(255,255,255,0.5)" }}
                      >
                        {unlocked
                          ? d.description
                          : `Unlock at ${winsNeeded} wins`}
                      </div>
                      {unlocked && (
                        <div
                          className="mt-2 font-display text-xs font-bold"
                          style={{ color: d.color }}
                        >
                          {d.multiplier} coins
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start */}
            <button
              type="button"
              onClick={handleStart}
              className="w-full py-5 rounded-2xl font-display text-xl font-black tracking-widest transition-smooth hover:scale-105 pulse-glow"
              style={{
                background: "linear-gradient(135deg, #6c63ff 0%, #63e0ff 100%)",
                color: "#0a0a1a",
                boxShadow:
                  "0 4px 30px rgba(99,224,255,0.4), 0 0 60px rgba(108,99,255,0.2)",
              }}
              data-ocid="menu.start_button"
            >
              🎲 START GAME
            </button>

            {/* Multiplayer + Daily */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleMultiplayer}
                className="py-4 rounded-2xl font-display text-sm font-black tracking-wider transition-smooth hover:scale-105"
                style={{
                  background: "rgba(108,99,255,0.2)",
                  border: "1px solid rgba(108,99,255,0.5)",
                  color: "#a89fff",
                  boxShadow: "0 4px 16px rgba(108,99,255,0.2)",
                }}
                data-ocid="menu.multiplayer_button"
              >
                🌐 MULTIPLAYER
              </button>
              <button
                type="button"
                onClick={handleDailyChallenge}
                className="py-4 rounded-2xl font-display text-sm font-black tracking-wider transition-smooth hover:scale-105"
                style={{
                  background: "rgba(255,204,68,0.15)",
                  border: "1px solid rgba(255,204,68,0.45)",
                  color: "#ffcc44",
                  boxShadow: "0 4px 16px rgba(255,204,68,0.15)",
                }}
                data-ocid="menu.daily_challenge_button"
              >
                📅 DAILY
              </button>
            </div>
          </div>

          {/* Right: Theme Shop */}
          <div className="flex flex-col gap-6">
            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(26,26,62,0.7)",
                border: "1px solid rgba(108,99,255,0.3)",
                backdropFilter: "blur(8px)",
              }}
              data-ocid="menu.themes_panel"
            >
              <div className="flex items-center justify-between mb-5">
                <p
                  className="font-display text-xs font-bold"
                  style={{ color: "rgba(108,99,255,0.9)" }}
                >
                  BOARD THEMES
                </p>
                <button
                  type="button"
                  onClick={onShop}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full font-display text-xs font-bold transition-smooth hover:scale-105"
                  style={{
                    background: "rgba(255,204,68,0.15)",
                    border: "1px solid rgba(255,204,68,0.4)",
                    color: "#ffcc44",
                  }}
                  data-ocid="menu.themes_shop_link"
                >
                  ⭐ More in Shop
                </button>
              </div>

              {/* Tier: Free */}
              <ThemeTierLabel label="FREE" color="rgba(127,255,127,0.8)" />
              <div className="mb-4">
                <FreeThemeCard
                  active={save.activeTheme === "classic"}
                  onSetTheme={() => onSetTheme("classic")}
                />
              </div>

              {/* Tier: Coin Packs */}
              <ThemeTierLabel label="COIN PACKS" color="rgba(255,204,68,0.8)" />
              <div className="grid grid-cols-3 gap-3 mb-4">
                {COIN_THEMES.map((theme) => {
                  const cost = THEME_COSTS[theme.id];
                  const owned = save.unlockedThemes.includes(theme.id);
                  const active = save.activeTheme === theme.id;
                  const canAfford = save.coins >= cost;
                  return (
                    <CoinThemeCard
                      key={theme.id}
                      theme={theme}
                      cost={cost}
                      owned={owned}
                      active={active}
                      canAfford={canAfford}
                      showError={cannotAffordId === theme.id}
                      onClick={() =>
                        handleThemeClick(theme.id, theme.label, cost)
                      }
                    />
                  );
                })}
              </div>

              {/* Tier: Premium */}
              <ThemeTierLabel
                label="PREMIUM"
                color="rgba(255,170,0,0.9)"
                crown
              />
              <PremiumThemeCard
                isSubscribed={isSubscribed}
                isActive={save.activeTheme === PREMIUM_THEME_ID}
                onSubscribe={onShop}
                onEquip={() => onSetTheme(PREMIUM_THEME_ID)}
              />
            </div>

            {/* Quick Stats */}
            <div
              className="rounded-2xl p-5 grid grid-cols-3 gap-4"
              style={{
                background: "rgba(26,26,62,0.5)",
                border: "1px solid rgba(99,224,255,0.1)",
              }}
              data-ocid="menu.stats_summary"
            >
              {[
                { emoji: "🏆", label: "Wins", value: save.stats.wins },
                { emoji: "🎮", label: "Games", value: save.stats.gamesPlayed },
                {
                  emoji: "🪙",
                  label: "Earned",
                  value: save.stats.totalCoinsEarned,
                },
              ].map(({ emoji, label, value }) => (
                <div key={label} className="text-center">
                  <div className="text-xl mb-1">{emoji}</div>
                  <div
                    className="font-display text-lg font-bold"
                    style={{ color: "#63e0ff" }}
                  >
                    {value.toLocaleString()}
                  </div>
                  <div
                    className="font-body text-xs"
                    style={{ color: "rgba(255,255,255,0.4)" }}
                  >
                    {label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Purchase Modal */}
      {purchaseModal && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50 p-4"
          style={{
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(8px)",
          }}
          data-ocid="menu.purchase_dialog"
        >
          <div
            className="w-full max-w-sm rounded-2xl p-8 text-center bounce-in"
            style={{
              background: "linear-gradient(135deg, #1a1a3e, #0a0a26)",
              border: "1px solid rgba(99,224,255,0.4)",
              boxShadow: "0 0 60px rgba(99,224,255,0.2)",
            }}
          >
            <div className="text-5xl mb-4">🎨</div>
            <h3
              className="font-display text-xl font-black mb-2"
              style={{ color: "#63e0ff" }}
            >
              Unlock {purchaseModal.label}?
            </h3>
            <p
              className="font-body text-sm mb-6"
              style={{ color: "rgba(255,255,255,0.6)" }}
            >
              This will cost{" "}
              <span style={{ color: "#ffcc44", fontWeight: "bold" }}>
                {purchaseModal.cost} 🪙
              </span>
              <br />
              You have{" "}
              <span style={{ color: "#ffcc44" }}>{save.coins} coins</span>.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPurchaseModal(null)}
                className="flex-1 py-3 rounded-xl font-display text-sm font-bold transition-smooth hover:scale-105"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "rgba(255,255,255,0.7)",
                }}
                data-ocid="menu.purchase_dialog.cancel_button"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPurchase}
                className="flex-1 py-3 rounded-xl font-display text-sm font-bold transition-smooth hover:scale-105"
                style={{
                  background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                  color: "#0a0a1a",
                  boxShadow: "0 0 20px rgba(99,224,255,0.3)",
                }}
                data-ocid="menu.purchase_dialog.confirm_button"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ThemeTierLabel({
  label,
  color,
  crown,
}: {
  label: string;
  color: string;
  crown?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 mb-2">
      {crown && <span className="text-xs">👑</span>}
      <span
        className="font-display text-xs font-black tracking-widest"
        style={{ color }}
      >
        {label}
      </span>
      <div className="flex-1 h-px" style={{ background: `${color}30` }} />
    </div>
  );
}

function FreeThemeCard({
  active,
  onSetTheme,
}: { active: boolean; onSetTheme: () => void }) {
  return (
    <button
      type="button"
      onClick={onSetTheme}
      data-ocid="menu.theme.classic"
      className="w-full rounded-xl overflow-hidden transition-smooth hover:scale-105 flex items-stretch"
      style={{
        border: active
          ? "2px solid #63e0ff"
          : "1px solid rgba(127,255,127,0.3)",
        boxShadow: active ? "0 0 20px rgba(99,224,255,0.4)" : "none",
      }}
    >
      <div
        className="w-20 flex items-center justify-center text-3xl flex-shrink-0"
        style={{ background: "linear-gradient(135deg, #8b6914, #c5a028)" }}
      >
        🪵
      </div>
      <div
        className="flex-1 px-4 py-3 flex items-center justify-between"
        style={{ background: "rgba(10,10,26,0.85)" }}
      >
        <div>
          <div
            className="font-display text-sm font-bold"
            style={{ color: active ? "#63e0ff" : "rgba(255,255,255,0.85)" }}
          >
            Classic
          </div>
          <div
            className="font-body text-xs mt-0.5"
            style={{ color: "rgba(127,255,127,0.7)" }}
          >
            Free · Always available
          </div>
        </div>
        <div
          className="px-2.5 py-1 rounded-full font-display text-xs font-black"
          style={{
            background: active
              ? "rgba(99,224,255,0.2)"
              : "rgba(127,255,127,0.12)",
            border: active
              ? "1px solid #63e0ff"
              : "1px solid rgba(127,255,127,0.4)",
            color: active ? "#63e0ff" : "rgba(127,255,127,0.9)",
          }}
        >
          {active ? "● Active" : "Equip"}
        </div>
      </div>
    </button>
  );
}

function CoinThemeCard({
  theme,
  cost,
  owned,
  active,
  canAfford,
  showError,
  onClick,
}: {
  theme: { id: ThemeId; label: string; emoji: string; gradient: string };
  cost: number;
  owned: boolean;
  active: boolean;
  canAfford: boolean;
  showError: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-ocid={`menu.theme.${theme.id}`}
      className="relative rounded-xl overflow-hidden transition-smooth hover:scale-105"
      style={{
        border: active
          ? "2px solid #63e0ff"
          : owned
            ? "1px solid rgba(99,224,255,0.3)"
            : canAfford
              ? "1px solid rgba(255,204,68,0.4)"
              : "1px solid rgba(255,255,255,0.1)",
        boxShadow: active ? "0 0 20px rgba(99,224,255,0.5)" : "none",
        opacity: !owned && !canAfford ? 0.45 : 1,
      }}
    >
      {/* Tier badge */}
      <div
        className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded font-display text-xs font-black z-10"
        style={{
          background: "rgba(255,204,68,0.2)",
          border: "1px solid rgba(255,204,68,0.5)",
          color: "#ffcc44",
          fontSize: "0.6rem",
        }}
      >
        🪙
      </div>
      <div
        className="w-full h-20 flex items-center justify-center text-3xl"
        style={{ background: theme.gradient }}
      >
        {theme.emoji}
      </div>
      <div className="p-2" style={{ background: "rgba(10,10,26,0.85)" }}>
        <div
          className="font-display text-xs font-bold"
          style={{ color: active ? "#63e0ff" : "rgba(255,255,255,0.85)" }}
        >
          {theme.label}
        </div>
        <div className="font-body text-xs mt-0.5">
          {active ? (
            <span style={{ color: "#63e0ff" }}>● Active</span>
          ) : owned ? (
            <span style={{ color: "rgba(127,255,127,0.7)" }}>Owned</span>
          ) : (
            <span
              style={{ color: canAfford ? "#ffcc44" : "rgba(255,255,255,0.3)" }}
            >
              {!canAfford && "🔒 "}
              {cost}🪙
            </span>
          )}
        </div>
      </div>
      {active && (
        <div
          className="absolute top-1.5 right-1.5 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold z-10"
          style={{ background: "#63e0ff", color: "#0a0a1a" }}
        >
          ✓
        </div>
      )}
      {showError && (
        <div
          className="absolute inset-0 flex items-center justify-center rounded-xl bounce-in"
          style={{
            background: "rgba(255,40,40,0.82)",
            backdropFilter: "blur(2px)",
          }}
          data-ocid={`menu.theme.${theme.id}.error_state`}
        >
          <span
            className="font-display text-xs font-bold text-center px-2"
            style={{ color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}
          >
            Not enough coins!
          </span>
        </div>
      )}
    </button>
  );
}

function PremiumThemeCard({
  isSubscribed,
  isActive,
  onSubscribe,
  onEquip,
}: {
  isSubscribed: boolean;
  isActive: boolean;
  onSubscribe: () => void;
  onEquip: () => void;
}) {
  return (
    <button
      type="button"
      onClick={isSubscribed ? onEquip : onSubscribe}
      data-ocid="menu.theme.premium"
      className="w-full rounded-xl overflow-hidden transition-smooth hover:scale-105 flex items-stretch"
      style={{
        border: isActive
          ? "2px solid #ffaa00"
          : isSubscribed
            ? "1px solid rgba(255,170,0,0.5)"
            : "1px solid rgba(255,170,0,0.25)",
        boxShadow: isActive
          ? "0 0 24px rgba(255,170,0,0.45)"
          : "0 0 12px rgba(255,170,0,0.1)",
      }}
    >
      <div
        className="w-20 flex items-center justify-center text-3xl flex-shrink-0"
        style={{
          background: "linear-gradient(135deg, #2a1a00, #7a4f00, #ffaa00)",
        }}
      >
        ✨
      </div>
      <div
        className="flex-1 px-4 py-3 flex items-center justify-between"
        style={{ background: "rgba(20,10,0,0.88)" }}
      >
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="font-display text-sm font-bold"
              style={{ color: isActive ? "#ffaa00" : "rgba(255,170,0,0.9)" }}
            >
              Premium
            </span>
            <span className="text-sm">👑</span>
          </div>
          <div
            className="font-body text-xs mt-0.5"
            style={{ color: "rgba(255,170,0,0.55)" }}
          >
            {isSubscribed ? "Subscription benefit" : "Subscribers only"}
          </div>
        </div>
        {isSubscribed ? (
          <div
            className="px-2.5 py-1 rounded-full font-display text-xs font-black"
            style={{
              background: isActive
                ? "rgba(255,170,0,0.25)"
                : "rgba(255,170,0,0.12)",
              border: isActive
                ? "1px solid #ffaa00"
                : "1px solid rgba(255,170,0,0.4)",
              color: isActive ? "#ffaa00" : "rgba(255,170,0,0.9)",
            }}
          >
            {isActive ? "● Active" : "Equip"}
          </div>
        ) : (
          <div
            className="px-2.5 py-1 rounded-full font-display text-xs font-black"
            style={{
              background:
                "linear-gradient(135deg, rgba(255,170,0,0.2), rgba(255,204,68,0.1))",
              border: "1px solid rgba(255,170,0,0.5)",
              color: "#ffaa00",
            }}
          >
            Subscribe
          </div>
        )}
      </div>
    </button>
  );
}
