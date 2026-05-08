import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface LeaderboardEntry {
    difficulty: string;
    score: bigint;
    timestamp: bigint;
    playerName: string;
}
export interface PlayerStateView {
    playerId: string;
    coins: bigint;
    playerName: string;
    position: bigint;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface DailyResult {
    moves: bigint;
    date: string;
    submittedAt: bigint;
    coinsCollected: bigint;
    playerName: string;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface ShoppingItem {
    productName: string;
    currency: string;
    quantity: bigint;
    priceInCents: bigint;
    productDescription: string;
}
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export interface PurchaseRecord {
    coinPackId: CoinPackId;
    userId: Principal;
    timestamp: bigint;
    amount: bigint;
}
export interface GameStateView {
    status: RoomStatus;
    winner?: string;
    currentTurn: Turn;
    player1?: PlayerStateView;
    player2?: PlayerStateView;
    coinSquares: Array<bigint>;
    roomId: string;
}
export type StripeSessionStatus = {
    __kind__: "completed";
    completed: {
        userPrincipal?: string;
        response: string;
    };
} | {
    __kind__: "failed";
    failed: {
        error: string;
    };
};
export enum CoinPackId {
    large = "large",
    small = "small",
    medium = "medium"
}
export enum RoomStatus {
    active = "active",
    finished = "finished",
    waiting = "waiting"
}
export enum SubscriptionStatus {
    active = "active",
    expired = "expired",
    none = "none"
}
export enum Turn {
    player1 = "player1",
    player2 = "player2"
}
export enum Variant_ok_alreadySubmitted {
    ok = "ok",
    alreadySubmitted = "alreadySubmitted"
}
export interface backendInterface {
    activateSubscription(stripeSubscriptionId: string): Promise<{
        __kind__: "ok";
        ok: null;
    } | {
        __kind__: "err";
        err: string;
    }>;
    cancelSubscription(): Promise<{
        __kind__: "ok";
        ok: null;
    } | {
        __kind__: "err";
        err: string;
    }>;
    checkDailyAttempt(playerName: string, date: string): Promise<boolean>;
    claimDailyCoins(): Promise<{
        __kind__: "ok";
        ok: bigint;
    } | {
        __kind__: "err";
        err: string;
    }>;
    /**
     * / Creates a Stripe checkout session for one-time purchases.
     */
    createCheckoutSession(items: Array<ShoppingItem>, successUrl: string, cancelUrl: string): Promise<string>;
    createRoom(playerId: string, playerName: string): Promise<string>;
    getAllTimeLeaderboard(): Promise<Array<LeaderboardEntry>>;
    getDailyLeaderboard(date: string): Promise<Array<DailyResult>>;
    getGameState(roomId: string): Promise<GameStateView | null>;
    getPurchaseHistory(): Promise<Array<PurchaseRecord>>;
    /**
     * / Retrieves the status of a Stripe checkout session.
     */
    getStripeSessionStatus(sessionId: string): Promise<StripeSessionStatus>;
    getSubscriptionExpiry(): Promise<bigint>;
    getSubscriptionStatus(): Promise<SubscriptionStatus>;
    getTodayLeaderboard(): Promise<Array<LeaderboardEntry>>;
    /**
     * / Returns whether the Stripe integration has been configured with a secret key.
     */
    isStripeConfigured(): Promise<boolean>;
    joinMatchmaking(playerId: string, playerName: string): Promise<{
        __kind__: "matched";
        matched: string;
    } | {
        __kind__: "waiting";
        waiting: null;
    }>;
    joinRoom(roomId: string, playerId: string, playerName: string): Promise<{
        __kind__: "ok";
        ok: GameStateView;
    } | {
        __kind__: "full";
        full: null;
    } | {
        __kind__: "notFound";
        notFound: null;
    } | {
        __kind__: "alreadyActive";
        alreadyActive: null;
    }>;
    pollMatchmaking(playerId: string): Promise<string | null>;
    purchaseCoinPack(packId: CoinPackId, stripePaymentId: string): Promise<{
        __kind__: "ok";
        ok: null;
    } | {
        __kind__: "err";
        err: string;
    }>;
    /**
     * / Updates the Stripe secret key (admin only).
     */
    setStripeConfiguration(secretKey: string): Promise<void>;
    submitDailyResult(playerName: string, moves: bigint, coinsCollected: bigint, date: string): Promise<Variant_ok_alreadySubmitted>;
    submitMove(roomId: string, playerId: string, diceRoll: bigint): Promise<{
        __kind__: "ok";
        ok: GameStateView;
    } | {
        __kind__: "notActive";
        notActive: null;
    } | {
        __kind__: "notFound";
        notFound: null;
    } | {
        __kind__: "invalidRoll";
        invalidRoll: null;
    } | {
        __kind__: "notYourTurn";
        notYourTurn: null;
    }>;
    submitScore(playerName: string, score: bigint, difficulty: string): Promise<void>;
    /**
     * / HTTP outcall response transform (required by caffeineai-stripe).
     */
    transform(input: TransformationInput): Promise<TransformationOutput>;
}
