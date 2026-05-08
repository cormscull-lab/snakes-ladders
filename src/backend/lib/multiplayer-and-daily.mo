import List "mo:core/List";
import Map "mo:core/Map";
import Array "mo:core/Array";
import Time "mo:core/Time";
import Text "mo:core/Text";
import Nat "mo:core/Nat";
import Iter "mo:core/Iter";
import Runtime "mo:core/Runtime";
import Types "../types/multiplayer-and-daily";
import Order "mo:core/Order";

module {
  public type GameRoom = Types.GameRoom;
  public type PlayerState = Types.PlayerState;
  public type PlayerStateView = Types.PlayerStateView;
  public type GameStateView = Types.GameStateView;
  public type MatchmakingEntry = Types.MatchmakingEntry;
  public type DailyResult = Types.DailyResult;

  // ── Helpers ───────────────────────────────────────────────────────────────

  func pseudoRand(seed : Nat, mod : Nat) : Nat {
    ((seed * 6364136223846793005 + 1442695040888963407) % 4294967296) % mod;
  };

  // Generate `count` unique coin squares in [1,100] avoiding `occupied`.
  public func spawnCoins(seed : Nat, count : Nat, occupied : [Nat]) : [Nat] {
    var coins : [Nat] = [];
    var attempts = 0;
    var s = seed;
    label outer while (coins.size() < count and attempts < 300) {
      attempts += 1;
      s := pseudoRand(s + attempts, 4294967296);
      let sq = (s % 100) + 1;
      let inCoins = coins.find(func(c : Nat) : Bool { c == sq }) != null;
      let inOcc   = occupied.find(func(o : Nat) : Bool { o == sq }) != null;
      if (not inCoins and not inOcc) {
        coins := coins.concat([sq]);
      };
    };
    coins;
  };

  func toView(ps : PlayerState) : PlayerStateView {
    { playerId = ps.playerId; playerName = ps.playerName; position = ps.position; coins = ps.coins };
  };

  public func roomToView(room : GameRoom) : GameStateView {
    {
      roomId      = room.roomId;
      player1     = switch (room.player1) { case (?p) ?toView(p); case null null };
      player2     = switch (room.player2) { case (?p) ?toView(p); case null null };
      currentTurn = room.currentTurn;
      coinSquares = room.coinSquares;
      status      = room.status;
      winner      = room.winner;
    };
  };

  func snakeLadderDest(pos : Nat) : Nat {
    switch pos {
      case 4  { 98 };
      case 9  { 78 };
      case 20 { 82 };
      case 28 { 76 };
      case 40 { 59 };
      case 51 { 67 };
      case 63 { 81 };
      case 71 { 91 };
      case 17 { 7  };
      case 54 { 34 };
      case 62 { 19 };
      case 64 { 60 };
      case 87 { 36 };
      case 93 { 73 };
      case 95 { 75 };
      case 99 { 78 };
      case _  { pos };
    };
  };

  public func applyMove(currentPos : Nat, roll : Nat) : Nat {
    let raw = currentPos + roll;
    if (raw >= 100) { return 100 };
    snakeLadderDest(raw);
  };

  // ── Room management ───────────────────────────────────────────────────────

  public func generateRoomId(seed1 : Nat, seed2 : Nat) : Text {
    let chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let charArr = chars.toArray();
    let len = charArr.size();
    var id = "";
    var s = seed1 + seed2 + 1;
    var i = 0;
    while (i < 6) {
      s := pseudoRand(s + i, 4294967296);
      let idx = s % len;
      id := id # Text.fromChar(charArr[idx]);
      i += 1;
    };
    id;
  };

  public func createRoom(
    rooms : Map.Map<Text, GameRoom>,
    roomId : Text,
    playerId : Text,
    playerName : Text,
  ) {
    let now = Time.now();
    let seed = (roomId.size() + (if (now > 0) { now.toNat() % 9999 } else { 1 }));
    let p1 : PlayerState = {
      playerId; playerName; var position = 1; var coins = 0;
    };
    let initialCoins = spawnCoins(seed, 3, [1]);
    let room : GameRoom = {
      roomId;
      var player1 = ?p1;
      var player2 = null;
      var currentTurn = #player1;
      var coinSquares = initialCoins;
      var status = #waiting;
      var winner = null;
      createdAt = now;
    };
    rooms.add(roomId, room);
  };

  public func joinRoom(
    rooms : Map.Map<Text, GameRoom>,
    roomId : Text,
    playerId : Text,
    playerName : Text,
  ) : { #ok : GameStateView; #notFound; #full; #alreadyActive } {
    switch (rooms.get(roomId)) {
      case null { #notFound };
      case (?room) {
        switch (room.status) {
          case (#waiting) {
            switch (room.player2) {
              case (?_) { #full };
              case null {
                let p2 : PlayerState = {
                  playerId; playerName; var position = 1; var coins = 0;
                };
                room.player2 := ?p2;
                room.status  := #active;
                #ok(roomToView(room));
              };
            };
          };
          case _ { #alreadyActive };
        };
      };
    };
  };

  public func submitMove(
    rooms : Map.Map<Text, GameRoom>,
    roomId : Text,
    playerId : Text,
    diceRoll : Nat,
  ) : { #ok : GameStateView; #notFound; #notYourTurn; #invalidRoll; #notActive } {
    if (diceRoll < 1 or diceRoll > 6) { return #invalidRoll };
    switch (rooms.get(roomId)) {
      case null { #notFound };
      case (?room) {
        switch (room.status) {
          case (#active) {
            let isP1 = switch (room.player1) { case (?p) p.playerId == playerId; case null false };
            let isP2 = switch (room.player2) { case (?p) p.playerId == playerId; case null false };
            let correctTurn = switch (room.currentTurn) {
              case (#player1) isP1;
              case (#player2) isP2;
            };
            if (not correctTurn) { return #notYourTurn };

            let player = switch (room.currentTurn) {
              case (#player1) switch (room.player1) { case (?p) p; case null Runtime.trap("p1 missing") };
              case (#player2) switch (room.player2) { case (?p) p; case null Runtime.trap("p2 missing") };
            };

            let newPos = applyMove(player.position, diceRoll);
            player.position := newPos;

            // Coin collection
            let coinIdx = room.coinSquares.findIndex(func(sq : Nat) : Bool { sq == newPos });
            switch (coinIdx) {
              case (?_) {
                player.coins := player.coins + 1;
                let remaining = room.coinSquares.filter(func(sq : Nat) : Bool { sq != newPos });
                let p1pos = switch (room.player1) { case (?p) p.position; case null 0 };
                let p2pos = switch (room.player2) { case (?p) p.position; case null 0 };
                let occupied = [p1pos, p2pos];
                let spawnCount = (Nat.rem(diceRoll, 3)) + 1;
                let seed = newPos + diceRoll + remaining.size();
                let newCoins = spawnCoins(seed, spawnCount, remaining.concat(occupied));
                room.coinSquares := remaining.concat(newCoins);
              };
              case null {};
            };

            if (newPos >= 100) {
              room.winner := ?playerId;
              room.status := #finished;
            } else {
              room.currentTurn := switch (room.currentTurn) {
                case (#player1) #player2;
                case (#player2) #player1;
              };
            };

            #ok(roomToView(room));
          };
          case _ { #notActive };
        };
      };
    };
  };

  public func getGameState(
    rooms : Map.Map<Text, GameRoom>,
    roomId : Text,
  ) : ?GameStateView {
    switch (rooms.get(roomId)) {
      case null null;
      case (?room) ?roomToView(room);
    };
  };

  // ── Matchmaking ───────────────────────────────────────────────────────────

  public func joinMatchmaking(
    queue : List.List<MatchmakingEntry>,
    rooms : Map.Map<Text, GameRoom>,
    playerId : Text,
    playerName : Text,
  ) : { #waiting; #matched : Text } {
    // If already in queue, return existing status
    switch (queue.find(func(e : MatchmakingEntry) : Bool { e.playerId == playerId })) {
      case (?entry) {
        switch (entry.matchedRoomId) {
          case (?rid) { return #matched(rid) };
          case null   { return #waiting };
        };
      };
      case null {};
    };

    let entry : MatchmakingEntry = {
      playerId; playerName; enqueuedAt = Time.now(); var matchedRoomId = null;
    };
    queue.add(entry);

    // Try to match with another waiting player
    let opponent = queue.find(func(e : MatchmakingEntry) : Bool {
      e.playerId != playerId and e.matchedRoomId == null
    });
    switch (opponent) {
      case null { #waiting };
      case (?opp) {
        let now = Time.now();
        let seed1 = playerId.size() + (if (now > 0) { now.toNat() % 99999 } else { 1 });
        let seed2 = opp.playerId.size() + 1;
        let roomId = generateRoomId(seed1, seed2);
        createRoom(rooms, roomId, playerId, playerName);
        let _ = joinRoom(rooms, roomId, opp.playerId, opp.playerName);
        queue.mapInPlace(func(e : MatchmakingEntry) : MatchmakingEntry {
          if (e.playerId == playerId or e.playerId == opp.playerId) {
            e.matchedRoomId := ?roomId;
          };
          e;
        });
        #matched(roomId);
      };
    };
  };

  public func pollMatchmaking(
    queue : List.List<MatchmakingEntry>,
    playerId : Text,
  ) : ?Text {
    switch (queue.find(func(e : MatchmakingEntry) : Bool { e.playerId == playerId })) {
      case null null;
      case (?entry) entry.matchedRoomId;
    };
  };

  // ── Daily Challenge ───────────────────────────────────────────────────────

  public func checkDailyAttempt(
    dailyResults : List.List<DailyResult>,
    playerName : Text,
    date : Text,
  ) : Bool {
    dailyResults.any(func(r : DailyResult) : Bool {
      r.playerName == playerName and r.date == date
    });
  };

  public func submitDailyResult(
    dailyResults : List.List<DailyResult>,
    playerName : Text,
    moves : Nat,
    coinsCollected : Nat,
    date : Text,
  ) : { #ok; #alreadySubmitted } {
    if (checkDailyAttempt(dailyResults, playerName, date)) {
      return #alreadySubmitted;
    };
    let result : DailyResult = {
      playerName; moves; coinsCollected; date; submittedAt = Time.now();
    };
    dailyResults.add(result);
    #ok;
  };

  public func getDailyTop10(
    dailyResults : List.List<DailyResult>,
    date : Text,
  ) : [DailyResult] {
    let forDay = dailyResults.filter(func(r : DailyResult) : Bool { r.date == date });
    let sorted = forDay.sort(func(a : DailyResult, b : DailyResult) : Order.Order {
      if (a.moves < b.moves) { #less }
      else if (a.moves > b.moves) { #greater }
      else if (a.coinsCollected > b.coinsCollected) { #less }
      else if (a.coinsCollected < b.coinsCollected) { #greater }
      else { #equal };
    });
    let arr = sorted.toArray();
    if (arr.size() <= 10) { arr } else { arr.sliceToArray(0, 10) };
  };
};
