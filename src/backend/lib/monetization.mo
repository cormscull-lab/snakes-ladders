import Map "mo:core/Map";
import List "mo:core/List";
import Time "mo:core/Time";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Stripe "mo:caffeineai-stripe/stripe";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Types "../types/monetization";

module {
  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------

  /// Coin amounts awarded per pack.
  public let COIN_PACK_AMOUNTS : { small : Nat; medium : Nat; large : Nat } = {
    small = 200;
    medium = 600;
    large = 2500;
  };

  /// Coins awarded per daily claim (subscribers only).
  public let DAILY_COIN_BONUS : Nat = 50;

  /// Stripe price ID for the $4.99/month subscription.
  public let SUBSCRIPTION_PRICE_ID : Text = "price_subscription_499_monthly";

  /// Free trial duration in days.
  public let TRIAL_PERIOD_DAYS : Nat = 7;

  // 30 days in nanoseconds (30 * 24 * 3600 * 1e9)
  let THIRTY_DAYS_NS : Int = 2592000000000000;

  // 1 day in nanoseconds (24 * 3600 * 1e9)
  let ONE_DAY_NS : Int = 86400000000000;

  // ---------------------------------------------------------------------------
  // Profile helpers
  // ---------------------------------------------------------------------------

  /// Returns the user's profile or creates a default one.
  public func getOrCreateProfile(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : Types.UserMonetizationProfile {
    switch (profiles.get(userId)) {
      case (?profile) { profile };
      case null {
        let defaultSub : Types.SubscriptionRecord = {
          userId;
          status = #none;
          expiresAt = 0;
          trialUsed = false;
          startedAt = 0;
        };
        {
          userId;
          subscriptionRecord = defaultSub;
          purchaseHistory = [];
          lastDailyCoinClaim = 0;
        };
      };
    };
  };

  /// Checks whether a subscription is currently active (status #active and not expired).
  public func isSubscriptionActive(record : Types.SubscriptionRecord) : Bool {
    record.status == #active and record.expiresAt > Time.now();
  };

  // ---------------------------------------------------------------------------
  // Read helpers
  // ---------------------------------------------------------------------------

  /// Returns the subscription status for a user.
  public func getSubscriptionStatus(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : Types.SubscriptionStatus {
    let profile = getOrCreateProfile(profiles, userId);
    if (isSubscriptionActive(profile.subscriptionRecord)) {
      #active;
    } else if (profile.subscriptionRecord.status == #active) {
      // was active but now expired
      #expired;
    } else {
      profile.subscriptionRecord.status;
    };
  };

  /// Returns the purchase history for a user.
  public func getPurchaseHistory(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : [Types.PurchaseRecord] {
    let profile = getOrCreateProfile(profiles, userId);
    profile.purchaseHistory;
  };

  /// Returns the subscription expiresAt timestamp for a user (0 if none).
  public func getSubscriptionExpiry(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : Int {
    let profile = getOrCreateProfile(profiles, userId);
    profile.subscriptionRecord.expiresAt;
  };

  // ---------------------------------------------------------------------------
  // Update helpers
  // ---------------------------------------------------------------------------

  /// Activates a subscription for the user after Stripe session verification.
  public func activateSubscription(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
    stripeConfig : Stripe.StripeConfiguration,
    stripeSubscriptionId : Text,
    transform : OutCall.Transform,
  ) : async { #ok; #err : Text } {
    let sessionStatus = await Stripe.getSessionStatus(stripeConfig, stripeSubscriptionId, transform);
    switch (sessionStatus) {
      case (#failed({ error })) { #err("Stripe verification failed: " # error) };
      case (#completed(_)) {
        let profile = getOrCreateProfile(profiles, userId);
        let now = Time.now();
        let wasTrialUsed = profile.subscriptionRecord.trialUsed;
        let newSub : Types.SubscriptionRecord = {
          userId;
          status = #active;
          expiresAt = now + THIRTY_DAYS_NS;
          trialUsed = true;
          startedAt = if (wasTrialUsed) { profile.subscriptionRecord.startedAt } else { now };
        };
        profiles.add(userId, { profile with subscriptionRecord = newSub });
        #ok;
      };
    };
  };

  /// Cancels the active subscription for the user.
  public func cancelSubscription(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : { #ok; #err : Text } {
    let profile = getOrCreateProfile(profiles, userId);
    if (not isSubscriptionActive(profile.subscriptionRecord)) {
      return #err("No active subscription to cancel");
    };
    let updatedSub : Types.SubscriptionRecord = {
      profile.subscriptionRecord with status = #expired;
    };
    profiles.add(userId, { profile with subscriptionRecord = updatedSub });
    #ok;
  };

  /// Records a coin pack purchase after Stripe payment verification.
  public func purchaseCoinPack(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
    stripeConfig : Stripe.StripeConfiguration,
    packId : Types.CoinPackId,
    stripePaymentId : Text,
    transform : OutCall.Transform,
  ) : async { #ok; #err : Text } {
    let sessionStatus = await Stripe.getSessionStatus(stripeConfig, stripePaymentId, transform);
    switch (sessionStatus) {
      case (#failed({ error })) { #err("Stripe verification failed: " # error) };
      case (#completed(_)) {
        let coinAmount = coinPackAmount(packId);
        let profile = getOrCreateProfile(profiles, userId);
        let record : Types.PurchaseRecord = {
          coinPackId = packId;
          amount = coinAmount;
          timestamp = Time.now();
          userId;
        };
        let updatedHistory = profile.purchaseHistory.concat([record]);
        profiles.add(userId, { profile with purchaseHistory = updatedHistory });
        #ok;
      };
    };
  };

  /// Claims the daily coin bonus (subscribers only, once per day).
  public func claimDailyCoins(
    profiles : Map.Map<Principal, Types.UserMonetizationProfile>,
    userId : Principal,
  ) : { #ok : Nat; #err : Text } {
    let profile = getOrCreateProfile(profiles, userId);
    if (not isSubscriptionActive(profile.subscriptionRecord)) {
      return #err("Active subscription required to claim daily coins");
    };
    let now = Time.now();
    let startOfToday = now - (now % ONE_DAY_NS);
    if (profile.lastDailyCoinClaim >= startOfToday) {
      return #err("Daily coins already claimed today");
    };
    profiles.add(userId, { profile with lastDailyCoinClaim = now });
    #ok(DAILY_COIN_BONUS);
  };

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  func coinPackAmount(packId : Types.CoinPackId) : Nat {
    switch (packId) {
      case (#small) { COIN_PACK_AMOUNTS.small };
      case (#medium) { COIN_PACK_AMOUNTS.medium };
      case (#large) { COIN_PACK_AMOUNTS.large };
    };
  };
};
