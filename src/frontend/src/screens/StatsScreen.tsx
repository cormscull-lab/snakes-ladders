import { useEffect, useState } from "react";
import { SubscriptionStatus } from "../backend";
import type { LeaderboardEntry, PlayerStats } from "../game/types";
import {
  getAllTimeLeaderboard,
  getSubscriptionStatus,
  getTodayLeaderboard,
} from "../lib/backendSingleton";

interface StatsScreenProps {
  stats: PlayerStats;
  onBack: () => void;
  onShop?: () => void;
}

type LeaderboardTab = "alltime" | "today";

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function StatsScreen({
  stats,
  onBack,
  onShop,
}: StatsScreenProps) {
  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.wins / stats.gamesPlayed) * 100)
      : 0;

  const [tab, setTab] = useState<LeaderboardTab>("alltime");
  const [allTimeEntries, setAllTimeEntries] = useState<LeaderboardEntry[]>([]);
  const [todayEntries, setTodayEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>(
    SubscriptionStatus.none,
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      getAllTimeLeaderboard(),
      getTodayLeaderboard(),
      getSubscriptionStatus(),
    ])
      .then(([all, today, sub]) => {
        if (!cancelled) {
          setAllTimeEntries(all);
          setTodayEntries(today);
          setSubStatus(sub);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const entries = tab === "alltime" ? allTimeEntries : todayEntries;
  const isSubscribed = subStatus === SubscriptionStatus.active;

  const STAT_CARDS = [
    { emoji: "🏆", label: "Total Wins", value: stats.wins, color: "#63e0ff" },
    {
      emoji: "🎮",
      label: "Games Played",
      value: stats.gamesPlayed,
      color: "#6c63ff",
    },
    { emoji: "📊", label: "Win Rate", value: `${winRate}%`, color: "#7fff7f" },
    {
      emoji: "🪙",
      label: "Total Coins Earned",
      value: stats.totalCoinsEarned.toLocaleString(),
      color: "#ffcc44",
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col items-center overflow-y-auto"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="stats.page"
    >
      {/* Header */}
      <header
        className="w-full max-w-4xl px-6 py-4 flex items-center gap-4 sticky top-0 z-10"
        style={{
          background: "rgba(10,10,26,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(99,224,255,0.15)",
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-full font-display text-xs font-bold tracking-wider transition-smooth hover:scale-105"
          style={{
            background: "rgba(99,224,255,0.1)",
            border: "1px solid rgba(99,224,255,0.3)",
            color: "#63e0ff",
          }}
          data-ocid="stats.back_button"
        >
          ← Back
        </button>
        <h1
          className="font-display text-2xl font-black"
          style={{
            color: "#63e0ff",
            textShadow: "0 0 20px rgba(99,224,255,0.7)",
          }}
        >
          STATISTICS
        </h1>

        {/* Subscription Status Indicator */}
        <div className="ml-auto" data-ocid="stats.subscription_status">
          {isSubscribed ? (
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full"
              style={{
                background:
                  "linear-gradient(135deg, rgba(255,170,0,0.2), rgba(255,204,68,0.1))",
                border: "1px solid rgba(255,170,0,0.5)",
                boxShadow: "0 0 14px rgba(255,170,0,0.2)",
              }}
            >
              <span className="text-sm">👑</span>
              <span
                className="font-display text-xs font-black"
                style={{ color: "#ffaa00" }}
              >
                Premium Member
              </span>
            </div>
          ) : (
            onShop && (
              <button
                type="button"
                onClick={onShop}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full font-display text-xs font-bold transition-smooth hover:scale-105"
                style={{
                  background: "rgba(255,170,0,0.08)",
                  border: "1px solid rgba(255,170,0,0.25)",
                  color: "rgba(255,170,0,0.65)",
                }}
                data-ocid="stats.go_premium_link"
              >
                ✨ Go Premium
              </button>
            )
          )}
        </div>
      </header>

      <main className="w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
        {/* Stat Cards Grid */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
          data-ocid="stats.cards_grid"
        >
          {STAT_CARDS.map((card, i) => (
            <div
              key={card.label}
              className="rounded-2xl p-5 text-center slide-in"
              style={{
                background: "rgba(26,26,62,0.7)",
                border: `1px solid ${card.color}33`,
                boxShadow: `0 0 20px ${card.color}15`,
                animationDelay: `${i * 0.08}s`,
              }}
              data-ocid={`stats.card.${i + 1}`}
            >
              <div className="text-3xl mb-3">{card.emoji}</div>
              <div
                className="font-display text-2xl font-black mb-1"
                style={{
                  color: card.color,
                  textShadow: `0 0 10px ${card.color}80`,
                }}
              >
                {card.value}
              </div>
              <div
                className="font-body text-xs"
                style={{ color: "rgba(255,255,255,0.45)" }}
              >
                {card.label}
              </div>
            </div>
          ))}
        </div>

        {/* Subscription Banner (non-subscriber only) */}
        {!isSubscribed && onShop && (
          <button
            type="button"
            onClick={onShop}
            className="rounded-xl px-5 py-4 flex items-center gap-4 w-full text-left transition-smooth hover:scale-[1.01]"
            style={{
              background:
                "linear-gradient(135deg, rgba(255,170,0,0.1), rgba(108,99,255,0.1))",
              border: "1px solid rgba(255,170,0,0.3)",
            }}
            data-ocid="stats.premium_banner"
          >
            <span className="text-2xl">👑</span>
            <div className="flex-1">
              <p
                className="font-display text-sm font-black"
                style={{ color: "#ffaa00" }}
              >
                Unlock Premium
              </p>
              <p
                className="font-body text-xs"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                Get exclusive board themes + more with a monthly subscription
              </p>
            </div>
            <span
              className="font-display text-xs font-bold px-3 py-1 rounded-full"
              style={{
                background: "rgba(255,170,0,0.2)",
                border: "1px solid rgba(255,170,0,0.4)",
                color: "#ffaa00",
              }}
            >
              View Plans
            </span>
          </button>
        )}

        {/* Progress Hint */}
        <div
          className="rounded-xl px-5 py-4 flex items-center gap-3"
          style={{
            background: "rgba(108,99,255,0.12)",
            border: "1px solid rgba(108,99,255,0.3)",
          }}
        >
          <span className="text-2xl">⚡</span>
          <p
            className="font-body text-sm"
            style={{ color: "rgba(255,255,255,0.7)" }}
          >
            {stats.wins === 0
              ? "Play your first game to start earning stats!"
              : stats.wins < 3
                ? `Win ${3 - stats.wins} more game${3 - stats.wins !== 1 ? "s" : ""} to unlock Hard mode.`
                : stats.wins < 7
                  ? `Win ${7 - stats.wins} more game${7 - stats.wins !== 1 ? "s" : ""} to unlock Expert mode.`
                  : "You've unlocked all difficulty levels! Aim for Expert wins."}
          </p>
        </div>

        {/* Leaderboard */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{ border: "1px solid rgba(99,224,255,0.2)" }}
          data-ocid="stats.leaderboard"
        >
          <div
            className="px-6 py-4 flex items-center justify-between"
            style={{ background: "rgba(26,26,62,0.9)" }}
          >
            <h2
              className="font-display text-base font-black"
              style={{ color: "#63e0ff" }}
            >
              🏅 LEADERBOARD
            </h2>
            <div className="flex gap-2">
              {(["alltime", "today"] as LeaderboardTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  data-ocid={`stats.leaderboard.${t}_tab`}
                  className="px-4 py-1.5 rounded-full font-display text-xs font-bold tracking-wider transition-smooth"
                  style={{
                    background:
                      tab === t
                        ? "linear-gradient(135deg, #6c63ff, #63e0ff)"
                        : "rgba(255,255,255,0.06)",
                    border:
                      tab === t ? "none" : "1px solid rgba(255,255,255,0.15)",
                    color: tab === t ? "#0a0a1a" : "rgba(255,255,255,0.55)",
                  }}
                >
                  {t === "alltime" ? "All‑Time" : "Today"}
                </button>
              ))}
            </div>
          </div>

          <div style={{ background: "rgba(10,10,26,0.7)" }}>
            {loading ? (
              <div
                className="py-12 flex flex-col items-center gap-3"
                data-ocid="stats.leaderboard.loading_state"
              >
                <div
                  className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
                  style={{
                    borderColor: "rgba(99,224,255,0.4)",
                    borderTopColor: "transparent",
                  }}
                />
                <p
                  className="font-body text-sm"
                  style={{ color: "rgba(99,224,255,0.5)" }}
                >
                  Loading scores...
                </p>
              </div>
            ) : entries.length === 0 ? (
              <div
                className="py-12 text-center"
                data-ocid="stats.leaderboard.empty_state"
              >
                <div className="text-4xl mb-3">🏆</div>
                <p
                  className="font-body text-sm"
                  style={{ color: "rgba(255,255,255,0.4)" }}
                >
                  No scores yet. Be the first!
                </p>
              </div>
            ) : (
              entries.slice(0, 10).map((entry, i) => (
                <div
                  key={`${entry.playerName}-${i}`}
                  className="flex items-center gap-4 px-6 py-4 transition-smooth hover:bg-white/5"
                  style={{
                    borderBottom:
                      i < entries.length - 1
                        ? "1px solid rgba(255,255,255,0.06)"
                        : "none",
                  }}
                  data-ocid={`stats.leaderboard.item.${i + 1}`}
                >
                  <div
                    className="w-8 text-center font-display text-sm font-black"
                    style={{
                      color: MEDAL[i + 1] ? "#ffcc44" : "rgba(255,255,255,0.3)",
                    }}
                  >
                    {MEDAL[i + 1] ?? i + 1}
                  </div>
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center font-display text-xs font-bold flex-shrink-0"
                    style={{
                      background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                      color: "#0a0a1a",
                    }}
                  >
                    {entry.playerName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className="font-display text-sm font-bold truncate"
                      style={{ color: "rgba(255,255,255,0.9)" }}
                    >
                      {entry.playerName}
                    </div>
                    <div
                      className="font-body text-xs"
                      style={{ color: "rgba(255,255,255,0.35)" }}
                    >
                      {entry.difficulty}
                    </div>
                  </div>
                  <div
                    className="font-display text-sm font-black"
                    style={{ color: "#63e0ff" }}
                  >
                    {Number(entry.score).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
