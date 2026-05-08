
module {
  public type SubscriptionStatus = {
    #active;
    #expired;
    #none;
  };

  public type CoinPackId = {
    #small;   // 200 coins
    #medium;  // 600 coins
    #large;   // 2500 coins
  };

  public type PurchaseRecord = {
    coinPackId : CoinPackId;
    amount : Nat;
    timestamp : Int;
    userId : Principal;
  };

  public type SubscriptionRecord = {
    userId : Principal;
    status : SubscriptionStatus;
    expiresAt : Int;
    trialUsed : Bool;
    startedAt : Int;
  };

  public type UserMonetizationProfile = {
    userId : Principal;
    subscriptionRecord : SubscriptionRecord;
    purchaseHistory : [PurchaseRecord];
    lastDailyCoinClaim : Int;
  };
};
