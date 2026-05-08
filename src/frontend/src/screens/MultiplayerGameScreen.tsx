import type { GameStateView, RoomStatus, Turn } from "@/backend";
import { useCallback, useEffect, useRef, useState } from "react";
import { LADDERS, SNAKES, squareToGridPos } from "../game/board";
import {
  isMuted,
  playBoardMove,
  playCoinCollect,
  playDiceRoll,
  playLadderClimb,
  playSnakeFall,
  toggleMute,
} from "../game/sounds";
import { getGameState, submitMove } from "../lib/backendSingleton";

interface MultiplayerGameScreenProps {
  roomId: string;
  playerId: string;
  playerName: string;
  onBack: () => void;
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

function sqToXY(sq: number): { cx: number; cy: number } {
  const { row, col } = squareToGridPos(sq);
  const svgRow = BOARD_ROWS - 1 - row;
  return {
    cx: col * CELL_SIZE + CELL_SIZE / 2,
    cy: svgRow * CELL_SIZE + CELL_SIZE / 2,
  };
}

function cellFill(sq: number): string {
  if (SNAKES[sq]) return "rgba(212,85,77,0.28)";
  if (LADDERS[sq]) return "rgba(77,210,140,0.22)";
  const { row, col } = squareToGridPos(sq);
  return (row + col) % 2 === 0
    ? "rgba(108,99,255,0.18)"
    : "rgba(99,224,255,0.10)";
}

function cellStroke(sq: number): string {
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

export default function MultiplayerGameScreen({
  roomId,
  playerId,
  playerName,
  onBack,
}: MultiplayerGameScreenProps) {
  const [gameState, setGameState] = useState<GameStateView | null>(null);
  const [diceValue, setDiceValue] = useState(0);
  const [diceAnimating, setDiceAnimating] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [message, setMessage] = useState("Loading game...");
  const [muted, setMuted] = useState(() => isMuted());
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const mySlot = useCallback(
    (state: GameStateView | null): "player1" | "player2" | null => {
      if (!state) return null;
      if (state.player1?.playerId === playerId) return "player1";
      if (state.player2?.playerId === playerId) return "player2";
      return null;
    },
    [playerId],
  );

  const isMyTurn = useCallback(
    (state: GameStateView | null): boolean => {
      if (!state || state.status !== "active") return false;
      const slot = mySlot(state);
      return slot !== null && state.currentTurn === slot;
    },
    [mySlot],
  );

  const prevPositionsRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  const fetchState = useCallback(async () => {
    const state = await getGameState(roomId);
    if (state) {
      const slot = mySlot(state);
      const p1 = Number(state.player1?.position ?? 0);
      const p2 = Number(state.player2?.position ?? 0);
      const prev = prevPositionsRef.current;
      // Play board move if any player position changed
      if (p1 !== prev.p1 || p2 !== prev.p2) {
        playBoardMove();
      }
      // Detect snake/ladder events by checking backend position jumps
      const myPos = slot === "player1" ? p1 : p2;
      const myPrevPos = slot === "player1" ? prev.p1 : prev.p2;
      if (myPos !== myPrevPos && myPos > 0 && myPrevPos > 0) {
        const { SNAKES: S, LADDERS: L } = await import("../game/board");
        const snakeDest = S[myPrevPos];
        const ladderDest = L[myPrevPos];
        if (snakeDest && snakeDest === myPos) playSnakeFall();
        else if (ladderDest && ladderDest === myPos) playLadderClimb();
      }
      prevPositionsRef.current = { p1, p2 };
      setGameState(state);
      const status = state.status as RoomStatus;
      if (status === "finished") {
        setMessage(
          state.winner === slot
            ? "🏆 YOU WIN!"
            : state.winner
              ? "💀 Opponent wins!"
              : "Game over!",
        );
        if (pollingRef.current) clearInterval(pollingRef.current);
      } else if (status === "active") {
        const currentTurn = state.currentTurn as Turn;
        const myTurn = slot !== null && currentTurn === slot;
        setMessage(myTurn ? "Your turn! Roll the dice." : "Opponent's turn...");
      } else {
        setMessage("Waiting for opponent to join...");
      }
    }
  }, [roomId, mySlot]);

  useEffect(() => {
    fetchState();
    pollingRef.current = setInterval(fetchState, 1500);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [fetchState]);

  const handleRoll = useCallback(async () => {
    if (rolling || !gameState || !isMyTurn(gameState)) return;
    setRolling(true);
    const roll = rollDice();
    setDiceValue(roll);
    setDiceAnimating(true);
    playDiceRoll();
    setTimeout(() => setDiceAnimating(false), 600);
    const updated = await submitMove(roomId, playerId, roll);
    if (updated) setGameState(updated);
    setRolling(false);
  }, [rolling, gameState, isMyTurn, roomId, playerId]);

  const slot = mySlot(gameState);
  const me = slot === "player1" ? gameState?.player1 : gameState?.player2;
  const opponent = slot === "player1" ? gameState?.player2 : gameState?.player1;
  const finished = (gameState?.status as RoomStatus) === "finished";
  const myTurn = isMyTurn(gameState);
  const waiting = (gameState?.status as RoomStatus) === "waiting";
  const coinSquares = (gameState?.coinSquares ?? []).map(Number);

  const p1Pos = Number(gameState?.player1?.position ?? 0);
  const p2Pos = Number(gameState?.player2?.position ?? 0);
  const mePos = slot === "player1" ? p1Pos : p2Pos;
  const oppPos = slot === "player1" ? p2Pos : p1Pos;

  const meXY = mePos > 0 ? sqToXY(mePos) : null;
  const oppXY = oppPos > 0 ? sqToXY(oppPos) : null;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="mp_game.page"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-cyan-400/60 text-foreground/70 font-body text-xs transition-smooth"
          data-ocid="mp_game.back_button"
        >
          ← Menu
        </button>
        <h1
          className="font-display text-base font-bold tracking-widest"
          style={{
            color: "#63e0ff",
            textShadow: "0 0 12px rgba(99,224,255,0.6)",
          }}
        >
          🌐 MULTIPLAYER
        </h1>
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
            data-ocid="mp_game.sound_toggle"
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-body text-xs"
            style={{
              color: "rgba(99,224,255,0.7)",
              background: "rgba(99,224,255,0.08)",
              border: "1px solid rgba(99,224,255,0.2)",
            }}
          >
            Room: {roomId}
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4 overflow-auto">
        {/* Board */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div
            className="rounded-2xl p-2 border"
            style={{
              borderColor: "rgba(99,224,255,0.2)",
              background: "rgba(10,10,30,0.8)",
              boxShadow: "0 0 40px rgba(108,99,255,0.25)",
            }}
          >
            <svg
              width={SVG_W}
              height={SVG_H}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              xmlns="http://www.w3.org/2000/svg"
              style={{ display: "block" }}
              role="img"
              aria-label="Multiplayer Snakes and Ladders board"
              data-ocid="mp_game.board_svg"
            >
              {/* Cells */}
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
                      fill={
                        coinSquares.includes(sq)
                          ? "rgba(255,204,68,0.28)"
                          : cellFill(sq)
                      }
                      stroke={
                        coinSquares.includes(sq)
                          ? "rgba(255,204,68,0.6)"
                          : cellStroke(sq)
                      }
                      strokeWidth={0.8}
                    />
                    {coinSquares.includes(sq) && (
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

              {/* Snakes */}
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

              {/* Ladders */}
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

              {/* My pawn (cyan) */}
              {meXY && (
                <g>
                  <circle
                    cx={meXY.cx - (oppXY && oppPos === mePos ? 7 : 0)}
                    cy={meXY.cy}
                    r={12}
                    fill="rgba(99,224,255,0.20)"
                    style={{ filter: "blur(4px)" }}
                  />
                  <circle
                    cx={meXY.cx - (oppXY && oppPos === mePos ? 7 : 0)}
                    cy={meXY.cy}
                    r={9}
                    fill="#63e0ff"
                    stroke="#fff"
                    strokeWidth={1.5}
                    style={{ filter: "drop-shadow(0 0 6px #63e0ff)" }}
                  />
                  <text
                    x={meXY.cx - (oppXY && oppPos === mePos ? 7 : 0)}
                    y={meXY.cy + 4}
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

              {/* Opponent pawn (pink) */}
              {oppXY && (
                <g>
                  <circle
                    cx={oppXY.cx + (meXY && oppPos === mePos ? 7 : 0)}
                    cy={oppXY.cy}
                    r={12}
                    fill="rgba(255,107,157,0.20)"
                    style={{ filter: "blur(4px)" }}
                  />
                  <circle
                    cx={oppXY.cx + (meXY && oppPos === mePos ? 7 : 0)}
                    cy={oppXY.cy}
                    r={9}
                    fill="#ff6b9d"
                    stroke="#fff"
                    strokeWidth={1.5}
                    style={{ filter: "drop-shadow(0 0 6px #ff6b9d)" }}
                  />
                  <text
                    x={oppXY.cx + (meXY && oppPos === mePos ? 7 : 0)}
                    y={oppXY.cy + 4}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight="bold"
                    fill="#0a0a1a"
                    fontFamily="var(--font-mono)"
                  >
                    O
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Side panel */}
        <div className="w-full lg:w-60 xl:w-64 flex flex-col gap-3 shrink-0">
          {/* Status message */}
          <div
            className="rounded-xl border p-3 text-center"
            style={{
              borderColor: "rgba(99,224,255,0.25)",
              background: "rgba(99,224,255,0.06)",
            }}
            data-ocid="mp_game.message_panel"
          >
            <p
              className="font-display text-xs font-bold leading-snug"
              style={{
                color: finished
                  ? message.includes("WIN")
                    ? "#7fff7f"
                    : "#ff6b9d"
                  : myTurn
                    ? "#63e0ff"
                    : "#ffcc44",
                textShadow: "0 0 8px currentColor",
              }}
            >
              {message}
            </p>
            {!myTurn && !finished && !waiting && (
              <div
                className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-body text-xs animate-pulse"
                style={{
                  background: "rgba(255,204,68,0.15)",
                  color: "#ffcc44",
                }}
                data-ocid="mp_game.opponent_thinking"
              >
                ⏳ Opponent's turn
              </div>
            )}
          </div>

          {/* My info */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(99,224,255,0.18)",
              background: "rgba(99,224,255,0.05)",
            }}
            data-ocid="mp_game.my_panel"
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
                  {me?.playerName ?? playerName}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span className="font-body text-xs opacity-60">sq {mePos}</span>
                <span
                  className="font-body text-xs"
                  style={{ color: "#ffcc44" }}
                >
                  🪙{Number(me?.coins ?? 0)}
                </span>
              </div>
            </div>
            <div className="w-full rounded-full h-1.5 bg-muted">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${mePos}%`,
                  background: "linear-gradient(90deg, #6c63ff, #63e0ff)",
                }}
              />
            </div>
          </div>

          {/* Opponent info */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,107,157,0.18)",
              background: "rgba(255,107,157,0.05)",
            }}
            data-ocid="mp_game.opponent_panel"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{
                    background: "#ff6b9d",
                    boxShadow: "0 0 8px #ff6b9d",
                  }}
                />
                <span
                  className="font-display text-xs font-bold truncate"
                  style={{ color: "#ff6b9d" }}
                >
                  {opponent?.playerName ?? "Waiting..."}
                </span>
              </div>
              {opponent && (
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="font-body text-xs opacity-60">
                    sq {oppPos}
                  </span>
                  <span
                    className="font-body text-xs"
                    style={{ color: "#ffcc44" }}
                  >
                    🪙{Number(opponent.coins)}
                  </span>
                </div>
              )}
            </div>
            <div className="w-full rounded-full h-1.5 bg-muted">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${oppPos}%`,
                  background: "linear-gradient(90deg, #ff6b9d, #ff6644)",
                }}
              />
            </div>
          </div>

          {/* Dice panel */}
          <div
            className="rounded-xl border p-4 text-center"
            style={{
              borderColor: "rgba(108,99,255,0.25)",
              background: "rgba(108,99,255,0.07)",
            }}
            data-ocid="mp_game.dice_panel"
          >
            <div
              className={`text-5xl mb-3 inline-block select-none ${diceAnimating ? "spin-dice" : ""}`}
            >
              {diceValue > 0 ? DICE_FACES[diceValue - 1] : "🎲"}
            </div>
            {myTurn && !finished && !rolling ? (
              <button
                type="button"
                onClick={handleRoll}
                className="w-full py-2.5 rounded-xl font-display font-bold text-xs tracking-widest pulse-glow transition-smooth hover:opacity-90 active:scale-95"
                style={{
                  background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                  color: "#0a0a1a",
                }}
                data-ocid="mp_game.roll_button"
              >
                🎲 ROLL DICE
              </button>
            ) : finished ? (
              <button
                type="button"
                onClick={onBack}
                className="w-full py-2.5 rounded-xl font-display font-bold text-xs tracking-widest transition-smooth hover:scale-105"
                style={{
                  background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                  color: "#0a0a1a",
                }}
                data-ocid="mp_game.return_button"
              >
                Return to Menu
              </button>
            ) : (
              <div
                className="font-body text-xs opacity-50 animate-pulse"
                data-ocid="mp_game.waiting_state"
              >
                {waiting
                  ? "Waiting for opponent to join..."
                  : "Opponent's turn..."}
              </div>
            )}
          </div>

          {/* Coin legend */}
          <div
            className="rounded-xl border p-3"
            style={{
              borderColor: "rgba(255,204,68,0.2)",
              background: "rgba(255,204,68,0.05)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm">🪙</span>
              <span className="font-body text-xs opacity-60">
                Coin squares — collect by landing on them
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
