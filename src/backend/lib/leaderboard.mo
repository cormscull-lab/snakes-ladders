import Debug "mo:core/Debug";
import Types "../types/leaderboard";

module {
  public type LeaderboardEntry = Types.LeaderboardEntry;

  public func submitScore(
    entries : [[LeaderboardEntry]],
    playerName : Text,
    score : Nat,
    difficulty : Text,
  ) : [LeaderboardEntry] {
    Debug.todo();
  };

  public func getAllTimeTop10(entries : [LeaderboardEntry]) : [LeaderboardEntry] {
    Debug.todo();
  };

  public func getTodayTop10(entries : [LeaderboardEntry]) : [LeaderboardEntry] {
    Debug.todo();
  };
};
