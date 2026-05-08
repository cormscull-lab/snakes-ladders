module {
  // ── Multiplayer ───────────────────────────────────────────────────────────
  public type RoomStatus = { #waiting; #active; #finished };
  public type Turn = { #player1; #player2 };

  public type PlayerState = {
    playerId : Text;
    playerName : Text;
    var position : Nat;   // 1-100
    var coins : Nat;
  };

  public type GameRoom = {
    roomId : Text;
    var player1 : ?PlayerState;
    var player2 : ?PlayerState;
    var currentTurn : Turn;
    var coinSquares : [Nat];   // active coin square positions
    var status : RoomStatus;
    var winner : ?Text;        // playerId of winner
    createdAt : Int;
  };

  // Shared (immutable) view returned to clients
  public type PlayerStateView = {
    playerId : Text;
    playerName : Text;
    position : Nat;
    coins : Nat;
  };

  public type GameStateView = {
    roomId : Text;
    player1 : ?PlayerStateView;
    player2 : ?PlayerStateView;
    currentTurn : Turn;
    coinSquares : [Nat];
    status : RoomStatus;
    winner : ?Text;
  };

  public type MatchmakingEntry = {
    playerId : Text;
    playerName : Text;
    enqueuedAt : Int;
    var matchedRoomId : ?Text;
  };

  // ── Daily Challenge ───────────────────────────────────────────────────────
  public type DailyResult = {
    playerName : Text;
    moves : Nat;
    coinsCollected : Nat;
    date : Text;        // "YYYY-MM-DD"
    submittedAt : Int;
  };
};
