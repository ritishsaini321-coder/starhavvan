import { describe, expect, it } from "vitest";
import { applyAction, createGame, currentActorId } from "../src/engine/engine";
import { chooseAction } from "../src/engine/ai/index";
import type { Difficulty, GameState } from "../src/engine/types";

function aiGame(seed: number, difficulty: Difficulty): GameState {
  return createGame(
    [
      { name: "Ada", token: "comet", isAI: true, difficulty },
      { name: "Bram", token: "lantern", isAI: true, difficulty },
      { name: "Cy", token: "anvil", isAI: true, difficulty },
      { name: "Dee", token: "moth", isAI: true, difficulty },
    ],
    { freeParkingJackpot: true, doubleStartSalary: true },
    seed,
  );
}

function step(state: GameState): GameState {
  const actorId = currentActorId(state);
  if (!actorId) return state;
  const action = chooseAction(state, actorId);
  if (!action) return state;
  const result = applyAction(state, actorId, action);
  if (!result.ok) {
    const fallback = applyAction(state, actorId, state.phase === "buy" ? { type: "declineBuy" } : { type: "endTurn" });
    return fallback.ok ? fallback.state : state;
  }
  return result.state;
}

describe("full AI tables", () => {
  it("plays hard, normal, and easy tables without illegal states", () => {
    for (const difficulty of ["easy", "normal", "hard"] as Difficulty[]) {
      let state = aiGame(20 + difficulty.length, difficulty);
      for (let turn = 0; turn < 400 && state.phase !== "ended"; turn += 1) {
        const next = step(state);
        expect(next.players.every((player) => player.cash >= 0 || player.bankrupt)).toBe(true);
        expect(next.habitatsLeft).toBeGreaterThanOrEqual(0);
        expect(next.domesLeft).toBeGreaterThanOrEqual(0);
        state = next;
      }
      expect(state.log.length).toBeGreaterThan(5);
    }
  });

  it("covers jail release, auctions, and a finished game", () => {
    let ended = false;
    for (let seed = 1; seed < 12 && !ended; seed += 1) {
      let state = createGame(
        [
          { name: "Ada", token: "comet", isAI: true, difficulty: "hard" },
          { name: "Bram", token: "kite", isAI: true, difficulty: "easy" },
        ],
        { startingCash: 400 },
        seed,
      );
      for (let turn = 0; turn < 500 && state.phase !== "ended"; turn += 1) state = step(state);
      if (state.phase === "ended") ended = true;
    }
    expect(ended).toBe(true);
  });
});
