import List "mo:core/List";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Stripe "mo:caffeineai-stripe/stripe";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import LbTypes "types/leaderboard";
import MpTypes "types/multiplayer-and-daily";
import MonTypes "types/monetization";
import LeaderboardApi "mixins/leaderboard-api";
import MultiplayerApi "mixins/multiplayer-and-daily-api";
import MonetizationApi "mixins/monetization-api";

actor {
  // Leaderboard state
  let entries = List.empty<LbTypes.LeaderboardEntry>();

  // Multiplayer state
  let rooms = Map.empty<Text, MpTypes.GameRoom>();
  let matchmakingQueue = List.empty<MpTypes.MatchmakingEntry>();

  // Daily challenge state
  let dailyResults = List.empty<MpTypes.DailyResult>();

  // Monetization state
  let monetizationProfiles = Map.empty<Principal, MonTypes.UserMonetizationProfile>();

  // Stripe configuration holder — a single-element list so mutations propagate to the mixin
  let stripeConfigHolder = List.singleton<Stripe.StripeConfiguration>({
    secretKey = "";
    allowedCountries = ["US", "GB", "CA", "AU", "DE", "FR", "NL", "SE", "NO", "DK"];
  });

  // ---------------------------------------------------------------------------
  // Stripe platform-required functions (must be declared directly in the actor)
  // ---------------------------------------------------------------------------

  /// HTTP outcall response transform (required by caffeineai-stripe).
  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  /// Creates a Stripe checkout session for one-time purchases.
  public shared ({ caller }) func createCheckoutSession(
    items : [Stripe.ShoppingItem],
    successUrl : Text,
    cancelUrl : Text,
  ) : async Text {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    let cfg = switch (stripeConfigHolder.first()) {
      case (?c) { c };
      case null { Runtime.trap("Stripe not configured") };
    };
    await Stripe.createCheckoutSession(cfg, caller, items, successUrl, cancelUrl, transform);
  };

  /// Updates the Stripe secret key (admin only).
  public shared ({ caller }) func setStripeConfiguration(secretKey : Text) : async () {
    if (not caller.isController()) { Runtime.trap("Only controller can set Stripe configuration") };
    let cfg = switch (stripeConfigHolder.first()) {
      case (?c) { c };
      case null { Runtime.trap("Stripe config not initialized") };
    };
    stripeConfigHolder.put(0, { cfg with secretKey });
  };

  /// Retrieves the status of a Stripe checkout session.
  public shared ({ caller }) func getStripeSessionStatus(sessionId : Text) : async Stripe.StripeSessionStatus {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    let cfg = switch (stripeConfigHolder.first()) {
      case (?c) { c };
      case null { Runtime.trap("Stripe not configured") };
    };
    await Stripe.getSessionStatus(cfg, sessionId, transform);
  };

  /// Returns whether the Stripe integration has been configured with a secret key.
  public query func isStripeConfigured() : async Bool {
    switch (stripeConfigHolder.first()) {
      case (?cfg) { cfg.secretKey.size() > 0 };
      case null { false };
    };
  };

  include LeaderboardApi(entries);
  include MultiplayerApi(rooms, matchmakingQueue, dailyResults);
  include MonetizationApi(monetizationProfiles, stripeConfigHolder, transform);
};
