import List "mo:core/List";
import Map "mo:core/Map";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Types "../types/multiplayer-and-daily";
import Lib "../lib/multiplayer-and-daily";

mixin (
  rooms : Map.Map<Text, Types.GameRoom>,
  matchmakingQueue : List.List<Types.MatchmakingEntry>,
  dailyResults : List.List<Types.DailyResult>,
) {
  // ── Multiplayer: invite flow ──────────────────────────────────────────────

  /// Create a new room and return its invite code (roomId).
  public shared func createRoom(playerId : Text, playerName : Text) : async Text {
    let now = Time.now();
    let seed1 = playerId.size() + (if (now > 0) { now.toNat() % 99999 } else { 1 });
    let seed2 = playerName.size() + 7;
    let roomId = Lib.generateRoomId(seed1, seed2);
    Lib.createRoom(rooms, roomId, playerId, playerName);
    roomId;
  };

  /// Join a room by invite code.
  public shared func joinRoom(
    roomId : Text,
    playerId : Text,
    playerName : Text,
  ) : async { #ok : Types.GameStateView; #notFound; #full; #alreadyActive } {
    Lib.joinRoom(rooms, roomId, playerId, playerName);
  };

  // ── Multiplayer: matchmaking ──────────────────────────────────────────────

  /// Add the player to the matchmaking queue.
  /// Returns #waiting if no opponent yet, or #matched(roomId) when paired.
  public shared func joinMatchmaking(
    playerId : Text,
    playerName : Text,
  ) : async { #waiting; #matched : Text } {
    Lib.joinMatchmaking(matchmakingQueue, rooms, playerId, playerName);
  };

  /// Poll matchmaking status. Returns null while waiting, roomId when matched.
  public query func pollMatchmaking(playerId : Text) : async ?Text {
    Lib.pollMatchmaking(matchmakingQueue, playerId);
  };

  // ── Multiplayer: game actions ─────────────────────────────────────────────

  /// Submit a dice roll move for the given player in the given room.
  public shared func submitMove(
    roomId : Text,
    playerId : Text,
    diceRoll : Nat,
  ) : async { #ok : Types.GameStateView; #notFound; #notYourTurn; #invalidRoll; #notActive } {
    Lib.submitMove(rooms, roomId, playerId, diceRoll);
  };

  /// Poll the full game state for a room.
  public query func getGameState(roomId : Text) : async ?Types.GameStateView {
    Lib.getGameState(rooms, roomId);
  };

  // ── Daily Challenge ───────────────────────────────────────────────────────

  /// Check whether a player has already used their daily attempt.
  public query func checkDailyAttempt(playerName : Text, date : Text) : async Bool {
    Lib.checkDailyAttempt(dailyResults, playerName, date);
  };

  /// Submit a completed daily attempt. Returns #alreadySubmitted if used.
  public shared func submitDailyResult(
    playerName : Text,
    moves : Nat,
    coinsCollected : Nat,
    date : Text,
  ) : async { #ok; #alreadySubmitted } {
    Lib.submitDailyResult(dailyResults, playerName, moves, coinsCollected, date);
  };

  /// Top-10 daily leaderboard for a given date (fewest moves, then most coins).
  public query func getDailyLeaderboard(date : Text) : async [Types.DailyResult] {
    Lib.getDailyTop10(dailyResults, date);
  };
};
