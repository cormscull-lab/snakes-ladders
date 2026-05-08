import { useCallback, useEffect, useRef, useState } from "react";
import {
  BASE_COINS,
  LADDERS,
  SNAKES,
  applyTheme,
  generateCoinSquares,
  getAiMove,
  getDifficultyMultiplier,
  squareToGridPos,
} from "../game/board";
import {
  isMuted,
  playBoardMove,
  playCoinCollect,
  playDiceRoll,
  playLadderClimb,
  playSnakeFall,
  toggleMute,
} from "../game/sounds";
import type { Difficulty, ThemeId, WinResult } from "../game/types";

interface GameScreenProps {
  playerName: string;
  difficulty: Difficulty;
  activeTheme: ThemeId;
  coins: number;
  onWin: (result: WinResult) => void;
  onQuit: () => void;
}

// ─── constants ───────────────────────────────────────────────────────────────

const DICE_FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const CELL_SIZE = 48;
const BOARD_COLS = 10;
const BOARD_ROWS = 10;
const SVG_W = BOARD_COLS * CELL_SIZE;
const SVG_H = BOARD_ROWS * CELL_SIZE;
/** Number of coins to place at game start */
const INITIAL_COIN_COUNT = 5;
/** How many coins spawn after one is collected */
const RESPAWN_COIN_COUNT = 2;

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: "#7fff7f",
  medium: "#ffcc44",
  hard: "#ff6644",
  expert: "#ff6b9d",
};

// ─── helpers ────────────────────────────────────────────────────────────────

function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function applyBoard(pos: number): {
  pos: number;
  event: "snake" | "ladder" | null;
} {
  if (SNAKES[pos]) return { pos: SNAKES[pos], event: "snake" };
  if (LADDERS[pos]) return { pos: LADDERS[pos], event: "ladder" };
  return { pos, event: null };
}

function sqToXY(sq: number): { cx: number; cy: number } {
  const { row, col } = squareToGridPos(sq);
  const svgRow = BOARD_ROWS - 1 - row;
  return {
    cx: col * CELL_SIZE + CELL_SIZE / 2,
    cy: svgRow * CELL_SIZE + CELL_SIZE / 2,
  };
}

function snakePath(head: number, tail: number): string {
  const h = sqToXY(head);
  const t = sqToXY(tail);
  const mx = (h.cx + t.cx) / 2 + (h.cy - t.cy) * 0.4;
  const my = (h.cy + t.cy) / 2 + (h.cx - t.cx) * 0.4;
  return `M${h.cx},${h.cy} Q${mx},${my} ${t.cx},${t.cy}`;
}

function ladderLines(
  base: number,
  top: number,
): {
  left: string;
  right: string;
  rungs: Array<{ x1: number; y1: number; x2: number; y2: number }>;
} {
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
    const mx = b.cx + dx * frac;
    const my = b.cy + dy * frac;
    rungs.push({
      x1: mx - ox * 1.6,
      y1: my - oy * 1.6,
      x2: mx + ox * 1.6,
      y2: my + oy * 1.6,
    });
  }
  return {
    left: `M${b.cx - ox},${b.cy - oy} L${t.cx - ox},${t.cy - oy}`,
    right: `M${b.cx + ox},${b.cy + oy} L${t.cx + ox},${t.cy + oy}`,
    rungs,
  };
}

// ─── state machine types ────────────────────────────────────────────────────

type Phase =
  | "idle"
  | "rolling"
  | "playerMoving"
  | "checkTrigger"
  | "aiTurn"
  | "aiRolling"
  | "aiMoving"
  | "checkAiTrigger"
  | "done";

// ─── GameScreen ──────────────────────────────────────────────────────────────

export default function GameScreen({
  playerName,
  difficulty,
  activeTheme,
  coins,
  onWin,
  onQuit,
}: GameScreenProps) {
  const [playerPos, setPlayerPos] = useState(0);
  const [aiPos, setAiPos] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [diceValue, setDiceValue] = useState(0);
  const [aiDiceValue, setAiDiceValue] = useState(0);
  const [diceAnimating, setDiceAnimating] = useState(false);
  const [message, setMessage] = useState(
    `Your turn, ${playerName}! Roll the dice.`,
  );
  const [animPos, setAnimPos] = useState<number | null>(null);
  const [aiAnimPos, setAiAnimPos] = useState<number | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [showQuitDialog, setShowQuitDialog] = useState(false);
  const [muted, setMuted] = useState(() => isMuted());
  const [triggerAnim, setTriggerAnim] = useState<"snake" | "ladder" | null>(
    null,
  );
  const [aiTriggerAnim, setAiTriggerAnim] = useState<"snake" | "ladder" | null>(
    null,
  );

  // ── Board coins ───────────────────────────────────────────────────────────
  const [coinSquares, setCoinSquares] = useState<number[]>(() =>
    generateCoinSquares(INITIAL_COIN_COUNT, [], []),
  );
  // Coins collected this game session (adds to existing `coins` prop display)
  const [sessionCoins, setSessionCoins] = useState(0);
  // Track newly collected coin for a brief flash animation
  const [collectedCoin, setCollectedCoin] = useState<number | null>(null);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const addTimer = useCallback((fn: () => void, ms = 0) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  }, []);

  useEffect(() => {
    applyTheme(activeTheme);
    return () => timers.current.forEach(clearTimeout);
  }, [activeTheme]);

  /** Collect a coin if the given square has one; returns updated coin count. */
  const tryCollectCoin = useCallback(
    (sq: number, playerSquare: number, aiSquare: number): boolean => {
      const idx = coinSquares.indexOf(sq);
      if (idx === -1) return false;
      // Remove collected coin
      const next = coinSquares.filter((_, i) => i !== idx);
      setCollectedCoin(sq);
      setSessionCoins((c) => c + 1);
      playCoinCollect();
      // Spawn new coins after a small delay so the board has settled
      setTimeout(() => {
        setCollectedCoin(null);
        const newCoins = generateCoinSquares(
          RESPAWN_COIN_COUNT,
          [playerSquare, aiSquare],
          next,
        );
        setCoinSquares([...next, ...newCoins]);
      }, 600);
      setCoinSquares(next);
      return true;
    },
    [coinSquares],
  );

  // Keep a stable ref to tryCollectCoin so effects can call it without
  // being listed as exhaustive deps (avoids stale closure + avoids lint noise).
  const tryCollectCoinRef = useRef(tryCollectCoin);
  useEffect(() => {
    tryCollectCoinRef.current = tryCollectCoin;
  });

  // ── step-by-step pawn animation ────────────────────────────────────────────
  const animatePawn = useCallback(
    (
      start: number,
      end: number,
      setAnim: (v: number | null) => void,
      onDone: () => void,
    ) => {
      const steps: number[] = [];
      const direction = end > start ? 1 : -1;
      for (let s = start + direction; s !== end + direction; s += direction) {
        steps.push(s);
      }
      if (steps.length === 0) {
        onDone();
        return;
      }
      steps.forEach((sq, i) => {
        addTimer(() => {
          setAnim(sq);
          playBoardMove();
          if (i === steps.length - 1) addTimer(onDone, 80);
        }, i * 80);
      });
    },
    [addTimer],
  );

  // ── player roll ────────────────────────────────────────────────────────────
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
      setPhase("playerMoving");

      const raw = Math.min(playerPos + roll, 100);
      animatePawn(playerPos, raw, setAnimPos, () => {
        setPlayerPos(raw);
        setAnimPos(null);
        setMoveCount((c) => c + 1);
        setPhase("checkTrigger");
      });
    }, 700);
  }, [phase, playerPos, animatePawn, addTimer]);

  // ── check trigger after player moves ──────────────────────────────────────
  useEffect(() => {
    if (phase !== "checkTrigger") return;
    const { pos: final, event } = applyBoard(playerPos);

    // Collect coin at landing square
    tryCollectCoinRef.current(playerPos, playerPos, aiPos);

    if (event) {
      const msg =
        event === "snake"
          ? `🐍 Snake! Sliding down to ${final}…`
          : `🪜 Ladder! Climbing to ${final}…`;
      setMessage(msg);
      setTriggerAnim(event);
      if (event === "snake") playSnakeFall();
      else playLadderClimb();

      addTimer(() => {
        setTriggerAnim(null);
        // Also check coin at trigger destination
        tryCollectCoinRef.current(final, final, aiPos);
        setPlayerPos(final);
        if (final >= 100) {
          triggerWin("player");
        } else {
          setPhase("aiTurn");
          setMessage("AI is thinking…");
        }
      }, 700);
    } else if (playerPos >= 100) {
      triggerWin("player");
    } else {
      setPhase("aiTurn");
      setMessage("AI is thinking…");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, playerPos, aiPos, addTimer]);

  // ── AI turn ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "aiTurn") return;
    addTimer(() => {
      setPhase("aiRolling");
      const roll = rollDice();
      const rawDestination = getAiMove(difficulty, roll, aiPos);
      setAiDiceValue(roll);
      setMessage(`AI rolled a ${roll}!`);

      addTimer(() => {
        setPhase("aiMoving");
        const raw = Math.min(rawDestination, 100);
        animatePawn(aiPos, raw, setAiAnimPos, () => {
          setAiPos(raw);
          setAiAnimPos(null);
          setMoveCount((c) => c + 1);
          setPhase("checkAiTrigger");
        });
      }, 600);
    }, 1000);
  }, [phase, addTimer, animatePawn, aiPos, difficulty]);

  // ── check trigger after AI moves ──────────────────────────────────────────
  useEffect(() => {
    if (phase !== "checkAiTrigger") return;
    const { pos: final, event } = applyBoard(aiPos);

    // Collect coin at AI landing square
    tryCollectCoinRef.current(aiPos, playerPos, aiPos);

    if (event) {
      const msg =
        event === "snake"
          ? `🐍 AI hit a snake! Down to ${final}…`
          : `🪜 AI climbed a ladder to ${final}…`;
      setMessage(msg);
      setAiTriggerAnim(event);
      if (event === "snake") playSnakeFall();
      else playLadderClimb();

      addTimer(() => {
        setAiTriggerAnim(null);
        tryCollectCoinRef.current(final, playerPos, final);
        setAiPos(final);
        if (final >= 100) {
          triggerWin("ai");
        } else {
          setPhase("idle");
          setMessage(`Your turn, ${playerName}! Roll the dice.`);
        }
      }, 700);
    } else if (aiPos >= 100) {
      triggerWin("ai");
    } else {
      setPhase("idle");
      setMessage(`Your turn, ${playerName}! Roll the dice.`);
    }
  }, [phase, aiPos, playerPos, addTimer, playerName]);

  function triggerWin(winner: "player" | "ai") {
    setPhase("done");
    const coinsEarned =
      winner === "player"
        ? BASE_COINS * getDifficultyMultiplier(difficulty) + sessionCoins
        : 0;
    setMessage(winner === "player" ? "🏆 YOU WIN!" : "💀 AI WINS!");
    addTimer(() => {
      onWin({ winner, difficulty, moveCount, coinsEarned, playerName });
    }, 900);
  }

  // ── derived visual positions ────────────────────────────────────────────────
  const visPlayerPos = animPos ?? playerPos;
  const visAiPos = aiAnimPos ?? aiPos;

  const playerXY = visPlayerPos > 0 ? sqToXY(visPlayerPos) : null;
  const aiXY = visAiPos > 0 ? sqToXY(visAiPos) : null;

  const isPlayerTurn = phase === "idle";
  const isAiThinking =
    phase === "aiTurn" ||
    phase === "aiRolling" ||
    phase === "aiMoving" ||
    phase === "checkAiTrigger";
  const isDone = phase === "done";

  const totalCoinsDisplay = coins + sessionCoins;

  // ── cell color ─────────────────────────────────────────────────────────────
  const cellFill = (sq: number) => {
    if (SNAKES[sq]) return "rgba(212,85,77,0.28)";
    if (LADDERS[sq]) return "rgba(77,210,140,0.22)";
    const { row, col } = squareToGridPos(sq);
    return (row + col) % 2 === 0
      ? "rgba(108,99,255,0.18)"
      : "rgba(99,224,255,0.10)";
  };

  const cellStroke = (sq: number) => {
    if (SNAKES[sq]) return "rgba(220,80,60,0.55)";
    if (LADDERS[sq]) return "rgba(80,210,130,0.55)";
    return "rgba(99,224,255,0.12)";
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="game.page"
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card shrink-0">
        {/* Left: quit */}
        <button
          type="button"
          onClick={() => setShowQuitDialog(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-red-400/60 text-foreground/70 hover:text-red-400 font-body text-xs transition-smooth"
          data-ocid="game.quit_button"
        >
          <span>✕</span> Quit
        </button>

        {/* Center: title + difficulty badge */}
        <div className="flex items-center gap-3">
          <h1
            className="font-display text-base font-bold tracking-widest"
            style={{
              color: "#63e0ff",
              textShadow: "0 0 12px rgba(99,224,255,0.6)",
            }}
          >
            SNAKES &amp; LADDERS
          </h1>
          <span
            className="font-display text-xs px-2 py-0.5 rounded-full uppercase font-bold tracking-wider"
            style={{
              color: DIFFICULTY_COLORS[difficulty],
              border: `1px solid ${DIFFICULTY_COLORS[difficulty]}55`,
              background: `${DIFFICULTY_COLORS[difficulty]}18`,
              boxShadow: `0 0 8px ${DIFFICULTY_COLORS[difficulty]}40`,
            }}
            data-ocid="game.difficulty_badge"
          >
            {difficulty}
          </span>
        </div>

        {/* Right: sound toggle + coins */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            onClick={() => {
              toggleMute();
              setMuted(isMuted());
            }}
            className="flex items-center justify-center w-8 h-8 rounded-lg border transition-smooth hover:border-cyan-400/60"
            style={{
              borderColor: "rgba(99,224,255,0.25)",
              background: "rgba(99,224,255,0.06)",
            }}
            data-ocid="game.sound_toggle"
          >
            {muted ? (
              <svg
                role="img"
                aria-label="Sound muted"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="rgba(99,224,255,0.45)"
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
                stroke="rgba(99,224,255,0.85)"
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-body text-sm"
            style={{
              borderColor: "rgba(99,224,255,0.3)",
              color: "#ffcc44",
              background: "rgba(255,204,68,0.08)",
            }}
            data-ocid="game.coins_display"
          >
            <span>🪙</span>
            <span className="font-display text-xs font-bold">
              {totalCoinsDisplay.toLocaleString()}
            </span>
            {sessionCoins > 0 && (
              <span
                className="font-display text-xs font-bold"
                style={{ color: "#7fff7f", fontSize: "10px" }}
              >
                (+{sessionCoins})
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3 overflow-auto">
        {/* ── Board + dice button column ────────────────────────────────── */}
        <div className="flex-1 flex flex-col items-center justify-center gap-3 min-w-0">
          {/* Board SVG */}
          <div
            className="rounded-2xl p-2 border"
            style={{
              borderColor: "rgba(99,224,255,0.2)",
              background: "rgba(10,10,30,0.8)",
              boxShadow:
                "0 0 40px rgba(108,99,255,0.25), inset 0 0 30px rgba(10,10,30,0.5)",
            }}
          >
            <svg
              width={SVG_W}
              height={SVG_H}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              xmlns="http://www.w3.org/2000/svg"
              style={{ display: "block" }}
              role="img"
              aria-label="Snakes and Ladders board"
              data-ocid="game.board_svg"
            >
              {/* ── Cells ──────────────────────────────────────── */}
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
                      fill={cellFill(sq)}
                      stroke={cellStroke(sq)}
                      strokeWidth={0.8}
                    />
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

              {/* ── Snakes ─────────────────────────────────────── */}
              {Object.entries(SNAKES).map(([headStr, tail]) => {
                const head = Number(headStr);
                return (
                  <g key={`snake-${head}`}>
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

              {/* ── Ladders ────────────────────────────────────── */}
              {Object.entries(LADDERS).map(([baseStr, top]) => {
                const base = Number(baseStr);
                const { left, right, rungs } = ladderLines(base, top);
                return (
                  <g key={`ladder-${base}`}>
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
                        key={`rung-${r.x1.toFixed(1)}-${r.y1.toFixed(1)}`}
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

              {/* ── Board coins ────────────────────────────────── */}
              {coinSquares.map((sq) => {
                const { cx, cy } = sqToXY(sq);
                const isCollected = collectedCoin === sq;
                return (
                  <g
                    key={`coin-${sq}`}
                    style={{
                      opacity: isCollected ? 0 : 1,
                      transition: "opacity 0.3s ease",
                    }}
                  >
                    {/* Glow halo */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={8}
                      fill="rgba(255,204,68,0.20)"
                      style={{ filter: "blur(3px)" }}
                    />
                    {/* Coin body */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={6}
                      fill="#ffcc44"
                      stroke="rgba(255,230,120,0.9)"
                      strokeWidth={1}
                      style={{ filter: "drop-shadow(0 0 4px #ffcc44)" }}
                    />
                    {/* Coin symbol */}
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      fontSize={7}
                      fontWeight="bold"
                      fill="#7a4800"
                      fontFamily="var(--font-mono)"
                    >
                      $
                    </text>
                  </g>
                );
              })}

              {/* ── Player pawn ────────────────────────────────── */}
              {playerXY && (
                <g className={triggerAnim ? "bounce-in" : ""}>
                  <circle
                    cx={
                      playerXY.cx - (aiXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    cy={playerXY.cy}
                    r={12}
                    fill="rgba(99,224,255,0.20)"
                    style={{ filter: "blur(4px)" }}
                  />
                  <circle
                    cx={
                      playerXY.cx - (aiXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    cy={playerXY.cy}
                    r={9}
                    fill="#63e0ff"
                    stroke="#fff"
                    strokeWidth={1.5}
                    style={{ filter: "drop-shadow(0 0 6px #63e0ff)" }}
                  />
                  <text
                    x={
                      playerXY.cx - (aiXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    y={playerXY.cy + 4}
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

              {/* ── AI pawn ────────────────────────────────────── */}
              {aiXY && (
                <g className={aiTriggerAnim ? "bounce-in" : ""}>
                  <circle
                    cx={
                      aiXY.cx + (playerXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    cy={aiXY.cy}
                    r={12}
                    fill="rgba(255,107,157,0.20)"
                    style={{ filter: "blur(4px)" }}
                  />
                  <circle
                    cx={
                      aiXY.cx + (playerXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    cy={aiXY.cy}
                    r={9}
                    fill="#ff6b9d"
                    stroke="#fff"
                    strokeWidth={1.5}
                    style={{ filter: "drop-shadow(0 0 6px #ff6b9d)" }}
                  />
                  <text
                    x={
                      aiXY.cx + (playerXY && visAiPos === visPlayerPos ? 7 : 0)
                    }
                    y={aiXY.cy + 4}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight="bold"
                    fill="#0a0a1a"
                    fontFamily="var(--font-mono)"
                  >
                    A
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* ── Dice + Roll button BELOW the board ───────────────────────── */}
          <div
            className="rounded-2xl border px-6 py-3 flex items-center gap-5"
            style={{
              borderColor: "rgba(108,99,255,0.35)",
              background: "rgba(108,99,255,0.09)",
              boxShadow: "0 0 24px rgba(108,99,255,0.18)",
            }}
            data-ocid="game.dice_panel"
          >
            {/* Player dice face */}
            <div className="flex flex-col items-center gap-0.5">
              <div
                className={`text-4xl select-none ${
                  diceAnimating ? "spin-dice" : ""
                }`}
              >
                {diceValue > 0 ? DICE_FACES[diceValue - 1] : "🎲"}
              </div>
              <span className="font-body text-xs opacity-40">You</span>
            </div>

            {/* Roll button / status */}
            <div className="flex flex-col items-center gap-1 min-w-[130px]">
              {isPlayerTurn && !isDone ? (
                <button
                  type="button"
                  onClick={handleRoll}
                  className="w-full py-2.5 px-6 rounded-xl font-display font-bold text-xs tracking-widest pulse-glow transition-smooth hover:opacity-90 active:scale-95"
                  style={{
                    background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                    color: "#0a0a1a",
                  }}
                  data-ocid="game.roll_button"
                >
                  🎲 ROLL DICE
                </button>
              ) : isDone ? (
                <div
                  className="font-display text-sm font-bold text-center"
                  style={{
                    color: message.includes("WIN") ? "#7fff7f" : "#ff6b9d",
                    textShadow: "0 0 12px currentColor",
                  }}
                  data-ocid="game.result_banner"
                >
                  {message.includes("WIN") ? "🏆 VICTORY" : "💀 DEFEATED"}
                </div>
              ) : (
                <div
                  className="font-body text-xs opacity-50 animate-pulse text-center"
                  data-ocid="game.ai_thinking_badge"
                >
                  🤖 AI thinking…
                </div>
              )}
              {/* Status message */}
              <p
                className="font-display text-xs font-bold leading-snug text-center max-w-[160px]"
                style={{
                  color: isAiThinking
                    ? "#ffcc44"
                    : isDone
                      ? message.includes("WIN")
                        ? "#7fff7f"
                        : "#ff6b9d"
                      : "#63e0ff",
                  textShadow: "0 0 6px currentColor",
                }}
                data-ocid="game.message_panel"
              >
                {message}
              </p>
            </div>

            {/* AI dice face */}
            <div className="flex flex-col items-center gap-0.5">
              <div className="text-4xl select-none">
                {aiDiceValue > 0 ? DICE_FACES[aiDiceValue - 1] : "🎲"}
              </div>
              <span className="font-body text-xs opacity-40">AI</span>
            </div>
          </div>
        </div>

        {/* ── Side panel (info only, no dice button) ────────────────────── */}
        <div className="w-full lg:w-56 xl:w-60 flex flex-col gap-3 shrink-0">
          {/* Player info */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(99,224,255,0.18)",
              background: "rgba(99,224,255,0.05)",
            }}
            data-ocid="game.player_panel"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{
                    background: "#63e0ff",
                    boxShadow: "0 0 8px #63e0ff",
                  }}
                />
                <span
                  className="font-display text-xs font-bold truncate"
                  style={{ color: "#63e0ff" }}
                >
                  {playerName}
                </span>
              </div>
              <span className="font-body text-xs opacity-60 shrink-0 ml-2">
                sq {playerPos}
              </span>
            </div>
            <div className="w-full rounded-full h-1.5 bg-muted">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${playerPos}%`,
                  background: "linear-gradient(90deg, #6c63ff, #63e0ff)",
                }}
              />
            </div>
          </div>

          {/* AI info */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,107,157,0.18)",
              background: "rgba(255,107,157,0.05)",
            }}
            data-ocid="game.ai_panel"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{
                    background: "#ff6b9d",
                    boxShadow: "0 0 8px #ff6b9d",
                  }}
                />
                <span
                  className="font-display text-xs font-bold"
                  style={{ color: "#ff6b9d" }}
                >
                  AI
                </span>
                <span
                  className="font-body text-xs px-1.5 rounded-full uppercase"
                  style={{
                    color: DIFFICULTY_COLORS[difficulty],
                    background: `${DIFFICULTY_COLORS[difficulty]}18`,
                  }}
                >
                  {difficulty}
                </span>
              </div>
              <span className="font-body text-xs opacity-60">sq {aiPos}</span>
            </div>
            <div className="w-full rounded-full h-1.5 bg-muted">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${aiPos}%`,
                  background: "linear-gradient(90deg, #ff6b9d, #ff6644)",
                }}
              />
            </div>
          </div>

          {/* Board coins info */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,204,68,0.25)",
              background: "rgba(255,204,68,0.05)",
            }}
            data-ocid="game.coins_panel"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className="font-display text-xs font-bold"
                style={{ color: "#ffcc44" }}
              >
                🪙 Board Coins
              </span>
              <span
                className="font-display text-xs font-bold"
                style={{ color: "#ffcc44" }}
              >
                {coinSquares.length} active
              </span>
            </div>
            <p className="font-body text-xs opacity-50">
              Land on a ✨ coin to collect it instantly!
            </p>
            {sessionCoins > 0 && (
              <div
                className="mt-2 font-display text-xs font-bold"
                style={{ color: "#7fff7f" }}
              >
                Collected this game: +{sessionCoins}
              </div>
            )}
          </div>

          {/* Moves counter */}
          <div
            className="rounded-xl border p-3 flex items-center justify-between"
            style={{
              borderColor: "rgba(99,224,255,0.12)",
              background: "rgba(99,224,255,0.04)",
            }}
          >
            <span className="font-body text-xs opacity-60">Total moves</span>
            <span
              className="font-display text-sm font-bold"
              style={{ color: "#63e0ff" }}
            >
              {moveCount}
            </span>
          </div>

          {/* Legend */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(99,224,255,0.10)",
              background: "rgba(99,224,255,0.03)",
            }}
            data-ocid="game.legend_panel"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <div
                className="w-3 h-1 rounded"
                style={{ background: "rgba(240,80,60,0.90)" }}
              />
              <span className="font-body text-xs opacity-60">
                Snake — slide down
              </span>
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <div
                className="w-3 h-1 rounded"
                style={{ background: "rgba(255,200,80,0.85)" }}
              />
              <span className="font-body text-xs opacity-60">
                Ladder — climb up
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{
                  background: "#ffcc44",
                  boxShadow: "0 0 4px #ffcc44",
                }}
              />
              <span className="font-body text-xs opacity-60">
                Coin — collect!
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Quit confirm dialog ───────────────────────────────────────────── */}
      {showQuitDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{
            background: "rgba(10,10,26,0.85)",
            backdropFilter: "blur(4px)",
          }}
          data-ocid="game.quit_dialog"
        >
          <div
            className="rounded-2xl border p-6 w-72 text-center slide-in"
            style={{
              borderColor: "rgba(99,224,255,0.3)",
              background: "rgba(26,26,62,0.95)",
              boxShadow: "0 0 40px rgba(99,224,255,0.15)",
            }}
          >
            <h2
              className="font-display text-base font-bold mb-2"
              style={{ color: "#63e0ff" }}
            >
              Quit Game?
            </h2>
            <p className="font-body text-xs opacity-60 mb-5">
              Your progress will be lost. Are you sure?
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowQuitDialog(false)}
                className="flex-1 py-2 rounded-xl border font-body text-xs transition-smooth hover:border-cyan-400/60"
                style={{ borderColor: "rgba(99,224,255,0.25)" }}
                data-ocid="game.quit_cancel_button"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onQuit}
                className="flex-1 py-2 rounded-xl font-display text-xs font-bold transition-smooth"
                style={{
                  background: "linear-gradient(135deg, #ff6b9d, #ff6644)",
                  color: "#fff",
                }}
                data-ocid="game.quit_confirm_button"
              >
                Quit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
