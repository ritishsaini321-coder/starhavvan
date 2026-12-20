import { describe, expect, it } from "vitest";
import { applyAction, createGame } from "../src/engine/engine";
import { chooseAction } from "../src/engine/ai/index";
import type { GameState } from "../src/engine/types";

function table(seed = 3): GameState {
  return createGame(
    [
      { name: "Ada", token: "comet", isAI: false, difficulty: "hard" },
      { name: "Bram", token: "lantern", isAI: true, difficulty: "normal" },
      { name: "Cy", token: "spire", isAI: true, difficulty: "easy" },
    ],
    {},
    seed,
  );
}

function ok(state: GameState, playerId: string, action: Parameters<typeof applyAction>[2]) {
  const result = applyAction(state, playerId, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

describe("cards, jail, and houses", () => {
  it("draws fortune and treasury cards across many seeded turns", () => {
    let sawCard = false;
    for (let seed = 1; seed < 80 && !sawCard; seed += 1) {
      let state = table(seed);
      for (let step = 0; step < 30; step += 1) {
        const actor = state.players[state.currentIndex];
        if (state.phase === "ended") break;
        if (state.trade) state = ok(state, state.trade.toId, { type: "declineTrade" });
        else if (state.debt) {
          const action = chooseAction({ ...state, players: state.players.map((player) => ({ ...player, isAI: true })) }, state.debt.playerId);
          state = ok(state, state.debt.playerId, action ?? { type: "bankrupt" });
        } else if (state.auction) state = ok(state, state.auction.actorId, { type: "passAuction" });
        else if (state.phase === "buy") state = ok(state, actor.id, { type: "buy" });
        else if (state.phase === "jail") state = ok(state, actor.id, { type: "roll" });
        else if (state.phase === "roll" || (state.phase === "manage" && state.extraRoll)) state = ok(state, actor.id, { type: "roll" });
        else if (state.phase === "manage") state = ok(state, actor.id, { type: "endTurn" });
        if (state.lastCard) sawCard = true;
      }
    }
    expect(sawCard).toBe(true);
  });

  it("pays the holding fine and can use a release", () => {
    const state = table();
    state.phase = "jail";
    state.players[0].inJail = true;
    state.players[0].position = 10;
    let next = ok(state, "p1", { type: "payJail" });
    expect(next.players[0].inJail).toBe(false);
    expect(next.players[0].cash).toBe(1450);
    expect(next.phase).toBe("roll");

    const held = table();
    held.phase = "jail";
    held.players[0].inJail = true;
    held.players[0].jailCards = ["fortune"];
    next = ok(held, "p1", { type: "useRelease" });
    expect(next.players[0].jailCards).toHaveLength(0);
  });

  it("builds a dome when the set already has four habitats", () => {
    const state = table();
    state.phase = "manage";
    state.holdings["1"].ownerId = "p1";
    state.holdings["3"].ownerId = "p1";
    state.holdings["1"].houses = 4;
    state.holdings["3"].houses = 4;
    state.habitatsLeft = 24;
    const next = ok(state, "p1", { type: "build", space: 1 });
    expect(next.holdings["1"].houses).toBe(5);
    expect(next.domesLeft).toBe(11);
    expect(next.habitatsLeft).toBe(28);
  });

  it("applies house-rule settings", () => {
    const state = createGame(
      [
        { name: "Ada", token: "comet", isAI: false, difficulty: "normal" },
        { name: "Bram", token: "lantern", isAI: false, difficulty: "normal" },
      ],
      { startingCash: 900, auctions: false, freeParkingJackpot: true, doubleStartSalary: true },
      2,
    );
    expect(state.players[0].cash).toBe(900);
    state.phase = "buy";
    state.pendingBuy = 1;
    const left = ok(state, "p1", { type: "declineBuy" });
    expect(left.holdings["1"].ownerId).toBeNull();
    expect(left.auction).toBeNull();
  });

  it("rejects illegal actions and lets AI answer a trade", () => {
    const state = table();
    expect(applyAction(state, "p2", { type: "roll" }).ok).toBe(false);
    state.phase = "manage";
    state.holdings["15"].ownerId = "p2";
    const offered = ok(state, "p1", {
      type: "proposeTrade",
      toId: "p2",
      offerCash: 400,
      requestCash: 0,
      offerSpaces: [],
      requestSpaces: [15],
      offerCards: [],
      requestCards: [],
    });
    const reply = chooseAction(offered, "p2");
    expect(reply?.type === "acceptTrade" || reply?.type === "declineTrade").toBe(true);
  });
});
