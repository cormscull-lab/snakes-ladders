import type { DailyResult } from "@/backend";
import { useEffect, useState } from "react";
import { getDailyTop10 } from "../lib/backendSingleton";
import type { DailyGameResult } from "./DailyChallengeScreen";
import { getTodayDate } from "./DailyChallengeScreen";

interface DailyResultScreenProps {
  result: DailyGameResult;
  onViewLeaderboard?: () => void;
  onMenu: () => void;
}

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function DailyResultScreen({
  result,
  onMenu,
}: DailyResultScreenProps) {
  const [entries, setEntries] = useState<DailyResult[]>([]);
  const [loading, setLoading] = useState(true);
  const today = getTodayDate();

  useEffect(() => {
    getDailyTop10(today)
      .then((data) => {
        setEntries(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [today]);

  const myRank =
    entries.findIndex(
      (e) =>
        e.playerName === result.playerName && Number(e.moves) === result.moves,
    ) + 1;

  return (
    <div
      className="min-h-screen flex flex-col items-center overflow-y-auto"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="daily_result.page"
    >
      {/* Header */}
      <header
        className="w-full max-w-2xl px-6 py-4 flex items-center gap-4 sticky top-0 z-10"
        style={{
          background: "rgba(10,10,26,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255,204,68,0.2)",
        }}
      >
        <button
          type="button"
          onClick={onMenu}
          className="flex items-center gap-2 px-4 py-2 rounded-full font-display text-xs font-bold tracking-wider transition-smooth hover:scale-105"
          style={{
            background: "rgba(255,204,68,0.1)",
            border: "1px solid rgba(255,204,68,0.3)",
            color: "#ffcc44",
          }}
          data-ocid="daily_result.back_button"
        >
          ← Menu
        </button>
        <h1
          className="font-display text-xl font-black"
          style={{
            color: "#ffcc44",
            textShadow: "0 0 20px rgba(255,204,68,0.7)",
          }}
        >
          📅 DAILY RESULT
        </h1>
      </header>

      <main className="w-full max-w-2xl px-6 py-8 flex flex-col gap-6">
        {/* Result hero */}
        <div
          className="rounded-2xl p-8 text-center bounce-in"
          style={{
            background:
              "linear-gradient(135deg, rgba(255,204,68,0.15), rgba(26,26,62,0.8))",
            border: "1px solid rgba(255,204,68,0.4)",
            boxShadow: "0 0 60px rgba(255,204,68,0.2)",
          }}
          data-ocid="daily_result.result_panel"
        >
          <div className="text-6xl mb-4">🏆</div>
          <h2
            className="font-display text-3xl font-black mb-2"
            style={{
              color: "#ffcc44",
              textShadow: "0 0 30px rgba(255,204,68,0.8)",
            }}
          >
            Challenge Complete!
          </h2>
          <p
            className="font-body text-sm mb-6"
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            {result.playerName} · {today}
          </p>
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                emoji: "🎲",
                label: "Moves",
                value: result.moves,
                color: "#63e0ff",
              },
              {
                emoji: "🪙",
                label: "Coins",
                value: result.coinsCollected,
                color: "#ffcc44",
              },
              {
                emoji: "🏅",
                label: "Rank",
                value: myRank > 0 ? `#${myRank}` : "—",
                color: "#a89fff",
              },
            ].map(({ emoji, label, value, color }) => (
              <div
                key={label}
                className="rounded-xl p-4"
                style={{
                  background: "rgba(10,10,26,0.6)",
                  border: `1px solid ${color}30`,
                }}
              >
                <div className="text-2xl mb-1">{emoji}</div>
                <div
                  className="font-display text-2xl font-black"
                  style={{ color, textShadow: `0 0 12px ${color}80` }}
                >
                  {value}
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

        {/* Tomorrow CTA */}
        <div
          className="rounded-xl px-5 py-4 flex items-center gap-3"
          style={{
            background: "rgba(108,99,255,0.12)",
            border: "1px solid rgba(108,99,255,0.3)",
          }}
        >
          <span className="text-2xl">⏰</span>
          <p
            className="font-body text-sm"
            style={{ color: "rgba(255,255,255,0.7)" }}
          >
            Come back tomorrow for a new daily board! One attempt per day.
          </p>
        </div>

        {/* Daily Leaderboard */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{ border: "1px solid rgba(255,204,68,0.2)" }}
          data-ocid="daily_result.leaderboard"
        >
          <div
            className="px-6 py-4"
            style={{ background: "rgba(26,26,62,0.9)" }}
          >
            <h2
              className="font-display text-base font-black"
              style={{ color: "#ffcc44" }}
            >
              📅 TODAY'S LEADERBOARD
            </h2>
          </div>
          <div style={{ background: "rgba(10,10,26,0.7)" }}>
            {loading ? (
              <div
                className="py-10 flex flex-col items-center gap-3"
                data-ocid="daily_result.leaderboard.loading_state"
              >
                <div
                  className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
                  style={{
                    borderColor: "rgba(255,204,68,0.4)",
                    borderTopColor: "transparent",
                  }}
                />
                <p
                  className="font-body text-sm"
                  style={{ color: "rgba(255,204,68,0.5)" }}
                >
                  Loading scores...
                </p>
              </div>
            ) : entries.length === 0 ? (
              <div
                className="py-10 text-center"
                data-ocid="daily_result.leaderboard.empty_state"
              >
                <div className="text-4xl mb-3">📅</div>
                <p
                  className="font-body text-sm"
                  style={{ color: "rgba(255,255,255,0.4)" }}
                >
                  No scores yet today!
                </p>
              </div>
            ) : (
              <div>
                {/* Table header */}
                <div
                  className="grid grid-cols-4 px-6 py-2 font-display text-xs font-bold"
                  style={{
                    color: "rgba(255,255,255,0.35)",
                    borderBottom: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <span>#</span>
                  <span>Player</span>
                  <span className="text-right">Moves</span>
                  <span className="text-right">Coins</span>
                </div>
                {entries.slice(0, 10).map((entry, i) => {
                  const isMe =
                    entry.playerName === result.playerName &&
                    Number(entry.moves) === result.moves;
                  return (
                    <div
                      key={`${entry.playerName}-${i}`}
                      className="grid grid-cols-4 items-center px-6 py-3 transition-smooth hover:bg-white/5"
                      style={{
                        borderBottom:
                          i < entries.length - 1
                            ? "1px solid rgba(255,255,255,0.06)"
                            : "none",
                        background: isMe
                          ? "rgba(255,204,68,0.08)"
                          : "transparent",
                      }}
                      data-ocid={`daily_result.leaderboard.item.${i + 1}`}
                    >
                      <span
                        className="font-display text-sm font-black"
                        style={{
                          color: MEDAL[i + 1]
                            ? "#ffcc44"
                            : "rgba(255,255,255,0.3)",
                        }}
                      >
                        {MEDAL[i + 1] ?? i + 1}
                      </span>
                      <span
                        className="font-display text-sm font-bold truncate"
                        style={{
                          color: isMe ? "#ffcc44" : "rgba(255,255,255,0.85)",
                        }}
                      >
                        {entry.playerName}
                        {isMe && " ← you"}
                      </span>
                      <span
                        className="font-display text-sm font-black text-right"
                        style={{ color: "#63e0ff" }}
                      >
                        {Number(entry.moves)}
                      </span>
                      <span
                        className="font-display text-sm font-black text-right"
                        style={{ color: "#ffcc44" }}
                      >
                        {Number(entry.coinsCollected)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Menu button */}
        <button
          type="button"
          onClick={onMenu}
          className="w-full py-4 rounded-2xl font-display text-base font-black tracking-widest transition-smooth hover:scale-105"
          style={{
            background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
            color: "#0a0a1a",
            boxShadow: "0 4px 20px rgba(99,224,255,0.3)",
          }}
          data-ocid="daily_result.menu_button"
        >
          Back to Menu
        </button>
      </main>
    </div>
  );
}
