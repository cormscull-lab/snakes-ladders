import { useEffect, useRef, useState } from "react";
import type { Difficulty, WinResult } from "../game/types";

interface WinScreenProps {
  result: WinResult;
  playerName: string;
  coins: number;
  onPlayAgain: () => void;
  onMenu: () => void;
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  expert: "Expert",
};

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: "#7fff7f",
  medium: "#63e0ff",
  hard: "#6c63ff",
  expert: "#ff6b9d",
};

function useCountUp(target: number, duration = 1400, delay = 400) {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (target === 0) return;
    let startTime: number | null = null;
    const timeout = setTimeout(() => {
      const step = (timestamp: number) => {
        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Ease-out cubic
        const eased = 1 - (1 - progress) ** 3;
        setValue(Math.round(eased * target));
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        }
      };
      rafRef.current = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timeout);
      cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration, delay]);

  return value;
}

const CONFETTI_COLORS = ["#63e0ff", "#6c63ff", "#ffcc44", "#ff6b9d", "#7fff7f"];

function Confetti() {
  const pieces = Array.from({ length: 28 }, (_, i) => ({
    id: i,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    left: `${(i * 3.7) % 100}%`,
    delay: `${(i * 0.07).toFixed(2)}s`,
    duration: `${1.2 + (i % 5) * 0.3}s`,
    size: 6 + (i % 4) * 2,
  }));

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute top-0 rounded-sm"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            background: p.color,
            animation: `confetti-fall ${p.duration} ${p.delay} ease-in forwards`,
            opacity: 0.9,
          }}
        />
      ))}
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateY(120vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export default function WinScreen({
  result,
  playerName,
  coins,
  onPlayAgain,
  onMenu,
}: WinScreenProps) {
  const isWin = result.winner === "player";
  const animatedCoins = useCountUp(isWin ? result.coinsEarned : 0);
  const diffColor = DIFFICULTY_COLORS[result.difficulty];

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        background: isWin
          ? "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 60%, #0a0a2a 100%)"
          : "linear-gradient(135deg, #1a0a0a 0%, #2a0a1a 60%, #0a0a1a 100%)",
      }}
      data-ocid="win.page"
    >
      {isWin && <Confetti />}

      {/* Background glow orb */}
      <div
        className="absolute rounded-full blur-3xl pointer-events-none"
        style={{
          width: 400,
          height: 400,
          background: isWin ? "rgba(99,224,255,0.12)" : "rgba(255,107,157,0.1)",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
        }}
        aria-hidden="true"
      />

      <div className="w-full max-w-md relative z-10 bounce-in">
        {/* Result Card */}
        <div
          className="rounded-3xl p-8 text-center mb-5 relative overflow-hidden"
          style={{
            background: isWin
              ? "linear-gradient(135deg, rgba(26,26,62,0.95), rgba(10,10,42,0.98))"
              : "linear-gradient(135deg, rgba(42,10,26,0.95), rgba(26,10,20,0.98))",
            border: `1px solid ${isWin ? "rgba(99,224,255,0.4)" : "rgba(255,107,157,0.4)"}`,
            boxShadow: isWin
              ? "0 0 60px rgba(99,224,255,0.2), inset 0 0 40px rgba(99,224,255,0.04)"
              : "0 0 60px rgba(255,107,157,0.2), inset 0 0 40px rgba(255,107,157,0.04)",
          }}
        >
          {/* Icon */}
          <div
            className="text-7xl mb-4 inline-block"
            style={{
              animation: "bounce-in 0.6s cubic-bezier(0.175,0.885,0.32,1.275)",
            }}
          >
            {isWin ? "🏆" : "💀"}
          </div>

          {/* Title */}
          <h1
            className="font-display text-5xl font-black mb-2"
            style={{
              color: isWin ? "#63e0ff" : "#ff6b9d",
              textShadow: isWin
                ? "0 0 30px rgba(99,224,255,0.8), 0 0 60px rgba(99,224,255,0.4)"
                : "0 0 30px rgba(255,107,157,0.8)",
            }}
          >
            {isWin ? "YOU WON!" : "DEFEATED"}
          </h1>

          <p
            className="font-body text-sm mb-6"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            {isWin
              ? `${playerName} reached square 100 first!`
              : "The AI beat you to square 100!"}
          </p>

          {/* Stats Row */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div
              className="rounded-2xl p-4"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
              data-ocid="win.moves_stat"
            >
              <div
                className="font-display text-2xl font-black mb-1"
                style={{ color: "#63e0ff" }}
              >
                {result.moveCount}
              </div>
              <div
                className="font-body text-xs"
                style={{ color: "rgba(255,255,255,0.4)" }}
              >
                Total Moves
              </div>
            </div>
            <div
              className="rounded-2xl p-4"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: `1px solid ${diffColor}33`,
              }}
              data-ocid="win.difficulty_stat"
            >
              <div
                className="font-display text-2xl font-black mb-1"
                style={{ color: diffColor }}
              >
                {DIFFICULTY_LABELS[result.difficulty]}
              </div>
              <div
                className="font-body text-xs"
                style={{ color: "rgba(255,255,255,0.4)" }}
              >
                Difficulty
              </div>
            </div>
          </div>

          {/* Coins Earned (win only) */}
          {isWin && (
            <div
              className="rounded-2xl p-5 bounce-in"
              style={{
                background: "rgba(255,204,68,0.1)",
                border: "1px solid rgba(255,204,68,0.35)",
                boxShadow: "0 0 20px rgba(255,204,68,0.15)",
              }}
              data-ocid="win.coins_earned"
            >
              <div className="text-2xl mb-2">🪙</div>
              <div
                className="font-display text-5xl font-black mb-1"
                style={{
                  color: "#ffcc44",
                  textShadow: "0 0 20px rgba(255,204,68,0.6)",
                }}
              >
                +{animatedCoins.toLocaleString()}
              </div>
              <div
                className="font-body text-xs mb-1"
                style={{ color: "rgba(255,204,68,0.7)" }}
              >
                Coins Earned
              </div>
              <div
                className="font-body text-xs"
                style={{ color: "rgba(255,255,255,0.3)" }}
              >
                Total: {coins.toLocaleString()} coins
              </div>
            </div>
          )}
        </div>

        {/* Difficulty Badge */}
        <div className="flex justify-center mb-5">
          <div
            className="px-4 py-2 rounded-full font-display text-xs font-bold tracking-wider"
            style={{
              background: `${diffColor}22`,
              border: `1px solid ${diffColor}66`,
              color: diffColor,
              boxShadow: `0 0 12px ${diffColor}33`,
            }}
          >
            {DIFFICULTY_LABELS[result.difficulty]} Mode
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-5 rounded-2xl font-display text-lg font-black tracking-widest transition-smooth hover:scale-105 pulse-glow"
            style={{
              background: "linear-gradient(135deg, #6c63ff 0%, #63e0ff 100%)",
              color: "#0a0a1a",
              boxShadow:
                "0 4px 30px rgba(99,224,255,0.35), 0 0 60px rgba(108,99,255,0.2)",
            }}
            data-ocid="win.play_again_button"
          >
            🎲 PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="w-full py-4 rounded-2xl font-display text-sm font-bold tracking-wider transition-smooth hover:scale-105"
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "rgba(255,255,255,0.6)",
            }}
            data-ocid="win.menu_button"
          >
            ← MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
