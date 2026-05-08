import Map "mo:core/Map";
import List "mo:core/List";
import Runtime "mo:core/Runtime";
import Principal "mo:core/Principal";
import Stripe "mo:caffeineai-stripe/stripe";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Types "../types/monetization";
import MonetizationLib "../lib/monetization";

mixin (
  profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
  stripeConfigHolder : List.List<Stripe.StripeConfiguration>,
  transform : OutCall.Transform,
) {

  // ---------------------------------------------------------------------------
  // Monetization API
  // ---------------------------------------------------------------------------

  /// Returns the current subscription status for the authenticated caller.
  public shared query ({ caller }) func getSubscriptionStatus() : async Types.SubscriptionStatus {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    MonetizationLib.getSubscriptionStatus(profiles, caller);
  };

  /// Activates a subscription for the caller using a Stripe session ID.
  public shared ({ caller }) func activateSubscription(stripeSubscriptionId : Text) : async { #ok; #err : Text } {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    let cfg = switch (stripeConfigHolder.first()) {
      case (?c) { c };
      case null { Runtime.trap("Stripe not configured") };
    };
    await MonetizationLib.activateSubscription(profiles, caller, cfg, stripeSubscriptionId, transform);
  };

  /// Cancels the active subscription for the caller.
  public shared ({ caller }) func cancelSubscription() : async { #ok; #err : Text } {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    MonetizationLib.cancelSubscription(profiles, caller);
  };

  /// Records a coin pack purchase validated via Stripe payment session ID.
  public shared ({ caller }) func purchaseCoinPack(packId : Types.CoinPackId, stripePaymentId : Text) : async { #ok; #err : Text } {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    let cfg = switch (stripeConfigHolder.first()) {
      case (?c) { c };
      case null { Runtime.trap("Stripe not configured") };
    };
    await MonetizationLib.purchaseCoinPack(profiles, caller, cfg, packId, stripePaymentId, transform);
  };

  /// Claims the daily free coins (once per day, subscribers only).
  public shared ({ caller }) func claimDailyCoins() : async { #ok : Nat; #err : Text } {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    MonetizationLib.claimDailyCoins(profiles, caller);
  };

  /// Returns the full purchase history for the authenticated caller.
  public shared query ({ caller }) func getPurchaseHistory() : async [Types.PurchaseRecord] {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    MonetizationLib.getPurchaseHistory(profiles, caller);
  };

  /// Returns the caller's subscription expiry timestamp in nanoseconds (0 if no subscription).
  public shared query ({ caller }) func getSubscriptionExpiry() : async Int {
    if (caller.isAnonymous()) { Runtime.trap("Authentication required") };
    MonetizationLib.getSubscriptionExpiry(profiles, caller);
  };
};
