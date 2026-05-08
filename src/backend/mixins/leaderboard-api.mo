import Debug "mo:core/Debug";
import List "mo:core/List";
import Types "../types/leaderboard";

mixin (entries : List.List<Types.LeaderboardEntry>) {
  public shared func submitScore(playerName : Text, score : Nat, difficulty : Text) : async () {
    Debug.todo();
  };

  public query func getAllTimeLeaderboard() : async [Types.LeaderboardEntry] {
    Debug.todo();
  };

  public query func getTodayLeaderboard() : async [Types.LeaderboardEntry] {
    Debug.todo();
  };
};
