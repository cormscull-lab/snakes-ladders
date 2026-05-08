import { SubscriptionStatus } from "@/backend";
import type {
  CoinPackId,
  PurchaseRecord,
  StripeSessionStatus,
} from "@/backend";
import { useCallback, useEffect, useState } from "react";

// ── Types ───────────────────────────────────────────────────────────────────
type ShopTab = "coins" | "subscription";

interface ShopScreenProps {
  onBack: () => void;
  onCoinsAdded?: (amount: number) => void;
}

// ── Coin pack definitions ───────────────────────────────────────────────────
const COIN_PACKS: {
  id: CoinPackId;
  label: string;
  coins: number;
  priceCents: number;
  priceLabel: string;
  emoji: string;
  highlight?: boolean;
  gradient: string;
}[] = [
  {
    id: "small" as CoinPackId,
    label: "Small Pack",
    coins: 200,
    priceCents: 99,
    priceLabel: "$0.99",
    emoji: "🪙",
    gradient: "linear-gradient(135deg, #1a1a3e, #2a2a5e)",
  },
  {
    id: "medium" as CoinPackId,
    label: "Medium Pack",
    coins: 600,
    priceCents: 299,
    priceLabel: "$2.99",
    emoji: "💰",
    highlight: true,
    gradient: "linear-gradient(135deg, #1a1a3e, #3a1a6e)",
  },
  {
    id: "large" as CoinPackId,
    label: "Big Pack",
    coins: 2500,
    priceCents: 999,
    priceLabel: "$9.99",
    emoji: "💎",
    gradient: "linear-gradient(135deg, #1a1a3e, #1a2a5e)",
  },
];

const SUBSCRIPTION_BENEFITS = [
  "50 bonus coins every day",
  "Exclusive Premium board theme",
  "Early access to new themes & boards",
  "Premium badge in leaderboards",
];

const PRICE_SUBSCRIPTION_CENTS = 499;
const SUBSCRIPTION_PRODUCT = "monthly_subscription";

// ── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(ts: bigint): string {
  return new Date(Number(ts)).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ── Component ────────────────────────────────────────────────────────────────
export default function ShopScreen({ onBack, onCoinsAdded }: ShopScreenProps) {
  const [tab, setTab] = useState<ShopTab>("coins");
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [history, setHistory] = useState<PurchaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyingPackId, setBuyingPackId] = useState<CoinPackId | null>(null);
  const [buyingSub, setBuyingSub] = useState(false);
  const [cancellingsSub, setCancellingSub] = useState(false);
  const [claimingCoins, setClaimingCoins] = useState(false);
  const [claimedToday, setClaimedToday] = useState(false);
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentPending, setPaymentPending] = useState(false);
  const [pollSessionId, setPollSessionId] = useState<string | null>(null);
  const [pollPack, setPollPack] = useState<CoinPackId | null>(null);
  const [pollProduct, setPollProduct] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Dynamic import of backendSingleton to avoid circular deps
  const getActor = useCallback(async () => {
    const mod = await import("../lib/backendSingleton");
    return mod;
  }, []);

  // Load initial data
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const mod = await getActor();
        const [status, hist] = await Promise.all([
          mod.getSubscriptionStatus(),
          mod.getPurchaseHistory(),
        ]);
        if (alive) {
          setSubStatus(status);
          // Sort descending by timestamp, take last 5
          const sorted = [...hist].sort((a, b) =>
            Number(b.timestamp - a.timestamp),
          );
          setHistory(sorted.slice(0, 5));
        }
      } catch {
        // actor not ready yet — silently skip
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [getActor]);

  // ── Stripe helpers ────────────────────────────────────────────────────────
  const baseUrl = window.location.origin + window.location.pathname;

  const handleBuyCoinPack = useCallback(
    async (packId: CoinPackId, coins: number, priceCents: number) => {
      setBuyingPackId(packId);
      setErrorMsg(null);
      try {
        const mod = await getActor();
        const packLabel =
          COIN_PACKS.find((p) => p.id === packId)?.label ?? packId;
        const sessionUrl = await mod.createCheckoutSession(
          [
            {
              productName: packLabel,
              productDescription: `${coins} in-game coins for Snakes & Ladders`,
              priceInCents: BigInt(priceCents),
              quantity: BigInt(1),
              currency: "usd",
            },
          ],
          `${baseUrl}?shop_result=success&pack=${packId}&session_id={CHECKOUT_SESSION_ID}`,
          `${baseUrl}?shop_result=cancel`,
        );
        if (sessionUrl) window.location.href = sessionUrl;
      } catch (e) {
        setErrorMsg("Failed to start checkout. Please try again.");
        console.error(e);
      } finally {
        setBuyingPackId(null);
      }
    },
    [getActor, baseUrl],
  );

  const handleSubscribe = useCallback(async () => {
    setBuyingSub(true);
    setErrorMsg(null);
    try {
      const mod = await getActor();
      const sessionUrl = await mod.createCheckoutSession(
        [
          {
            productName: "Snakes & Ladders Premium",
            productDescription:
              "Monthly subscription — premium themes, 50 daily bonus coins & more",
            priceInCents: BigInt(PRICE_SUBSCRIPTION_CENTS),
            quantity: BigInt(1),
            currency: "usd",
          },
        ],
        `${baseUrl}?shop_result=success&product=${SUBSCRIPTION_PRODUCT}&session_id={CHECKOUT_SESSION_ID}`,
        `${baseUrl}?shop_result=cancel`,
      );
      if (sessionUrl) window.location.href = sessionUrl;
    } catch (e) {
      setErrorMsg("Failed to start checkout. Please try again.");
      console.error(e);
    } finally {
      setBuyingSub(false);
    }
  }, [getActor, baseUrl]);

  const handleCancelSubscription = useCallback(async () => {
    setCancellingSub(true);
    setErrorMsg(null);
    try {
      const mod = await getActor();
      const result = await mod.cancelSubscription();
      if (result.__kind__ === "ok") {
        setSubStatus(SubscriptionStatus.expired);
      } else {
        setErrorMsg(result.err ?? "Could not cancel subscription.");
      }
    } catch (e) {
      setErrorMsg("Failed to cancel. Please try again.");
      console.error(e);
    } finally {
      setCancellingSub(false);
    }
  }, [getActor]);

  const handleClaimDailyCoins = useCallback(async () => {
    setClaimingCoins(true);
    setClaimMsg(null);
    try {
      const mod = await getActor();
      const result = await mod.claimDailyCoins();
      if (result.__kind__ === "ok") {
        const amount = Number(result.ok);
        setClaimedToday(true);
        setClaimMsg(`+${amount} coins claimed! 🎉`);
        onCoinsAdded?.(amount);
      } else {
        setClaimedToday(true);
        setClaimMsg(result.err ?? "Already claimed today.");
      }
    } catch (e) {
      setClaimMsg("Could not claim coins. Try again later.");
      console.error(e);
    } finally {
      setClaimingCoins(false);
    }
  }, [getActor, onCoinsAdded]);

  // ── Stripe session polling ───────────────────────────────────────────────
  const MAX_POLL_ATTEMPTS = 15;
  const POLL_INTERVAL_MS = 2000;

  const runPolling = useCallback(
    async (
      sessionId: string,
      pack: CoinPackId | null,
      product: string | null,
    ) => {
      setPaymentPending(false);
      setErrorMsg(null);
      setSuccessMsg(null);
      const mod = await getActor();
      let attempt = 0;

      while (attempt < MAX_POLL_ATTEMPTS) {
        attempt++;
        let status: StripeSessionStatus | undefined;
        try {
          status = await mod.getStripeSessionStatus(sessionId);
        } catch {
          // network glitch — keep retrying
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
          continue;
        }

        if (status.__kind__ === "completed") {
          // Activate / credit
          try {
            if (pack) {
              const result = await mod.purchaseCoinPack(pack, sessionId);
              if (result.__kind__ === "ok") {
                const packDef = COIN_PACKS.find((p) => p.id === pack);
                if (packDef) {
                  onCoinsAdded?.(packDef.coins);
                  setSuccessMsg(
                    `🎉 +${packDef.coins.toLocaleString()} coins added to your balance!`,
                  );
                }
              } else {
                setErrorMsg(
                  result.err ?? "Could not credit coins. Contact support.",
                );
              }
            } else if (product === SUBSCRIPTION_PRODUCT) {
              const result = await mod.activateSubscription(sessionId);
              if (result.__kind__ === "ok") {
                const newStatus = await mod.getSubscriptionStatus();
                setSubStatus(newStatus);
                setTab("subscription");
                setSuccessMsg(
                  "⭐ Premium subscription activated! Enjoy your benefits.",
                );
              } else {
                setErrorMsg(
                  result.err ??
                    "Could not activate subscription. Contact support.",
                );
              }
            }
          } catch {
            setErrorMsg(
              "Payment received but activation failed. Please contact support.",
            );
          }
          // Store context for manual retry in case of activation failure
          setPollSessionId(null);
          setPollPack(null);
          setPollProduct(null);
          return;
        }

        if (status.__kind__ === "failed") {
          setErrorMsg(
            `Payment declined: ${
              status.failed.error || "Unknown error"
            }. Please try a different payment method.`,
          );
          setPollSessionId(null);
          setPollPack(null);
          setPollProduct(null);
          return;
        }

        // Still pending — wait before next attempt
        if (attempt < MAX_POLL_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
        }
      }

      // Exhausted all attempts
      setPaymentPending(true);
      setPollSessionId(sessionId);
      setPollPack(pack);
      setPollProduct(product);
    },
    [getActor, onCoinsAdded],
  );

  // Handle Stripe return redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shopResult = params.get("shop_result");
    const sessionId = params.get("session_id");
    const pack = params.get("pack") as CoinPackId | null;
    const product = params.get("product");

    // Clean URL immediately regardless of result
    if (shopResult) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (shopResult === "success" && sessionId) {
      runPolling(sessionId, pack, product);
    } else if (shopResult === "cancel") {
      setErrorMsg(
        "Payment cancelled. You can try again whenever you're ready.",
      );
    }
  }, [runPolling]); // runPolling is stable (useCallback); reads URL params on mount

  const isSubscribed =
    subStatus === ("active" as SubscriptionStatus) ||
    (subStatus as string) === "active";

  return (
    <div
      className="min-h-screen flex flex-col items-center overflow-y-auto"
      style={{
        background:
          "linear-gradient(135deg, #0a0a1a 0%, #1a1a3e 50%, #0a0a2a 100%)",
      }}
      data-ocid="shop.page"
    >
      {/* Header */}
      <header
        className="w-full max-w-3xl px-6 py-4 flex items-center gap-4 sticky top-0 z-10"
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
            background: "rgba(108,99,255,0.2)",
            border: "1px solid rgba(108,99,255,0.5)",
            color: "#a89fff",
          }}
          data-ocid="shop.back_button"
        >
          ← BACK
        </button>
        <h1
          className="font-display text-xl font-black"
          style={{
            color: "#63e0ff",
            textShadow: "0 0 20px rgba(99,224,255,0.7)",
          }}
        >
          🏪 SHOP
        </h1>
      </header>

      <main className="w-full max-w-3xl px-4 py-8 flex flex-col gap-6">
        {/* Tabs */}
        <div
          className="flex rounded-2xl p-1"
          style={{
            background: "rgba(10,10,42,0.7)",
            border: "1px solid rgba(99,224,255,0.15)",
          }}
        >
          {(["coins", "subscription"] as ShopTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className="flex-1 py-3 rounded-xl font-display text-sm font-black tracking-wider transition-smooth"
              style={{
                background:
                  tab === t
                    ? "linear-gradient(135deg, #6c63ff, #63e0ff)"
                    : "transparent",
                color: tab === t ? "#0a0a1a" : "rgba(255,255,255,0.5)",
                boxShadow: tab === t ? "0 0 20px rgba(99,224,255,0.3)" : "none",
              }}
              data-ocid={`shop.${t}_tab`}
            >
              {t === "coins" ? "🪙 COIN PACKS" : "⭐ SUBSCRIPTION"}
            </button>
          ))}
        </div>

        {successMsg && (
          <div
            className="px-4 py-3 rounded-xl font-body text-sm flex items-start gap-2"
            style={{
              background: "rgba(127,255,127,0.1)",
              border: "1px solid rgba(127,255,127,0.35)",
              color: "#7fff7f",
            }}
            data-ocid="shop.success_state"
          >
            <span className="flex-shrink-0">{successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="ml-auto flex-shrink-0 opacity-60 hover:opacity-100 transition-smooth"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        )}

        {paymentPending && (
          <div
            className="px-4 py-4 rounded-xl font-body text-sm flex flex-col gap-3"
            style={{
              background: "rgba(255,204,68,0.1)",
              border: "1px solid rgba(255,204,68,0.4)",
              color: "#ffcc44",
            }}
            data-ocid="shop.pending_state"
          >
            <span>
              ⏳ Payment processing — confirmation is taking longer than
              expected.
            </span>
            <button
              type="button"
              onClick={() => {
                if (pollSessionId) {
                  setPaymentPending(false);
                  runPolling(pollSessionId, pollPack, pollProduct);
                }
              }}
              className="self-start px-4 py-2 rounded-xl font-display text-xs font-black tracking-wider transition-smooth hover:scale-105"
              style={{
                background: "rgba(255,204,68,0.2)",
                border: "1px solid rgba(255,204,68,0.5)",
                color: "#ffcc44",
              }}
              data-ocid="shop.check_status_button"
            >
              🔄 Check Payment Status
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            className="px-4 py-3 rounded-xl font-body text-sm flex items-start gap-2"
            style={{
              background: "rgba(255,107,157,0.15)",
              border: "1px solid rgba(255,107,157,0.4)",
              color: "#ff6b9d",
            }}
            data-ocid="shop.error_state"
          >
            <span className="flex-shrink-0">⚠️ {errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="ml-auto flex-shrink-0 opacity-60 hover:opacity-100 transition-smooth"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {/* ── Coin Packs Tab ──────────────────────────────────────────────── */}
        {tab === "coins" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {COIN_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className="relative rounded-2xl overflow-hidden flex flex-col"
                  style={{
                    background: pack.gradient,
                    border: pack.highlight
                      ? "2px solid rgba(99,224,255,0.6)"
                      : "1px solid rgba(108,99,255,0.35)",
                    boxShadow: pack.highlight
                      ? "0 0 30px rgba(99,224,255,0.25), 0 4px 20px rgba(0,0,0,0.4)"
                      : "0 4px 16px rgba(0,0,0,0.3)",
                  }}
                  data-ocid={`shop.pack.${pack.id}`}
                >
                  {pack.highlight && (
                    <div
                      className="absolute top-0 left-0 right-0 py-1 text-center font-display text-xs font-black tracking-widest"
                      style={{
                        background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                        color: "#0a0a1a",
                      }}
                    >
                      BEST VALUE
                    </div>
                  )}
                  <div
                    className={`flex flex-col items-center gap-3 p-6 flex-1 ${
                      pack.highlight ? "pt-9" : ""
                    }`}
                  >
                    <span className="text-4xl">{pack.emoji}</span>
                    <h3
                      className="font-display text-base font-black text-center"
                      style={{ color: "#fff" }}
                    >
                      {pack.label}
                    </h3>
                    <div
                      className="font-display text-2xl font-black"
                      style={{ color: "#ffcc44" }}
                    >
                      {pack.coins.toLocaleString()}
                      <span
                        className="text-sm ml-1"
                        style={{ color: "rgba(255,204,68,0.7)" }}
                      >
                        coins
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleBuyCoinPack(pack.id, pack.coins, pack.priceCents)
                      }
                      disabled={buyingPackId === pack.id}
                      className="w-full py-3 rounded-xl font-display text-sm font-black tracking-wider transition-smooth hover:scale-105 disabled:opacity-60 disabled:cursor-not-allowed"
                      style={{
                        background: "linear-gradient(135deg, #6c63ff, #63e0ff)",
                        color: "#0a0a1a",
                        boxShadow: "0 0 16px rgba(99,224,255,0.3)",
                      }}
                      data-ocid={`shop.pack.${pack.id}.buy_button`}
                    >
                      {buyingPackId === pack.id
                        ? "Opening…"
                        : `Buy ${pack.priceLabel}`}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Purchase History */}
            <div
              className="rounded-2xl p-6"
              style={{
                background: "rgba(26,26,62,0.6)",
                border: "1px solid rgba(108,99,255,0.25)",
              }}
            >
              <h3
                className="font-display text-xs font-black tracking-wider mb-4"
                style={{ color: "rgba(99,224,255,0.8)" }}
              >
                RECENT PURCHASES
              </h3>
              {loading ? (
                <div
                  className="text-center py-4 font-body text-sm"
                  style={{ color: "rgba(255,255,255,0.4)" }}
                  data-ocid="shop.history.loading_state"
                >
                  Loading…
                </div>
              ) : history.length === 0 ? (
                <div
                  className="text-center py-6"
                  style={{ color: "rgba(255,255,255,0.3)" }}
                  data-ocid="shop.history.empty_state"
                >
                  <div className="text-3xl mb-2">🧾</div>
                  <p className="font-body text-sm">No purchases yet</p>
                </div>
              ) : (
                <div
                  className="flex flex-col gap-2"
                  data-ocid="shop.history.list"
                >
                  {history.map((rec) => {
                    const pack = COIN_PACKS.find(
                      (p) => p.id === rec.coinPackId,
                    );
                    return (
                      <div
                        key={`${rec.coinPackId}-${String(rec.timestamp)}`}
                        className="flex items-center justify-between py-3 px-4 rounded-xl"
                        style={{
                          background: "rgba(10,10,42,0.5)",
                          border: "1px solid rgba(99,224,255,0.1)",
                        }}
                        data-ocid={`shop.history.item.${history.indexOf(rec) + 1}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xl">{pack?.emoji ?? "🪙"}</span>
                          <div>
                            <div
                              className="font-display text-sm font-bold"
                              style={{ color: "#fff" }}
                            >
                              {pack?.label ?? rec.coinPackId}
                            </div>
                            <div
                              className="font-body text-xs"
                              style={{ color: "rgba(255,255,255,0.4)" }}
                            >
                              {formatDate(rec.timestamp)}
                            </div>
                          </div>
                        </div>
                        <div
                          className="font-display text-sm font-black"
                          style={{ color: "#ffcc44" }}
                        >
                          +{Number(rec.amount).toLocaleString()} 🪙
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ── Subscription Tab ────────────────────────────────────────────── */}
        {tab === "subscription" && (
          <div className="flex flex-col gap-6">
            {/* Plan card */}
            <div
              className="rounded-2xl overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, #1a0a3e 0%, #0a0a2e 60%, #1a1050 100%)",
                border: isSubscribed
                  ? "2px solid rgba(108,99,255,0.7)"
                  : "1px solid rgba(108,99,255,0.4)",
                boxShadow: isSubscribed
                  ? "0 0 40px rgba(108,99,255,0.3)"
                  : "0 4px 24px rgba(0,0,0,0.4)",
              }}
              data-ocid="shop.subscription.card"
            >
              {/* Card header */}
              <div
                className="px-6 pt-6 pb-4 flex items-start justify-between"
                style={{
                  borderBottom: "1px solid rgba(108,99,255,0.2)",
                }}
              >
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-3xl">⭐</span>
                    <h2
                      className="font-display text-xl font-black"
                      style={{ color: "#a89fff" }}
                    >
                      PREMIUM
                    </h2>
                    {isSubscribed && (
                      <span
                        className="px-3 py-1 rounded-full font-display text-xs font-black tracking-wider"
                        style={{
                          background:
                            "linear-gradient(135deg, #6c63ff, #63e0ff)",
                          color: "#0a0a1a",
                        }}
                        data-ocid="shop.subscription.active_badge"
                      >
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div
                    className="font-display text-3xl font-black"
                    style={{ color: "#63e0ff" }}
                  >
                    $4.99
                    <span
                      className="text-base ml-1"
                      style={{ color: "rgba(99,224,255,0.6)" }}
                    >
                      / month
                    </span>
                  </div>
                  {/* Expiry date display will be added once backend exposes getSubscriptionExpiry */}
                  {!isSubscribed && (
                    <div
                      className="font-body text-xs mt-1"
                      style={{ color: "rgba(255,204,68,0.8)" }}
                    >
                      7-day free trial — no charge until trial ends
                    </div>
                  )}
                </div>
              </div>

              {/* Benefits list */}
              <div className="px-6 py-5">
                <ul className="flex flex-col gap-3">
                  {SUBSCRIPTION_BENEFITS.map((benefit) => (
                    <li key={benefit} className="flex items-center gap-3">
                      <span
                        className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-black"
                        style={{
                          background:
                            "linear-gradient(135deg, #6c63ff, #63e0ff)",
                          color: "#0a0a1a",
                        }}
                      >
                        ✓
                      </span>
                      <span
                        className="font-body text-sm"
                        style={{ color: "rgba(255,255,255,0.8)" }}
                      >
                        {benefit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTA / status */}
              <div className="px-6 pb-6 flex flex-col gap-3">
                {isSubscribed ? (
                  <>
                    {/* Claim daily coins */}
                    <div>
                      {claimMsg && (
                        <div
                          className="mb-3 px-4 py-2 rounded-xl font-body text-sm text-center"
                          style={{
                            background: "rgba(127,255,127,0.1)",
                            border: "1px solid rgba(127,255,127,0.35)",
                            color: "#7fff7f",
                          }}
                          data-ocid="shop.daily_claim.success_state"
                        >
                          {claimMsg}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleClaimDailyCoins}
                        disabled={claimedToday || claimingCoins}
                        className="w-full py-4 rounded-xl font-display text-sm font-black tracking-wider transition-smooth hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{
                          background: claimedToday
                            ? "rgba(127,255,127,0.1)"
                            : "linear-gradient(135deg, #ffcc44, #ff9f44)",
                          border: claimedToday
                            ? "1px solid rgba(127,255,127,0.3)"
                            : "none",
                          color: claimedToday ? "#7fff7f" : "#0a0a1a",
                          boxShadow: claimedToday
                            ? "none"
                            : "0 0 20px rgba(255,204,68,0.35)",
                        }}
                        data-ocid="shop.daily_claim_button"
                      >
                        {claimingCoins
                          ? "Claiming…"
                          : claimedToday
                            ? "✓ Claimed Today"
                            : "🪙 Claim 50 Daily Coins"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelSubscription}
                      disabled={cancellingsSub}
                      className="w-full py-3 rounded-xl font-display text-xs font-bold tracking-wider transition-smooth hover:scale-105 disabled:opacity-60"
                      style={{
                        background: "rgba(255,107,157,0.12)",
                        border: "1px solid rgba(255,107,157,0.35)",
                        color: "#ff6b9d",
                      }}
                      data-ocid="shop.subscription.cancel_button"
                    >
                      {cancellingsSub ? "Cancelling…" : "Cancel Subscription"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubscribe}
                    disabled={buyingSub || loading}
                    className="w-full py-4 rounded-xl font-display text-base font-black tracking-wider transition-smooth hover:scale-105 pulse-glow disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      background:
                        "linear-gradient(135deg, #6c63ff 0%, #63e0ff 100%)",
                      color: "#0a0a1a",
                      boxShadow:
                        "0 4px 30px rgba(99,224,255,0.4), 0 0 60px rgba(108,99,255,0.2)",
                    }}
                    data-ocid="shop.subscription.subscribe_button"
                  >
                    {buyingSub ? "Opening…" : "⭐ Start Free Trial"}
                  </button>
                )}
              </div>
            </div>

            {/* Info blurb */}
            <div
              className="rounded-xl px-5 py-4 font-body text-xs"
              style={{
                background: "rgba(108,99,255,0.08)",
                border: "1px solid rgba(108,99,255,0.2)",
                color: "rgba(255,255,255,0.45)",
                lineHeight: 1.7,
              }}
            >
              Subscriptions are billed monthly via Stripe. Cancel any time
              before your trial ends to avoid charges. For support, visit{" "}
              <a
                href="https://caffeine.ai?utm_source=snakes-ladders-shop"
                target="_blank"
                rel="noreferrer"
                style={{ color: "rgba(99,224,255,0.7)" }}
              >
                caffeine.ai
              </a>
              .
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
