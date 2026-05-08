import { useEffect, useRef, useState } from "react";
import {
  createRoom,
  getGameState,
  joinMatchmaking,
  joinRoom,
  pollMatchmaking,
} from "../lib/backendSingleton";

interface MultiplayerLobbyScreenProps {
  playerName: string;
  /** Pre-filled room code when user arrives via invite link */
  incomingRoomId?: string;
  onGameReady: (roomId: string, playerId: string, isHost: boolean) => void;
  onBack: () => void;
}

type Flow = "choose" | "invite-created" | "invite-joining" | "matchmaking";

function genPlayerId(): string {
  const stored = localStorage.getItem("snl_player_id");
  if (stored) return stored;
  const id = crypto.randomUUID();
  localStorage.setItem("snl_player_id", id);
  return id;
}

export default function MultiplayerLobbyScreen({
  playerName,
  incomingRoomId,
  onGameReady,
  onBack,
}: MultiplayerLobbyScreenProps) {
  const playerId = useRef(genPlayerId());
  const [flow, setFlow] = useState<Flow>(
    incomingRoomId ? "invite-joining" : "choose",
  );
  const [roomCode, setRoomCode] = useState("");
  const [joinName, setJoinName] = useState(playerName);
  const [dots, setDots] = useState(".");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Animate dots
  useEffect(() => {
    const t = setInterval(
      () => setDots((d) => (d.length >= 3 ? "." : `${d}.`)),
      500,
    );
    return () => clearInterval(t);
  }, []);

  // Stop polling on unmount
  useEffect(
    () => () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    },
    [],
  );

  // Auto-start join if incomingRoomId was provided
  useEffect(() => {
    if (incomingRoomId) setFlow("invite-joining");
  }, [incomingRoomId]);

  const handleCreateRoom = async () => {
    setError("");
    try {
      const id = await createRoom(
        playerId.current,
        joinName.trim() || playerName,
      );
      if (!id) {
        setError("Failed to create room. Try again.");
        return;
      }
      setRoomCode(id);
      setFlow("invite-created");
      // Start polling for opponent
      pollingRef.current = setInterval(async () => {
        const state = await getGameState(id);
        if (state?.status === "active") {
          if (pollingRef.current) clearInterval(pollingRef.current);
          onGameReady(id, playerId.current, true);
        }
      }, 2000);
    } catch {
      setError("Could not create room. Try again.");
    }
  };

  const handleJoinRoom = async () => {
    setError("");
    const code = (incomingRoomId ?? roomCode).trim().toUpperCase();
    const name = joinName.trim() || playerName;
    try {
      const state = await joinRoom(code, playerId.current, name);
      if (!state) {
        setError("Room not found or already full.");
        return;
      }
      onGameReady(code, playerId.current, false);
    } catch {
      setError("Could not join room. Check the code.");
    }
  };

  const handleMatchmaking = async () => {
    setError("");
    const name = joinName.trim() || playerName;
    try {
      await joinMatchmaking(playerId.current, name);
      setFlow("matchmaking");
      pollingRef.current = setInterval(async () => {
        const matched = await pollMatchmaking(playerId.current);
        if (matched) {
          if (pollingRef.current) clearInterval(pollingRef.current);
          onGameReady(matched, playerId.current, false);
        }
      }, 2000);
    } catch {
      setError("Matchmaking failed. Try again.");
    }
  };

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}?room=${roomCode}`
      : "";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="multiplayer_lobby.page"
    >
      {/* Header */}
      <header
        className="fixed top-0 left-0 right-0 px-6 py-4 flex items-center gap-4 z-10"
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
          data-ocid="multiplayer_lobby.back_button"
        >
          ← Back
        </button>
        <h1
          className="font-display text-xl font-black"
          style={{
            color: "#63e0ff",
            textShadow: "0 0 20px rgba(99,224,255,0.7)",
          }}
        >
          🌐 MULTIPLAYER
        </h1>
      </header>

      <div className="mt-20 w-full max-w-md flex flex-col gap-6">
        {/* Name input shared across all flows */}
        {flow !== "matchmaking" && (
          <div
            className="rounded-2xl p-5"
            style={{
              background: "rgba(26,26,62,0.7)",
              border: "1px solid rgba(99,224,255,0.2)",
              backdropFilter: "blur(8px)",
            }}
          >
            <label
              htmlFor="mp-name-input"
              className="block font-display text-xs font-bold mb-2"
              style={{ color: "rgba(99,224,255,0.7)" }}
            >
              YOUR NAME
            </label>
            <input
              id="mp-name-input"
              type="text"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value.slice(0, 16))}
              className="w-full px-4 py-3 rounded-xl font-display text-base text-center focus:outline-none transition-smooth"
              style={{
                background: "rgba(10,10,42,0.8)",
                border: "1px solid rgba(99,224,255,0.3)",
                color: "#63e0ff",
              }}
              placeholder="Player"
              maxLength={16}
              data-ocid="multiplayer_lobby.name_input"
            />
          </div>
        )}

        {error && (
          <div
            className="rounded-xl px-4 py-3 font-body text-sm text-center"
            style={{
              background: "rgba(255,60,60,0.18)",
              border: "1px solid rgba(255,60,60,0.4)",
              color: "#ff8080",
            }}
            data-ocid="multiplayer_lobby.error_state"
          >
            {error}
          </div>
        )}

        {/* Choose flow */}
        {flow === "choose" && (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full py-5 rounded-2xl font-display text-lg font-black tracking-widest transition-smooth hover:scale-105 pulse-glow"
              style={{
                background: "linear-gradient(135deg, #6c63ff 0%, #63e0ff 100%)",
                color: "#0a0a1a",
                boxShadow: "0 4px 30px rgba(99,224,255,0.4)",
              }}
              data-ocid="multiplayer_lobby.invite_friend_button"
            >
              🔗 Invite a Friend
            </button>
            <button
              type="button"
              onClick={handleMatchmaking}
              className="w-full py-5 rounded-2xl font-display text-lg font-black tracking-widest transition-smooth hover:scale-105"
              style={{
                background: "rgba(26,26,62,0.9)",
                border: "1px solid rgba(108,99,255,0.5)",
                color: "#a89fff",
                boxShadow: "0 4px 20px rgba(108,99,255,0.2)",
              }}
              data-ocid="multiplayer_lobby.find_opponent_button"
            >
              🎲 Find Opponent
            </button>

            {/* Or join by code */}
            <div
              className="rounded-2xl p-5"
              style={{
                background: "rgba(26,26,62,0.5)",
                border: "1px solid rgba(99,224,255,0.15)",
              }}
            >
              <p
                className="font-display text-xs font-bold mb-3"
                style={{ color: "rgba(99,224,255,0.6)" }}
              >
                HAVE A ROOM CODE?
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(e.target.value.toUpperCase().slice(0, 6))
                  }
                  placeholder="ABC123"
                  className="flex-1 px-4 py-3 rounded-xl font-display text-sm tracking-widest uppercase text-center focus:outline-none"
                  style={{
                    background: "rgba(10,10,42,0.8)",
                    border: "1px solid rgba(99,224,255,0.25)",
                    color: "#63e0ff",
                  }}
                  maxLength={6}
                  data-ocid="multiplayer_lobby.room_code_input"
                />
                <button
                  type="button"
                  onClick={handleJoinRoom}
                  className="px-5 py-3 rounded-xl font-display text-sm font-bold transition-smooth hover:scale-105"
                  style={{
                    background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                    color: "#0a0a1a",
                  }}
                  data-ocid="multiplayer_lobby.join_room_button"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Invite created — waiting for opponent */}
        {flow === "invite-created" && (
          <div
            className="rounded-2xl p-6 text-center flex flex-col gap-5"
            style={{
              background: "rgba(26,26,62,0.8)",
              border: "1px solid rgba(99,224,255,0.3)",
              backdropFilter: "blur(8px)",
            }}
            data-ocid="multiplayer_lobby.waiting_panel"
          >
            <div>
              <p
                className="font-display text-xs font-bold mb-2"
                style={{ color: "rgba(99,224,255,0.6)" }}
              >
                ROOM CODE
              </p>
              <div
                className="font-display text-4xl font-black tracking-[0.3em] py-3 rounded-xl"
                style={{
                  color: "#63e0ff",
                  textShadow: "0 0 30px rgba(99,224,255,0.7)",
                  background: "rgba(99,224,255,0.08)",
                }}
              >
                {roomCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="w-full py-3 rounded-xl font-display text-sm font-bold tracking-wider transition-smooth hover:scale-105"
              style={{
                background: copied
                  ? "rgba(127,255,127,0.2)"
                  : "rgba(99,224,255,0.15)",
                border: `1px solid ${copied ? "rgba(127,255,127,0.5)" : "rgba(99,224,255,0.4)"}`,
                color: copied ? "#7fff7f" : "#63e0ff",
              }}
              data-ocid="multiplayer_lobby.copy_link_button"
            >
              {copied ? "✓ Copied!" : "📋 Copy Invite Link"}
            </button>
            <div
              className="flex items-center justify-center gap-3"
              data-ocid="multiplayer_lobby.waiting_state"
            >
              <div
                className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin shrink-0"
                style={{
                  borderColor: "rgba(99,224,255,0.4)",
                  borderTopColor: "transparent",
                }}
              />
              <p
                className="font-body text-sm"
                style={{ color: "rgba(99,224,255,0.7)" }}
              >
                Waiting for opponent{dots}
              </p>
            </div>
          </div>
        )}

        {/* Invite incoming — joining by URL param */}
        {flow === "invite-joining" && (
          <div
            className="rounded-2xl p-6 text-center flex flex-col gap-5"
            style={{
              background: "rgba(26,26,62,0.8)",
              border: "1px solid rgba(108,99,255,0.4)",
              backdropFilter: "blur(8px)",
            }}
          >
            <div className="text-4xl">🎯</div>
            <h2
              className="font-display text-xl font-black"
              style={{ color: "#a89fff" }}
            >
              You got an invite!
            </h2>
            <p
              className="font-body text-sm"
              style={{ color: "rgba(255,255,255,0.6)" }}
            >
              Room code:{" "}
              <span style={{ color: "#63e0ff", fontWeight: "bold" }}>
                {incomingRoomId}
              </span>
            </p>
            <button
              type="button"
              onClick={handleJoinRoom}
              className="w-full py-4 rounded-xl font-display text-base font-black tracking-widest transition-smooth hover:scale-105 pulse-glow"
              style={{
                background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                color: "#0a0a1a",
              }}
              data-ocid="multiplayer_lobby.accept_invite_button"
            >
              🚀 Join Game
            </button>
          </div>
        )}

        {/* Matchmaking */}
        {flow === "matchmaking" && (
          <div
            className="rounded-2xl p-8 text-center flex flex-col items-center gap-6"
            style={{
              background: "rgba(26,26,62,0.8)",
              border: "1px solid rgba(108,99,255,0.4)",
              backdropFilter: "blur(8px)",
            }}
            data-ocid="multiplayer_lobby.matchmaking_panel"
          >
            <div className="relative w-20 h-20">
              <div
                className="absolute inset-0 rounded-full animate-spin"
                style={{
                  border: "3px solid rgba(108,99,255,0.3)",
                  borderTopColor: "#6c63ff",
                }}
              />
              <div className="absolute inset-3 rounded-full flex items-center justify-center text-3xl">
                🎮
              </div>
            </div>
            <div>
              <h2
                className="font-display text-xl font-black mb-2"
                style={{ color: "#a89fff" }}
              >
                Finding opponent{dots}
              </h2>
              <p
                className="font-body text-sm"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                Matching you with a random player
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (pollingRef.current) clearInterval(pollingRef.current);
                setFlow("choose");
              }}
              className="px-6 py-2 rounded-full font-body text-xs transition-smooth hover:scale-105"
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "rgba(255,255,255,0.5)",
              }}
              data-ocid="multiplayer_lobby.cancel_matchmaking_button"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
