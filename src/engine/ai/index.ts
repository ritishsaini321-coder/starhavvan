import { GROUP_SPACES, SPACES, isOwnable } from "../board";
import { canBuild, ownsFullSet, raiseCapacity } from "../engine";
import type { Action, Difficulty, GameState, Player } from "../types";

export interface Strategy {
  difficulty: Difficulty;
  choose(state: GameState, playerId: string): Action | null;
}

function me(state: GameState, playerId: string): Player {
  return state.players.find((player) => player.id === playerId)!;
}

function reserve(difficulty: Difficulty): number {
  if (difficulty === "easy") return 80;
  if (difficulty === "normal") return 180;
  return 280;
}

function deedValue(state: GameState, playerId: string, space: number): number {
  const def = SPACES[space];
  const price = def.price ?? 0;
  if (!def.group) return price;
  const owned = GROUP_SPACES[def.group].filter((index) => state.holdings[String(index)]?.ownerId === playerId).length;
  const size = GROUP_SPACES[def.group].length;
  const completes = owned === size - 1;
  return price + (completes ? 160 : owned > 0 ? 40 : 0);
}

function buyDecision(state: GameState, player: Player, difficulty: Difficulty): Action {
  const space = state.pendingBuy;
  if (space === null) return { type: "declineBuy" };
  const price = SPACES[space].price ?? 0;
  const value = deedValue(state, player.id, space);
  const keep = player.cash - price;
  if (difficulty === "easy") return player.cash >= price && keep >= 40 ? { type: "buy" } : { type: "declineBuy" };
  if (keep >= reserve(difficulty) || value > price + 80) return player.cash >= price ? { type: "buy" } : { type: "declineBuy" };
  return state.settings.auctions ? { type: "declineBuy" } : player.cash >= price ? { type: "buy" } : { type: "declineBuy" };
}

function bidDecision(state: GameState, player: Player, difficulty: Difficulty): Action {
  const auction = state.auction;
  if (!auction) return { type: "passAuction" };
  const value = deedValue(state, player.id, auction.space);
  const capRatio = difficulty === "easy" ? 0.7 : difficulty === "normal" ? 1 : 1.15;
  const cap = Math.min(player.cash - (difficulty === "hard" ? 120 : 40), Math.floor(value * capRatio));
  const next = auction.highBid + (difficulty === "easy" ? 10 : 20);
  if (next <= cap && next <= player.cash) return { type: "bid", amount: next };
  return { type: "passAuction" };
}

function buildDecision(state: GameState, player: Player, difficulty: Difficulty): Action | null {
  if (difficulty === "easy" && player.cash < 400) return null;
  const options = SPACES.filter((space) => canBuild(state, player, space.index) === null);
  if (options.length === 0) return null;
  const ranked = [...options].sort((a, b) => {
    const rentA = a.rent?.[Math.min(5, (state.holdings[String(a.index)]?.houses ?? 0) + 1)] ?? 0;
    const rentB = b.rent?.[Math.min(5, (state.holdings[String(b.index)]?.houses ?? 0) + 1)] ?? 0;
    const roiA = rentA / (a.houseCost ?? 1);
    const roiB = rentB / (b.houseCost ?? 1);
    return difficulty === "hard" ? roiB - roiA : (b.price ?? 0) - (a.price ?? 0);
  });
  const pick = ranked[0];
  const cost = pick.houseCost ?? 0;
  if (player.cash - cost < reserve(difficulty)) return null;
  return { type: "build", space: pick.index };
}

function raiseDecision(state: GameState, player: Player): Action | null {
  const owned = Object.entries(state.holdings)
    .filter(([, item]) => item.ownerId === player.id)
    .map(([space]) => Number(space));
  const sellable = owned.find((space) => (state.holdings[String(space)]?.houses ?? 0) > 0);
  if (sellable !== undefined) return { type: "sell", space: sellable };
  const mortgageable = owned.find((space) => {
    const item = state.holdings[String(space)];
    const def = SPACES[space];
    if (!item || item.mortgaged || item.houses > 0) return false;
    if (def.group && GROUP_SPACES[def.group].some((index) => (state.holdings[String(index)]?.houses ?? 0) > 0)) return false;
    return true;
  });
  if (mortgageable !== undefined) return { type: "mortgage", space: mortgageable };
  return null;
}

function tradeDecision(state: GameState, player: Player, difficulty: Difficulty): Action | null {
  if (difficulty === "easy" || state.trade) return null;
  if (difficulty === "normal" && player.cash < 500) return null;
  for (const other of state.players) {
    if (other.id === player.id || other.bankrupt) continue;
    for (const space of SPACES) {
      if (!space.group || !isOwnable(space.index)) continue;
      const group = GROUP_SPACES[space.group];
      const mine = group.filter((index) => state.holdings[String(index)]?.ownerId === player.id);
      const theirs = group.filter((index) => state.holdings[String(index)]?.ownerId === other.id);
      if (mine.length === group.length - 1 && theirs.length === 1) {
        const want = theirs[0];
        if (group.some((index) => (state.holdings[String(index)]?.houses ?? 0) > 0)) continue;
        const offerCash = Math.min(player.cash - reserve(difficulty), (SPACES[want].price ?? 0) + (difficulty === "hard" ? 80 : 20));
        if (offerCash < (SPACES[want].price ?? 0)) continue;
        return {
          type: "proposeTrade",
          toId: other.id,
          offerCash,
          requestCash: 0,
          offerSpaces: [],
          requestSpaces: [want],
          offerCards: [],
          requestCards: [],
        };
      }
    }
  }
  return null;
}

function respondTrade(state: GameState, player: Player, difficulty: Difficulty): Action {
  const trade = state.trade;
  if (!trade) return { type: "declineTrade" };
  const gain = trade.offerCash - trade.requestCash;
  const incoming = trade.offerSpaces.reduce((sum, space) => sum + deedValue(state, player.id, space), 0);
  const outgoing = trade.requestSpaces.reduce((sum, space) => sum + deedValue(state, player.id, space), 0);
  const breaksSet = trade.requestSpaces.some((space) => ownsFullSet(state, player.id, space));
  if (breaksSet && difficulty !== "easy") return { type: "declineTrade" };
  const score = gain + incoming - outgoing;
  if (difficulty === "easy") return score >= -40 ? { type: "acceptTrade" } : { type: "declineTrade" };
  if (difficulty === "hard") return score >= 40 ? { type: "acceptTrade" } : { type: "declineTrade" };
  return score >= 0 ? { type: "acceptTrade" } : { type: "declineTrade" };
}

function choose(state: GameState, playerId: string, difficulty: Difficulty): Action | null {
  const player = me(state, playerId);
  if (state.trade?.toId === playerId) return respondTrade(state, player, difficulty);
  if (state.debt?.playerId === playerId) {
    if (player.cash >= state.debt.amount) return { type: "payDebt" };
    const raise = raiseDecision(state, player);
    if (raise) return raise;
    if (raiseCapacity(state, player) < state.debt.amount) return { type: "bankrupt" };
    return { type: "bankrupt" };
  }
  if (state.auction?.actorId === playerId) return bidDecision(state, player, difficulty);
  if (state.players[state.currentIndex]?.id !== playerId) return null;
  if (state.phase === "jail") {
    if (player.jailCards.length > 0) return { type: "useRelease" };
    if (player.cash >= 50 && (difficulty === "easy" || player.cash > 350 || player.jailTurns >= 2)) return { type: "payJail" };
    return { type: "roll" };
  }
  if (state.phase === "buy") return buyDecision(state, player, difficulty);
  if (state.phase === "roll") return { type: "roll" };
  if (state.phase === "manage") {
    const build = buildDecision(state, player, difficulty);
    if (build) return build;
    const trade = tradeDecision(state, player, difficulty);
    if (trade) return trade;
    if (state.extraRoll) return { type: "roll" };
    return { type: "endTurn" };
  }
  return null;
}

export const STRATEGIES: Record<Difficulty, Strategy> = {
  easy: { difficulty: "easy", choose: (state, playerId) => choose(state, playerId, "easy") },
  normal: { difficulty: "normal", choose: (state, playerId) => choose(state, playerId, "normal") },
  hard: { difficulty: "hard", choose: (state, playerId) => choose(state, playerId, "hard") },
};

export function chooseAction(state: GameState, playerId: string): Action | null {
  const player = state.players.find((item) => item.id === playerId);
  if (!player?.isAI) return null;
  return STRATEGIES[player.difficulty].choose(state, playerId);
}
