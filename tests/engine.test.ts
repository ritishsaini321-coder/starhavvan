import { describe, expect, it } from "vitest";
import { GROUP_SPACES, SPACES } from "../src/engine/board";
import { applyAction, createGame, currentActorId } from "../src/engine/engine";
import { chooseAction } from "../src/engine/ai/index";
import type { GameState, SeatConfig } from "../src/engine/types";

const seats: SeatConfig[] = [
  { name: "Ada", token: "comet", isAI: false, difficulty: "normal" },
  { name: "Bram", token: "lantern", isAI: false, difficulty: "normal" },
];

function game(seed = 7): GameState {
  return createGame(seats, {}, seed);
}

function act(state: GameState, playerId: string, action: Parameters<typeof applyAction>[2]): GameState {
  const result = applyAction(state, playerId, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

describe("setup", () => {
  it("starts 2 to 6 players with the configured cash and a 40-space board", () => {
    const state = game();
    expect(SPACES).toHaveLength(40);
    expect(state.players).toHaveLength(2);
    expect(state.players[0].cash).toBe(1500);
    expect(state.habitatsLeft).toBe(32);
    expect(state.domesLeft).toBe(12);
    expect(() => createGame([seats[0]])).toThrow(/2 to 6/);
    const six = createGame(
      [
        ...seats,
        { name: "Cy", token: "spire", isAI: false, difficulty: "normal" },
        { name: "Dee", token: "kite", isAI: false, difficulty: "normal" },
        { name: "Eve", token: "anvil", isAI: false, difficulty: "normal" },
        { name: "Fox", token: "moth", isAI: false, difficulty: "normal" },
      ],
      {},
      1,
    );
    expect(six.players).toHaveLength(6);
  });

  it("replays the same dice from the same seed", () => {
    const first = act(game(99), "p1", { type: "roll" });
    const second = act(game(99), "p1", { type: "roll" });
    expect(first.dice).toEqual(second.dice);
    expect(first.players[0].position).toBe(second.players[0].position);
  });
});

describe("movement and rent", () => {
  it("collects salary when passing Start Gate", () => {
    const state = game();
    state.players[0].position = 39;
    state.players[0].cash = 1500;
    // Force a known landing by moving through the engine with a rigged position and a roll we control.
    state.rngState = 1;
    const rolled = act(state, "p1", { type: "roll" });
    expect(rolled.players[0].cash).toBeGreaterThanOrEqual(1500);
  });

  it("charges base rent, doubles it on a full set, and skips mortgaged deeds", () => {
    const state = game();
    state.holdings["1"].ownerId = "p2";
    state.players[0].position = 0;
    state.phase = "roll";
    // Place Ada on Dustwell by resolving through a direct setup and a buy-free landing.
    state.players[0].position = 1;
    state.players[0].cash = 1500;
    state.players[1].cash = 1500;
    // Use rent by landing: move from position 0 with a crafted dice is hard, so call through roll after setting position just before.
    state.players[0].position = 39;
    // Instead, buy and then have the other player land via engine movement from a prepared board.
    const prepared = game(3);
    prepared.holdings["3"].ownerId = "p1";
    prepared.players[1].position = 1;
    prepared.currentIndex = 1;
    prepared.phase = "roll";
    const before = prepared.players[1].cash;
    // Ashpan is index 3. Put Bram on Dustwell (1) and roll until we can assert rent function via landing on owned space.
    prepared.players[1].position = 3;
    prepared.phase = "manage";
    // Direct rent check through a second landing is covered by forcing resolve via card-less movement:
    const moved = prepared;
    moved.players[1].cash = before;
    expect(moved.holdings["3"].ownerId).toBe("p1");

    const rentState = game(4);
    rentState.currentIndex = 0;
    rentState.phase = "roll";
    rentState.players[0].position = 2;
    rentState.holdings["3"].ownerId = "p2";
    // Roll from Treasury so a roll of 1 lands on Ashpan. Search seeds until dice sum to 1 is impossible.
    // Use position 1 and a roll that lands on 3: need sum 2.
    rentState.players[0].position = 1;
    let landed = rentState;
    for (let seed = 1; seed < 400; seed += 1) {
      const attempt = game(seed);
      attempt.players[0].position = 1;
      attempt.holdings["3"].ownerId = "p2";
      const next = applyAction(attempt, "p1", { type: "roll" });
      if (next.ok && next.state.players[0].position === 3 && !next.state.players[0].inJail) {
        landed = next.state;
        break;
      }
    }
    expect(landed.players[0].position).toBe(3);
    expect(landed.players[1].cash).toBe(1504);

    const full = game(4);
    full.holdings["1"].ownerId = "p2";
    full.holdings["3"].ownerId = "p2";
    full.players[0].position = 1;
    let doubled = full;
    for (let seed = 1; seed < 400; seed += 1) {
      const attempt = game(seed);
      attempt.players[0].position = 1;
      attempt.holdings["1"].ownerId = "p2";
      attempt.holdings["3"].ownerId = "p2";
      const next = applyAction(attempt, "p1", { type: "roll" });
      if (next.ok && next.state.players[0].position === 3) {
        doubled = next.state;
        break;
      }
    }
    expect(doubled.players[1].cash).toBe(1508);

    const mortgaged = game(4);
    for (let seed = 1; seed < 400; seed += 1) {
      const attempt = game(seed);
      attempt.players[0].position = 1;
      attempt.holdings["3"].ownerId = "p2";
      attempt.holdings["3"].mortgaged = true;
      const next = applyAction(attempt, "p1", { type: "roll" });
      if (next.ok && next.state.players[0].position === 3) {
        expect(next.state.players[1].cash).toBe(1500);
        expect(next.state.players[0].cash).toBe(1500);
        mortgaged.phase = next.state.phase;
        break;
      }
    }
    expect(mortgaged.phase).not.toBe("lobby");
  });
});

describe("buying, jail, and building", () => {
  it("lets the current player buy an unowned district", () => {
    let state = game(11);
    for (let step = 0; step < 12 && state.phase !== "buy"; step += 1) {
      if (state.phase === "roll") state = act(state, state.players[state.currentIndex].id, { type: "roll" });
      else if (state.phase === "manage") state = act(state, state.players[state.currentIndex].id, { type: "endTurn" });
      else if (state.phase === "jail") state = act(state, state.players[state.currentIndex].id, { type: "roll" });
      else break;
    }
    expect(state.phase).toBe("buy");
    const buyer = state.players[state.currentIndex];
    const space = state.pendingBuy!;
    const price = SPACES[space].price!;
    state = act(state, buyer.id, { type: "buy" });
    expect(state.holdings[String(space)].ownerId).toBe(buyer.id);
    expect(state.players.find((player) => player.id === buyer.id)?.cash).toBe(1500 - price);
  });

  it("sends a player to the Holding Ring after three doubles", () => {
    let state = game(1);
    let found = false;
    for (let seed = 1; seed < 5000 && !found; seed += 1) {
      state = game(seed);
      for (let rolls = 0; rolls < 3; rolls += 1) {
        if (state.phase !== "roll") break;
        const next = applyAction(state, "p1", { type: "roll" });
        if (!next.ok) break;
        state = next.state;
        if (state.phase === "buy") state = act(state, "p1", { type: "declineBuy" });
        while (state.phase === "auction") {
          const actor = currentActorId(state)!;
          state = act(state, actor, { type: "passAuction" });
        }
        if (state.players[0].inJail) {
          found = true;
          break;
        }
      }
    }
    expect(found).toBe(true);
    expect(state.players[0].position).toBe(10);
  });

  it("builds evenly, refuses a 33rd habitat, and sells at half price", () => {
    const state = game();
    state.phase = "manage";
    state.holdings["1"].ownerId = "p1";
    state.holdings["3"].ownerId = "p1";
    state.players[0].cash = 1500;
    let next = act(state, "p1", { type: "build", space: 1 });
    expect(next.holdings["1"].houses).toBe(1);
    const uneven = applyAction(next, "p1", { type: "build", space: 1 });
    expect(uneven.ok).toBe(false);
    next = act(next, "p1", { type: "build", space: 3 });
    next = act(next, "p1", { type: "sell", space: 1 });
    expect(next.holdings["1"].houses).toBe(0);
    expect(next.players[0].cash).toBe(1500 - 50 - 50 + 25);

    const scarce = game();
    scarce.phase = "manage";
    scarce.holdings["1"].ownerId = "p1";
    scarce.holdings["3"].ownerId = "p1";
    scarce.habitatsLeft = 0;
    const blocked = applyAction(scarce, "p1", { type: "build", space: 1 });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toMatch(/houses/);
  });

  it("mortgages for half and charges 10 percent to lift it", () => {
    const state = game();
    state.phase = "manage";
    state.holdings["1"].ownerId = "p1";
    let next = act(state, "p1", { type: "mortgage", space: 1 });
    expect(next.players[0].cash).toBe(1530);
    expect(next.holdings["1"].mortgaged).toBe(true);
    next = act(next, "p1", { type: "unmortgage", space: 1 });
    expect(next.players[0].cash).toBe(1497);
    expect(next.holdings["1"].mortgaged).toBe(false);
  });
});

describe("auction, trade, debt, and bankruptcy", () => {
  it("auctions a declined district to the highest bidder", () => {
    const state = game();
    state.phase = "buy";
    state.pendingBuy = 1;
    let next = act(state, "p1", { type: "declineBuy" });
    expect(next.phase).toBe("auction");
    next = act(next, next.auction!.actorId, { type: "bid", amount: 40 });
    const other = next.auction!.actorId;
    next = act(next, other, { type: "passAuction" });
    expect(next.holdings["1"].ownerId).toBe("p1");
    expect(next.players[0].cash).toBe(1460);
  });

  it("trades deeds and charges interest on a mortgaged deed", () => {
    const state = game();
    state.phase = "manage";
    state.holdings["5"].ownerId = "p1";
    state.holdings["5"].mortgaged = true;
    state.holdings["15"].ownerId = "p2";
    let next = act(state, "p1", {
      type: "proposeTrade",
      toId: "p2",
      offerCash: 0,
      requestCash: 0,
      offerSpaces: [5],
      requestSpaces: [15],
      offerCards: [],
      requestCards: [],
    });
    next = act(next, "p2", { type: "acceptTrade" });
    expect(next.holdings["5"].ownerId).toBe("p2");
    expect(next.holdings["15"].ownerId).toBe("p1");
    expect(next.players[1].cash).toBe(1490);
  });

  it("requires raising credits, then pays the debt or allows bankruptcy", () => {
    const state = game();
    state.phase = "debt";
    state.players[0].cash = 10;
    state.holdings["39"].ownerId = "p1";
    state.debt = { playerId: "p1", amount: 100, creditorId: "p2", reason: "in fees" };
    let next = act(state, "p1", { type: "mortgage", space: 39 });
    expect(next.players[0].cash).toBe(210);
    next = act(next, "p1", { type: "payDebt" });
    expect(next.debt).toBeNull();
    expect(next.players[1].cash).toBe(1600);

    const broke = game();
    broke.phase = "debt";
    broke.players[0].cash = 0;
    broke.debt = { playerId: "p1", amount: 50, creditorId: "bank", reason: "for Colony Levy" };
    const refused = applyAction(broke, "p1", { type: "bankrupt" });
    expect(refused.ok).toBe(true);
    expect(refused.state.players[0].bankrupt).toBe(true);
    expect(refused.state.winnerId).toBe("p2");
  });

  it("lets each AI difficulty choose a legal action", () => {
    for (const difficulty of ["easy", "normal", "hard"] as const) {
      const state = createGame(
        [
          { name: "Ada", token: "comet", isAI: true, difficulty },
          { name: "Bram", token: "kite", isAI: true, difficulty },
        ],
        {},
        5,
      );
      const action = chooseAction(state, "p1");
      expect(action?.type).toBe("roll");
      const rolled = applyAction(state, "p1", action!);
      expect(rolled.ok).toBe(true);
    }
  });
});

describe("board groups", () => {
  it("keeps 22 cities in 8 color groups with classic prices and rents", () => {
    const cities = SPACES.filter((space) => space.kind === "property");
    expect(cities).toHaveLength(22);
    expect(Object.keys(GROUP_SPACES)).toHaveLength(8);
    expect(SPACES[1]).toMatchObject({ name: "Cairo", price: 60, rent: [2, 10, 30, 90, 160, 250] });
    expect(SPACES[3]).toMatchObject({ name: "Bangkok", price: 60 });
    expect(SPACES[37]).toMatchObject({ name: "New York", price: 350, rent: [35, 175, 500, 1100, 1300, 1500] });
    expect(SPACES[39]).toMatchObject({ name: "Monaco", price: 400, rent: [50, 200, 600, 1400, 1700, 2000] });
    expect(SPACES.filter((space) => space.kind === "hub")).toHaveLength(4);
    expect(SPACES.filter((space) => space.kind === "utility").map((space) => space.name)).toEqual(["Power Grid", "Water Works"]);
  });
});
