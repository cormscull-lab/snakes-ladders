import { useCallback, useEffect, useRef, useState } from "react";
import { BASE_COINS, LADDERS, SNAKES, squareToGridPos } from "../game/board";
import {
  isMuted,
  playBoardMove,
  playCoinCollect,
  playDiceRoll,
  playLadderClimb,
  playSnakeFall,
  toggleMute,
} from "../game/sounds";
import type { WinResult } from "../game/types";

interface DailyChallengeScreenProps {
  playerName: string;
  onComplete: (result: DailyGameResult) => void;
  onBack: () => void;
}

export interface DailyGameResult {
  playerName: string;
  moves: number;
  coinsCollected: number;
  date: string;
}

const DICE_FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const CELL_SIZE = 48;
const BOARD_COLS = 10;
const BOARD_ROWS = 10;
const SVG_W = BOARD_COLS * CELL_SIZE;
const SVG_H = BOARD_ROWS * CELL_SIZE;

function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const DAILY_SAVE_KEY = "snl_daily_v1";

export interface DailySaveEntry {
  date: string;
  moves: number;
  coinsCollected: number;
}

export function loadDailySave(): DailySaveEntry | null {
  try {
    const raw = localStorage.getItem(DAILY_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailySaveEntry;
    if (parsed.date !== getTodayDate()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeDailySave(entry: DailySaveEntry): void {
  localStorage.setItem(DAILY_SAVE_KEY, JSON.stringify(entry));
}

function sqToXY(sq: number): { cx: number; cy: number } {
  const { row, col } = squareToGridPos(sq);
  const svgRow = BOARD_ROWS - 1 - row;
  return {
    cx: col * CELL_SIZE + CELL_SIZE / 2,
    cy: svgRow * CELL_SIZE + CELL_SIZE / 2,
  };
}

function cellFill(sq: number, coinSquares: number[]): string {
  if (coinSquares.includes(sq)) return "rgba(255,204,68,0.28)";
  if (SNAKES[sq]) return "rgba(212,85,77,0.28)";
  if (LADDERS[sq]) return "rgba(77,210,140,0.22)";
  const { row, col } = squareToGridPos(sq);
  return (row + col) % 2 === 0
    ? "rgba(108,99,255,0.18)"
    : "rgba(99,224,255,0.10)";
}

function cellStroke(sq: number, coinSquares: number[]): string {
  if (coinSquares.includes(sq)) return "rgba(255,204,68,0.6)";
  if (SNAKES[sq]) return "rgba(220,80,60,0.55)";
  if (LADDERS[sq]) return "rgba(80,210,130,0.55)";
  return "rgba(99,224,255,0.12)";
}

function snakePath(head: number, tail: number): string {
  const h = sqToXY(head);
  const t = sqToXY(tail);
  const mx = (h.cx + t.cx) / 2 + (h.cy - t.cy) * 0.4;
  const my = (h.cy + t.cy) / 2 + (h.cx - t.cx) * 0.4;
  return `M${h.cx},${h.cy} Q${mx},${my} ${t.cx},${t.cy}`;
}

function ladderLines(base: number, top: number) {
  const b = sqToXY(base);
  const t = sqToXY(top);
  const dx = t.cx - b.cx;
  const dy = t.cy - b.cy;
  const len = Math.sqrt(dx * dx + dy * dy);
  const ox = (-dy / len) * 5;
  const oy = (dx / len) * 5;
  const steps = Math.round(len / (CELL_SIZE * 0.9));
  const rungs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (let i = 1; i < steps; i++) {
    const frac = i / steps;
    rungs.push({
      x1: b.cx + dx * frac - ox * 1.6,
      y1: b.cy + dy * frac - oy * 1.6,
      x2: b.cx + dx * frac + ox * 1.6,
      y2: b.cy + dy * frac + oy * 1.6,
    });
  }
  return {
    left: `M${b.cx - ox},${b.cy - oy} L${t.cx - ox},${t.cy - oy}`,
    right: `M${b.cx + ox},${b.cy + oy} L${t.cx + ox},${t.cy + oy}`,
    rungs,
  };
}

/** Generate a seeded set of coin squares for the day (deterministic per date) */
function getDailyCoinSquares(date: string): number[] {
  let seed = 0;
  for (let i = 0; i < date.length; i++)
    seed = (seed * 31 + date.charCodeAt(i)) & 0xffffffff;
  const squares: number[] = [];
  let s = seed;
  while (squares.length < 8) {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    const sq = (Math.abs(s) % 98) + 2; // avoid 1 and 100
    if (!squares.includes(sq) && !SNAKES[sq] && !LADDERS[sq]) squares.push(sq);
  }
  return squares;
}

type Phase = "idle" | "rolling" | "moving" | "checkTrigger" | "done";

export default function DailyChallengeScreen({
  playerName,
  onComplete,
  onBack,
}: DailyChallengeScreenProps) {
  const today = getTodayDate();
  const coinSquares = useRef(getDailyCoinSquares(today));
  const [playerPos, setPlayerPos] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [diceValue, setDiceValue] = useState(0);
  const [diceAnimating, setDiceAnimating] = useState(false);
  const [message, setMessage] = useState(`Roll the dice, ${playerName}!`);
  const [animPos, setAnimPos] = useState<number | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [activeCoinSquares, setActiveCoinSquares] = useState<number[]>([
    ...coinSquares.current,
  ]);
  const [muted, setMuted] = useState(() => isMuted());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const addTimer = useCallback((fn: () => void, ms = 0) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const animatePawn = useCallback(
    (start: number, end: number, onDone: () => void) => {
      const steps: number[] = [];
      const direction = end > start ? 1 : -1;
      for (let s = start + direction; s !== end + direction; s += direction)
        steps.push(s);
      if (!steps.length) {
        onDone();
        return;
      }
      steps.forEach((sq, i) => {
        addTimer(() => {
          setAnimPos(sq);
          playBoardMove();
          if (i === steps.length - 1) addTimer(onDone, 80);
        }, i * 80);
      });
    },
    [addTimer],
  );

  const handleRoll = useCallback(() => {
    if (phase !== "idle") return;
    setPhase("rolling");
    setDiceAnimating(true);
    playDiceRoll();
    const roll = rollDice();
    setDiceValue(roll);
    setMessage(`You rolled a ${roll}!`);
    addTimer(() => {
      setDiceAnimating(false);
      setPhase("moving");
      const raw = Math.min(playerPos + roll, 100);
      animatePawn(playerPos, raw, () => {
        setPlayerPos(raw);
        setAnimPos(null);
        setMoveCount((c) => c + 1);
        // Check coin collection
        if (activeCoinSquares.includes(raw)) {
          setCoinsCollected((c) => c + BASE_COINS);
          setActiveCoinSquares((prev) => prev.filter((s) => s !== raw));
          setMessage(`🪙 Coin collected! +${BASE_COINS}`);
          playCoinCollect();
        }
        setPhase("checkTrigger");
      });
    }, 700);
  }, [phase, playerPos, animatePawn, addTimer, activeCoinSquares]);

  // Check snake/ladder after move
  useEffect(() => {
    if (phase !== "checkTrigger") return;
    const snakeDest = SNAKES[playerPos];
    const ladderDest = LADDERS[playerPos];
    if (snakeDest) {
      setMessage(`🐍 Snake! Sliding down to ${snakeDest}…`);
      playSnakeFall();
      addTimer(() => {
        setPlayerPos(snakeDest);
        if (snakeDest >= 100) {
          finishGame();
          return;
        }
        setPhase("idle");
        setMessage("Your turn! Roll the dice.");
      }, 700);
    } else if (ladderDest) {
      setMessage(`🪜 Ladder! Climbing to ${ladderDest}…`);
      playLadderClimb();
      addTimer(() => {
        setPlayerPos(ladderDest);
        if (ladderDest >= 100) {
          finishGame();
          return;
        }
        setPhase("idle");
        setMessage("Your turn! Roll the dice.");
      }, 700);
    } else if (playerPos >= 100) {
      finishGame();
    } else {
      setPhase("idle");
      setMessage("Your turn! Roll the dice.");
    }
  }, [phase, playerPos, addTimer]);

  function finishGame() {
    setPhase("done");
    setMessage("🏆 You reached square 100!");
    const result: DailyGameResult = {
      playerName,
      moves: moveCount,
      coinsCollected,
      date: today,
    };
    writeDailySave({ date: today, moves: moveCount, coinsCollected });
    addTimer(() => onComplete(result), 1000);
  }

  const visPos = animPos ?? playerPos;
  const pawnXY = visPos > 0 ? sqToXY(visPos) : null;
  const isIdle = phase === "idle";
  const isDone = phase === "done";

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="daily.page"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-cyan-400/60 text-foreground/70 font-body text-xs transition-smooth"
          data-ocid="daily.back_button"
        >
          ← Menu
        </button>
        <div className="text-center">
          <h1
            className="font-display text-base font-bold tracking-widest"
            style={{
              color: "#ffcc44",
              textShadow: "0 0 12px rgba(255,204,68,0.6)",
            }}
          >
            📅 DAILY CHALLENGE
          </h1>
          <p
            className="font-body text-xs"
            style={{ color: "rgba(255,255,255,0.4)" }}
          >
            {today}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            onClick={() => {
              toggleMute();
              setMuted(isMuted());
            }}
            className="flex items-center justify-center w-8 h-8 rounded-lg border transition-smooth hover:border-yellow-400/60"
            style={{
              borderColor: "rgba(255,204,68,0.3)",
              background: "rgba(255,204,68,0.07)",
            }}
            data-ocid="daily.sound_toggle"
          >
            {muted ? (
              <svg
                role="img"
                aria-label="Sound muted"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="rgba(255,204,68,0.45)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg
                role="img"
                aria-label="Sound on"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="rgba(255,204,68,0.85)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-body text-xs"
            style={{
              color: "#ffcc44",
              background: "rgba(255,204,68,0.08)",
              border: "1px solid rgba(255,204,68,0.2)",
            }}
          >
            🪙 {coinsCollected}
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4 overflow-auto">
        {/* Board */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div
            className="rounded-2xl p-2 border"
            style={{
              borderColor: "rgba(255,204,68,0.3)",
              background: "rgba(10,10,30,0.8)",
              boxShadow: "0 0 40px rgba(255,204,68,0.15)",
            }}
          >
            <svg
              width={SVG_W}
              height={SVG_H}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              xmlns="http://www.w3.org/2000/svg"
              style={{ display: "block" }}
              role="img"
              aria-label="Daily Challenge Snakes and Ladders board"
              data-ocid="daily.board_svg"
            >
              {Array.from({ length: 100 }, (_, i) => {
                const sq = i + 1;
                const { row, col } = squareToGridPos(sq);
                const svgRow = BOARD_ROWS - 1 - row;
                const x = col * CELL_SIZE;
                const y = svgRow * CELL_SIZE;
                return (
                  <g key={sq}>
                    <rect
                      x={x + 0.5}
                      y={y + 0.5}
                      width={CELL_SIZE - 1}
                      height={CELL_SIZE - 1}
                      rx={4}
                      fill={cellFill(sq, activeCoinSquares)}
                      stroke={cellStroke(sq, activeCoinSquares)}
                      strokeWidth={0.8}
                    />
                    {activeCoinSquares.includes(sq) && (
                      <text
                        x={x + CELL_SIZE / 2}
                        y={y + CELL_SIZE / 2 + 4}
                        textAnchor="middle"
                        fontSize={12}
                      >
                        🪙
                      </text>
                    )}
                    <text
                      x={x + CELL_SIZE - 4}
                      y={y + CELL_SIZE - 4}
                      fontSize={8}
                      fill="rgba(200,220,255,0.38)"
                      textAnchor="end"
                      fontFamily="var(--font-mono)"
                    >
                      {sq}
                    </text>
                  </g>
                );
              })}

              {Object.entries(SNAKES).map(([headStr, tail]) => {
                const head = Number(headStr);
                return (
                  <g key={`s-${head}`}>
                    <path
                      d={snakePath(head, tail)}
                      fill="none"
                      stroke="rgba(220,60,60,0.20)"
                      strokeWidth={9}
                      strokeLinecap="round"
                    />
                    <path
                      d={snakePath(head, tail)}
                      fill="none"
                      stroke="rgba(240,80,60,0.90)"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      strokeDasharray="6 3"
                    />
                    <circle
                      cx={sqToXY(head).cx}
                      cy={sqToXY(head).cy}
                      r={6}
                      fill="rgba(240,80,60,0.95)"
                    />
                    <circle
                      cx={sqToXY(head).cx}
                      cy={sqToXY(head).cy}
                      r={3}
                      fill="#fff"
                    />
                  </g>
                );
              })}

              {Object.entries(LADDERS).map(([baseStr, top]) => {
                const base = Number(baseStr);
                const { left, right, rungs } = ladderLines(base, top);
                return (
                  <g key={`l-${base}`}>
                    <path
                      d={left}
                      stroke="rgba(255,200,80,0.85)"
                      strokeWidth={2.5}
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      d={right}
                      stroke="rgba(255,200,80,0.85)"
                      strokeWidth={2.5}
                      fill="none"
                      strokeLinecap="round"
                    />
                    {rungs.map((r) => (
                      <line
                        key={`${r.x1.toFixed(1)}-${r.y1.toFixed(1)}`}
                        x1={r.x1}
                        y1={r.y1}
                        x2={r.x2}
                        y2={r.y2}
                        stroke="rgba(255,220,100,0.70)"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                      />
                    ))}
                  </g>
                );
              })}

              {pawnXY && (
                <g>
                  <circle
                    cx={pawnXY.cx}
                    cy={pawnXY.cy}
                    r={12}
                    fill="rgba(255,204,68,0.25)"
                    style={{ filter: "blur(4px)" }}
                  />
                  <circle
                    cx={pawnXY.cx}
                    cy={pawnXY.cy}
                    r={9}
                    fill="#ffcc44"
                    stroke="#fff"
                    strokeWidth={1.5}
                    style={{ filter: "drop-shadow(0 0 6px #ffcc44)" }}
                  />
                  <text
                    x={pawnXY.cx}
                    y={pawnXY.cy + 4}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight="bold"
                    fill="#0a0a1a"
                    fontFamily="var(--font-mono)"
                  >
                    P
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Side panel */}
        <div className="w-full lg:w-60 xl:w-64 flex flex-col gap-3 shrink-0">
          <div
            className="rounded-xl border p-3 text-center"
            style={{
              borderColor: "rgba(255,204,68,0.3)",
              background: "rgba(255,204,68,0.06)",
            }}
            data-ocid="daily.message_panel"
          >
            <p
              className="font-display text-xs font-bold leading-snug"
              style={{
                color: isDone ? "#7fff7f" : "#ffcc44",
                textShadow: "0 0 8px currentColor",
              }}
            >
              {message}
            </p>
          </div>

          {/* Player progress */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,204,68,0.18)",
              background: "rgba(255,204,68,0.05)",
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-5 h-5 rounded-full"
                  style={{
                    background: "#ffcc44",
                    boxShadow: "0 0 8px #ffcc44",
                  }}
                />
                <span
                  className="font-display text-xs font-bold"
                  style={{ color: "#ffcc44" }}
                >
                  {playerName}
                </span>
              </div>
              <span className="font-body text-xs opacity-60">
                sq {playerPos}
              </span>
            </div>
            <div className="w-full rounded-full h-1.5 bg-muted">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${playerPos}%`,
                  background: "linear-gradient(90deg, #ffcc44, #ff8c00)",
                }}
              />
            </div>
          </div>

          {/* Dice */}
          <div
            className="rounded-xl border p-4 text-center"
            style={{
              borderColor: "rgba(255,204,68,0.25)",
              background: "rgba(255,204,68,0.07)",
            }}
            data-ocid="daily.dice_panel"
          >
            <div
              className={`text-5xl mb-3 inline-block select-none ${diceAnimating ? "spin-dice" : ""}`}
            >
              {diceValue > 0 ? DICE_FACES[diceValue - 1] : "🎲"}
            </div>
            {isIdle && !isDone ? (
              <button
                type="button"
                onClick={handleRoll}
                className="w-full py-2.5 rounded-xl font-display font-bold text-xs tracking-widest pulse-glow transition-smooth hover:opacity-90 active:scale-95"
                style={{
                  background: "linear-gradient(135deg, #ffcc44, #ff8c00)",
                  color: "#0a0a1a",
                }}
                data-ocid="daily.roll_button"
              >
                🎲 ROLL DICE
              </button>
            ) : isDone ? (
              <div
                className="font-display text-sm font-bold"
                style={{ color: "#7fff7f", textShadow: "0 0 12px #7fff7f" }}
              >
                🏆 COMPLETE!
              </div>
            ) : (
              <div className="font-body text-xs opacity-50 animate-pulse">
                Rolling...
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className="rounded-xl border p-3 text-center"
              style={{
                borderColor: "rgba(99,224,255,0.15)",
                background: "rgba(99,224,255,0.04)",
              }}
            >
              <div
                className="font-display text-lg font-black"
                style={{ color: "#63e0ff" }}
              >
                {moveCount}
              </div>
              <div className="font-body text-xs opacity-50">Moves</div>
            </div>
            <div
              className="rounded-xl border p-3 text-center"
              style={{
                borderColor: "rgba(255,204,68,0.15)",
                background: "rgba(255,204,68,0.04)",
              }}
            >
              <div
                className="font-display text-lg font-black"
                style={{ color: "#ffcc44" }}
              >
                {coinsCollected}
              </div>
              <div className="font-body text-xs opacity-50">Coins</div>
            </div>
          </div>

          {/* Remaining coins */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,204,68,0.2)",
              background: "rgba(255,204,68,0.05)",
            }}
          >
            <p
              className="font-display text-xs font-bold mb-1"
              style={{ color: "rgba(255,204,68,0.7)" }}
            >
              COIN SQUARES
            </p>
            <p
              className="font-body text-xs"
              style={{ color: "rgba(255,255,255,0.5)" }}
            >
              {activeCoinSquares.length} remaining · Land to collect
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
