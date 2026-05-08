import type {
  CoinPackId,
  GameStateView,
  PurchaseRecord,
  StripeSessionStatus,
  SubscriptionStatus,
  backendInterface,
} from "../backend";
import { RoomStatus, Turn, Variant_ok_alreadySubmitted } from "../backend";

const mockGameState: GameStateView = {
  status: RoomStatus.waiting,
  currentTurn: Turn.player1,
  coinSquares: [],
  roomId: "mock-room",
};

export const mockBackend: backendInterface = {
  getAllTimeLeaderboard: async () => [
    { playerName: "AcePlayer", score: BigInt(1250), difficulty: "Hard", timestamp: BigInt(Date.now()) },
    { playerName: "NeonKnight", score: BigInt(980), difficulty: "Medium", timestamp: BigInt(Date.now() - 3600000) },
    { playerName: "StarFox99", score: BigInt(750), difficulty: "Easy", timestamp: BigInt(Date.now() - 7200000) },
  ],
  getTodayLeaderboard: async () => [
    { playerName: "AcePlayer", score: BigInt(1250), difficulty: "Hard", timestamp: BigInt(Date.now()) },
    { playerName: "NeonKnight", score: BigInt(980), difficulty: "Medium", timestamp: BigInt(Date.now() - 3600000) },
  ],
  submitScore: async (_playerName: string, _score: bigint, _difficulty: string) => undefined,
  checkDailyAttempt: async (_playerName: string, _date: string) => false,
  createRoom: async (_playerId: string, _playerName: string) => "mock-room-id",
  getDailyLeaderboard: async (_date: string) => [],
  getGameState: async (_roomId: string) => mockGameState,
  joinMatchmaking: async (_playerId: string, _playerName: string) => ({ __kind__: "waiting" as const, waiting: null }),
  joinRoom: async (_roomId: string, _playerId: string, _playerName: string) => ({ __kind__: "ok" as const, ok: mockGameState }),
  pollMatchmaking: async (_playerId: string) => null,
  submitDailyResult: async (_playerName: string, _moves: bigint, _coinsCollected: bigint, _date: string) => Variant_ok_alreadySubmitted.ok,
  submitMove: async (_roomId: string, _playerId: string, _diceRoll: bigint) => ({ __kind__: "ok" as const, ok: mockGameState }),
  // Stripe / shop
  activateSubscription: async (_id: string) => ({ __kind__: "ok" as const, ok: null }),
  cancelSubscription: async () => ({ __kind__: "ok" as const, ok: null }),
  claimDailyCoins: async () => ({ __kind__: "ok" as const, ok: BigInt(50) }),
  createCheckoutSession: async (
    _items: Array<{ productName: string; currency: string; quantity: bigint; priceInCents: bigint; productDescription: string }>,
    _successUrl: string,
    _cancelUrl: string,
  ) => "https://checkout.stripe.com/mock",
  getStripeSessionStatus: async (_sessionId: string): Promise<StripeSessionStatus> => ({
    __kind__: "completed" as const,
    completed: { userPrincipal: undefined, response: "ok" },
  }),
  getSubscriptionStatus: async (): Promise<SubscriptionStatus> => "none" as SubscriptionStatus,
  getSubscriptionExpiry: async (): Promise<bigint> => BigInt(0),
  getPurchaseHistory: async (): Promise<PurchaseRecord[]> => [],
  purchaseCoinPack: async (_packId: CoinPackId, _paymentId: string) => ({ __kind__: "ok" as const, ok: null }),
  isStripeConfigured: async () => false,
  setStripeConfiguration: async (_key: string) => undefined,
  transform: async (input) => ({ status: input.response.status, body: input.response.body, headers: input.response.headers }),
};
