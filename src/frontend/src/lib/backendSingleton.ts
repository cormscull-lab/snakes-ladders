import {
  SubscriptionStatus,
  Variant_ok_alreadySubmitted,
  createActor,
} from "@/backend";
export { SubscriptionStatus };
import type {
  CoinPackId,
  DailyResult,
  GameStateView,
  LeaderboardEntry,
  PurchaseRecord,
  StripeSessionStatus,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";

// Shared actor singleton — set once at app root via useActorSync()
let _actorRef: ReturnType<typeof createActor> | null = null;

export function setActorRef(actor: ReturnType<typeof createActor> | null) {
  _actorRef = actor;
}

async function withActor<T>(
  fn: (actor: ReturnType<typeof createActor>) => Promise<T>,
  fallback: T,
): Promise<T> {
  if (!_actorRef) return fallback;
  return fn(_actorRef);
}

// ── Legacy leaderboard (used by StatsScreen) ────────────────────────────────
export async function submitScore(
  playerName: string,
  score: number,
  difficulty: string,
): Promise<void> {
  await withActor(
    (a) => a.submitScore(playerName, BigInt(score), difficulty),
    undefined,
  );
}

export async function getAllTimeLeaderboard(): Promise<LeaderboardEntry[]> {
  return withActor((a) => a.getAllTimeLeaderboard(), []);
}

export async function getTodayLeaderboard(): Promise<LeaderboardEntry[]> {
  return withActor((a) => a.getTodayLeaderboard(), []);
}

// ── Multiplayer / Room methods ───────────────────────────────────────────────
export async function createRoom(
  playerId: string,
  playerName: string,
): Promise<string> {
  return withActor((a) => a.createRoom(playerId, playerName), "");
}

export async function joinRoom(
  roomId: string,
  playerId: string,
  playerName: string,
): Promise<GameStateView | null> {
  const result = await withActor(
    (a) => a.joinRoom(roomId, playerId, playerName),
    { __kind__: "notFound" as const, notFound: null },
  );
  if (result.__kind__ === "ok") return result.ok;
  return null;
}

export async function getGameState(
  roomId: string,
): Promise<GameStateView | null> {
  return withActor((a) => a.getGameState(roomId), null);
}

export async function submitMove(
  roomId: string,
  playerId: string,
  diceRoll: number,
): Promise<GameStateView | null> {
  const result = await withActor(
    (a) => a.submitMove(roomId, playerId, BigInt(diceRoll)),
    { __kind__: "notFound" as const, notFound: null },
  );
  if (result.__kind__ === "ok") return result.ok;
  return null;
}

// ── Matchmaking ──────────────────────────────────────────────────────────────
export async function joinMatchmaking(
  playerId: string,
  playerName: string,
): Promise<void> {
  await withActor((a) => a.joinMatchmaking(playerId, playerName), {
    __kind__: "waiting" as const,
    waiting: null,
  });
}

export async function pollMatchmaking(
  playerId: string,
): Promise<string | null> {
  return withActor((a) => a.pollMatchmaking(playerId), null);
}

// ── Daily challenge ──────────────────────────────────────────────────────────
export async function checkDailyAttempt(
  playerName: string,
  date: string,
): Promise<boolean> {
  return withActor((a) => a.checkDailyAttempt(playerName, date), false);
}

export async function submitDailyResult(
  playerName: string,
  moves: number,
  coinsCollected: number,
  date: string,
): Promise<void> {
  await withActor(
    (a) =>
      a.submitDailyResult(
        playerName,
        BigInt(moves),
        BigInt(coinsCollected),
        date,
      ),
    Variant_ok_alreadySubmitted.ok,
  );
}

export async function getDailyTop10(date: string): Promise<DailyResult[]> {
  return withActor((a) => a.getDailyLeaderboard(date), []);
}

// ── Subscription / shop methods ──────────────────────────────────────────────
export async function getSubscriptionStatus(): Promise<SubscriptionStatus> {
  return withActor(
    (a) => a.getSubscriptionStatus(),
    "none" as import("@/backend").SubscriptionStatus,
  );
}

export async function activateSubscription(
  stripeSubscriptionId: string,
): Promise<{ __kind__: "ok"; ok: null } | { __kind__: "err"; err: string }> {
  return withActor((a) => a.activateSubscription(stripeSubscriptionId), {
    __kind__: "err" as const,
    err: "Actor not ready",
  });
}

export async function cancelSubscription(): Promise<
  { __kind__: "ok"; ok: null } | { __kind__: "err"; err: string }
> {
  return withActor((a) => a.cancelSubscription(), {
    __kind__: "err" as const,
    err: "Actor not ready",
  });
}

export async function purchaseCoinPack(
  packId: CoinPackId,
  stripePaymentId: string,
): Promise<{ __kind__: "ok"; ok: null } | { __kind__: "err"; err: string }> {
  return withActor((a) => a.purchaseCoinPack(packId, stripePaymentId), {
    __kind__: "err" as const,
    err: "Actor not ready",
  });
}

export async function claimDailyCoins(): Promise<
  { __kind__: "ok"; ok: bigint } | { __kind__: "err"; err: string }
> {
  return withActor((a) => a.claimDailyCoins(), {
    __kind__: "err" as const,
    err: "Actor not ready",
  });
}

export async function getPurchaseHistory(): Promise<PurchaseRecord[]> {
  return withActor((a) => a.getPurchaseHistory(), []);
}
export async function createCheckoutSession(
  items: Array<{
    productName: string;
    productDescription: string;
    priceInCents: bigint;
    quantity: bigint;
    currency: string;
  }>,
  successUrl: string,
  cancelUrl: string,
): Promise<string> {
  return withActor(
    (a) => a.createCheckoutSession(items, successUrl, cancelUrl),
    "",
  );
}

export async function getStripeSessionStatus(
  sessionId: string,
): Promise<StripeSessionStatus> {
  return withActor((a) => a.getStripeSessionStatus(sessionId), {
    __kind__: "failed" as const,
    failed: { error: "Actor not ready" },
  });
}

// ── ActorSync hook — call once at app root to keep actor updated ─────────────
export function useActorSync() {
  const { actor } = useActor(createActor);
  setActorRef(actor as ReturnType<typeof createActor> | null);
}
