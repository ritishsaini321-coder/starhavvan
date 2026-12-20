import {
  DOME_LIMIT,
  GROUP_SPACES,
  HABITAT_LIMIT,
  HUB_RENT,
  HUBS,
  JAIL_FINE,
  JAIL_INDEX,
  SPACES,
  START_SALARY,
  UTILITIES,
  credits,
  isOwnable,
} from "./board";
import { cardById, FORTUNE_CARDS, TREASURY_CARDS } from "./cards";
import { rollDie, shuffle } from "./rng";
import {
  DEFAULT_SETTINGS,
  type Action,
  type DeckName,
  type GameState,
  type Player,
  type SeatConfig,
  type Settings,
} from "./types";

export interface ActionResult {
  ok: boolean;
  state: GameState;
  error?: string;
}

function clone(state: GameState): GameState {
  return structuredClone(state);
}

function log(state: GameState, text: string) {
  state.log.push({ id: state.nextLogId, text });
  state.nextLogId += 1;
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

function playerById(state: GameState, id: string): Player {
  const player = state.players.find((item) => item.id === id);
  if (!player) throw new Error(`Unknown player ${id}`);
  return player;
}

function currentPlayer(state: GameState): Player {
  return state.players[state.currentIndex];
}

function solvent(state: GameState): Player[] {
  return state.players.filter((player) => !player.bankrupt);
}

function holding(state: GameState, space: number) {
  const key = String(space);
  if (!state.holdings[key]) state.holdings[key] = { ownerId: null, houses: 0, mortgaged: false };
  return state.holdings[key];
}

function ownedSpaces(state: GameState, playerId: string): number[] {
  return Object.entries(state.holdings)
    .filter(([, item]) => item.ownerId === playerId)
    .map(([space]) => Number(space));
}

function groupOf(space: number) {
  return SPACES[space]?.group;
}

function ownsFullSet(state: GameState, playerId: string, space: number): boolean {
  const group = groupOf(space);
  if (!group) return false;
  return GROUP_SPACES[group].every((index) => holding(state, index).ownerId === playerId);
}

function setHasMortgage(state: GameState, space: number): boolean {
  const group = groupOf(space);
  if (!group) return false;
  return GROUP_SPACES[group].some((index) => holding(state, index).mortgaged);
}

function buildingCounts(state: GameState, playerId: string) {
  let habitats = 0;
  let domes = 0;
  for (const space of ownedSpaces(state, playerId)) {
    const houses = holding(state, space).houses;
    if (houses === 5) domes += 1;
    else habitats += houses;
  }
  return { habitats, domes };
}

function interestOn(mortgage: number): number {
  return Math.ceil(mortgage * 0.1);
}

function nearest(from: number, spots: number[]): number {
  for (let step = 1; step <= 40; step += 1) {
    const index = (from + step) % 40;
    if (spots.includes(index)) return index;
  }
  return spots[0];
}

function fail(state: GameState, error: string): ActionResult {
  return { ok: false, state, error };
}

export function createGame(seats: SeatConfig[], settings: Partial<Settings> = {}, seed = 1): GameState {
  if (seats.length < 2 || seats.length > 4) {
    throw new Error("Starhaven needs 2 to 4 players.");
  }
  const merged: Settings = { ...DEFAULT_SETTINGS, ...settings };
  const state: GameState = {
    seed,
    rngState: seed >>> 0,
    settings: merged,
    players: seats.map((seat, index) => ({
      id: `p${index + 1}`,
      name: seat.name,
      token: seat.token,
      cash: merged.startingCash,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: [],
      bankrupt: false,
      isAI: seat.isAI,
      difficulty: seat.difficulty,
    })),
    currentIndex: 0,
    phase: "roll",
    dice: null,
    doublesInRow: 0,
    extraRoll: false,
    holdings: {},
    habitatsLeft: HABITAT_LIMIT,
    domesLeft: DOME_LIMIT,
    fortune: [],
    treasury: [],
    fortuneDiscard: [],
    treasuryDiscard: [],
    pendingBuy: null,
    auction: null,
    trade: null,
    debt: null,
    lastCard: null,
    lastMove: null,
    pendingJailMove: false,
    pendingSpeakerPay: 0,
    parkingPot: 0,
    winnerId: null,
    log: [],
    nextLogId: 1,
    nextTradeId: 1,
  };
  for (const space of SPACES) {
    if (isOwnable(space.index)) state.holdings[String(space.index)] = { ownerId: null, houses: 0, mortgaged: false };
  }
  state.fortune = shuffle(state, FORTUNE_CARDS.map((card) => card.id));
  state.treasury = shuffle(state, TREASURY_CARDS.map((card) => card.id));
  log(state, `The colony opens. Each player starts with ${credits(merged.startingCash)}.`);
  log(state, `${state.players[0].name} takes the first turn.`);
  return state;
}

function credit(state: GameState, player: Player, amount: number, reason: string) {
  player.cash += amount;
  log(state, `${player.name} collected ${credits(amount)} ${reason}.`);
}

function takeToBank(state: GameState, amount: number) {
  if (state.settings.freeParkingJackpot) state.parkingPot += amount;
}

/** Charge a player. If they cannot pay, the turn pauses in the debt phase. */
function charge(
  state: GameState,
  payer: Player,
  creditorId: string | "bank",
  amount: number,
  reason: string,
): boolean {
  if (amount <= 0) return true;
  if (payer.cash >= amount) {
    payer.cash -= amount;
    if (creditorId === "bank") takeToBank(state, amount);
    else playerById(state, creditorId).cash += amount;
    log(state, `${payer.name} paid ${credits(amount)} ${reason}.`);
    return true;
  }
  state.debt = { playerId: payer.id, amount, creditorId, reason };
  state.phase = "debt";
  log(state, `${payer.name} owes ${credits(amount)} ${reason} and must raise the credits.`);
  return false;
}

function settleDebt(state: GameState) {
  const debt = state.debt;
  if (!debt) return;
  const payer = playerById(state, debt.playerId);
  if (payer.cash < debt.amount) return;
  payer.cash -= debt.amount;
  if (debt.creditorId === "bank") takeToBank(state, debt.amount);
  else {
    const creditor = playerById(state, debt.creditorId);
    if (!creditor.bankrupt) creditor.cash += debt.amount;
  }
  log(state, `${payer.name} paid ${credits(debt.amount)} ${debt.reason}.`);
  state.debt = null;
  if (state.pendingSpeakerPay > 0) {
    const each = state.pendingSpeakerPay;
    state.pendingSpeakerPay = 0;
    for (const other of solvent(state)) {
      if (other.id !== payer.id) other.cash += each;
    }
  }
  resumeAfterPause(state);
}

function resumeAfterPause(state: GameState) {
  if (state.phase === "ended" || state.debt) return;
  if (state.pendingBuy !== null) {
    state.phase = "buy";
    return;
  }
  if (state.auction) {
    state.phase = "auction";
    return;
  }
  const player = currentPlayer(state);
  if (player.inJail) {
    state.extraRoll = false;
    state.phase = "manage";
    return;
  }
  state.phase = state.extraRoll ? "roll" : "manage";
}

function moveAlong(state: GameState, player: Player, steps: number, collectStart: boolean) {
  const path: number[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const next = (player.position + 1) % 40;
    player.position = next;
    path.push(next);
    if (next === 0 && collectStart) {
      const passedThrough = step < steps;
      const salary =
        !passedThrough && state.settings.doubleStartSalary ? START_SALARY * 2 : START_SALARY;
      credit(state, player, salary, passedThrough ? "for passing Start Gate" : "for landing on Start Gate");
    }
  }
  state.lastMove = { playerId: player.id, path };
  log(state, `${player.name} moved to ${SPACES[player.position].name}.`);
}

function sendToJail(state: GameState, player: Player, reason: string) {
  player.position = JAIL_INDEX;
  player.inJail = true;
  player.jailTurns = 0;
  state.extraRoll = false;
  state.doublesInRow = 0;
  state.lastMove = { playerId: player.id, path: [JAIL_INDEX] };
  log(state, `${player.name} ${reason}`);
}

function drawCard(state: GameState, deck: DeckName): number {
  const pile = deck === "fortune" ? state.fortune : state.treasury;
  const discard = deck === "fortune" ? state.fortuneDiscard : state.treasuryDiscard;
  if (pile.length === 0) {
    const reshuffled = shuffle(state, discard.splice(0, discard.length));
    pile.push(...reshuffled);
  }
  const id = pile.shift();
  if (id === undefined) throw new Error("Card deck is empty.");
  return id;
}

function returnRelease(state: GameState, deck: DeckName) {
  if (deck === "fortune") state.fortuneDiscard.push(6);
  else state.treasuryDiscard.push(4);
}

function applyCard(state: GameState, player: Player, deck: DeckName, id: number) {
  const card = cardById(deck, id);
  state.lastCard = { deck, text: card.text };
  log(state, `${player.name} drew ${deck === "fortune" ? "Fortune" : "Treasury"}: ${card.text}`);
  const effect = card.effect;
  if (effect.type !== "release") {
    if (deck === "fortune") state.fortuneDiscard.push(id);
    else state.treasuryDiscard.push(id);
  }

  if (effect.type === "start") {
    moveAlong(state, player, (40 - player.position) % 40 || 40, true);
    return;
  }
  if (effect.type === "goto") {
    const steps = (effect.space - player.position + 40) % 40;
    moveAlong(state, player, steps === 0 ? 40 : steps, true);
    resolveSpace(state, player);
    return;
  }
  if (effect.type === "nearestHub") {
    const dest = nearest(player.position, HUBS);
    const steps = (dest - player.position + 40) % 40;
    moveAlong(state, player, steps, true);
    resolveSpace(state, player, { hubDouble: true });
    return;
  }
  if (effect.type === "nearestUtility") {
    const dest = nearest(player.position, UTILITIES);
    const steps = (dest - player.position + 40) % 40;
    moveAlong(state, player, steps, true);
    const first = rollDie(state);
    const second = rollDie(state);
    state.dice = [first, second];
    log(state, `${player.name} rolled ${first} and ${second} for the utility fee.`);
    resolveSpace(state, player, { utilityTen: true });
    return;
  }
  if (effect.type === "cash") {
    if (effect.amount >= 0) credit(state, player, effect.amount, "from the card");
    else charge(state, player, "bank", -effect.amount, "for the card");
    return;
  }
  if (effect.type === "eachPays") {
    for (const other of solvent(state)) {
      if (other.id === player.id) continue;
      const paid = Math.min(other.cash, effect.amount);
      if (other.cash >= effect.amount) {
        other.cash -= effect.amount;
        player.cash += effect.amount;
        log(state, `${other.name} paid ${credits(effect.amount)} to ${player.name}.`);
      } else if (paid > 0 || other.cash < effect.amount) {
        charge(state, other, player.id, effect.amount, `to ${player.name}`);
        if (state.debt) return;
      }
    }
    return;
  }
  if (effect.type === "payEach") {
    const others = solvent(state).filter((item) => item.id !== player.id);
    const total = effect.amount * others.length;
    if (player.cash >= total) {
      player.cash -= total;
      for (const other of others) other.cash += effect.amount;
      log(state, `${player.name} paid ${credits(total)} to the other players.`);
    } else {
      state.pendingSpeakerPay = effect.amount;
      charge(state, player, "bank", total, "to the other players");
    }
    return;
  }
  if (effect.type === "repairs") {
    const counts = buildingCounts(state, player.id);
    charge(state, player, "bank", counts.habitats * effect.habitat + counts.domes * effect.dome, "for repairs");
    return;
  }
  if (effect.type === "back") {
    player.position = (player.position - effect.spaces + 40) % 40;
    state.lastMove = { playerId: player.id, path: [player.position] };
    log(state, `${player.name} moved back to ${SPACES[player.position].name}.`);
    resolveSpace(state, player);
    return;
  }
  if (effect.type === "jail") {
    sendToJail(state, player, "was sent to the Holding Ring.");
    return;
  }
  if (effect.type === "release") {
    player.jailCards.push(deck);
  }
}

function hubRent(state: GameState, ownerId: string, doubled: boolean): number {
  const count = HUBS.filter((space) => holding(state, space).ownerId === ownerId).length;
  const base = HUB_RENT[Math.max(0, count - 1)] ?? 25;
  return doubled ? base * 2 : base;
}

function utilityRent(state: GameState, ownerId: string, forceTen: boolean): number {
  const count = UTILITIES.filter((space) => holding(state, space).ownerId === ownerId).length;
  const dice = state.dice ?? [1, 1];
  const roll = dice[0] + dice[1];
  const multiplier = forceTen || count >= 2 ? 10 : 4;
  return roll * multiplier;
}

function propertyRent(state: GameState, space: number): number {
  const def = SPACES[space];
  const item = holding(state, space);
  if (!def.rent) return 0;
  if (item.houses > 0) return def.rent[item.houses];
  const doubled = item.ownerId && ownsFullSet(state, item.ownerId, space) && !setHasMortgage(state, space);
  return doubled ? def.rent[0] * 2 : def.rent[0];
}

function resolveSpace(
  state: GameState,
  player: Player,
  options: { hubDouble?: boolean; utilityTen?: boolean } = {},
) {
  const def = SPACES[player.position];
  if (def.kind === "tax" && def.tax) {
    charge(state, player, "bank", def.tax, `for ${def.name}`);
    return;
  }
  if (def.kind === "fortune" || def.kind === "treasury") {
    const deck = def.kind;
    applyCard(state, player, deck, drawCard(state, deck));
    return;
  }
  if (def.kind === "gotojail") {
    sendToJail(state, player, "was sent to the Holding Ring.");
    return;
  }
  if (def.kind === "parking" && state.settings.freeParkingJackpot && state.parkingPot > 0) {
    const pot = state.parkingPot;
    state.parkingPot = 0;
    credit(state, player, pot, "from the Commons Park pot");
    return;
  }
  if (!isOwnable(def.index)) return;
  const item = holding(state, def.index);
  if (!item.ownerId) {
    if (player.cash >= (def.price ?? 0) || state.settings.auctions) {
      state.pendingBuy = def.index;
      log(state, `${def.name} is unowned. ${player.name} may buy it for ${credits(def.price ?? 0)}.`);
    }
    return;
  }
  if (item.ownerId === player.id) return;
  if (item.mortgaged) {
    log(state, `${def.name} is mortgaged, so no fee is due.`);
    return;
  }
  const owner = playerById(state, item.ownerId);
  let rent = 0;
  if (def.kind === "property") rent = propertyRent(state, def.index);
  if (def.kind === "hub") rent = hubRent(state, owner.id, Boolean(options.hubDouble));
  if (def.kind === "utility") rent = utilityRent(state, owner.id, Boolean(options.utilityTen));
  charge(state, player, owner.id, rent, `in fees to ${owner.name} for ${def.name}`);
}

function finishLanding(state: GameState) {
  if (state.debt || state.pendingBuy !== null || state.auction) {
    resumeAfterPause(state);
    return;
  }
  resumeAfterPause(state);
}

function beginAuction(state: GameState, space: number) {
  const starter = currentPlayer(state);
  state.pendingBuy = null;
  state.auction = {
    space,
    highBid: 0,
    highBidderId: null,
    actorId: starter.id,
    passed: [],
  };
  state.phase = "auction";
  log(state, `${SPACES[space].name} goes to auction.`);
}

function nextAuctionActor(state: GameState) {
  const auction = state.auction;
  if (!auction) return;
  const order = solvent(state);
  const start = order.findIndex((player) => player.id === auction.actorId);
  for (let step = 1; step <= order.length; step += 1) {
    const candidate = order[(start + step) % order.length];
    if (!auction.passed.includes(candidate.id)) {
      auction.actorId = candidate.id;
      return;
    }
  }
}

function closeAuction(state: GameState) {
  const auction = state.auction;
  if (!auction) return;
  const def = SPACES[auction.space];
  if (auction.highBidderId && auction.highBid > 0) {
    const winner = playerById(state, auction.highBidderId);
    winner.cash -= auction.highBid;
    holding(state, auction.space).ownerId = winner.id;
    log(state, `${winner.name} won ${def.name} for ${credits(auction.highBid)}.`);
  } else {
    log(state, `${def.name} received no bids and stays with the colony.`);
  }
  state.auction = null;
  resumeAfterPause(state);
}

function canBuild(state: GameState, player: Player, space: number): string | null {
  const def = SPACES[space];
  const item = holding(state, space);
  if (!def || def.kind !== "property" || !def.group || !def.houseCost) return "Only districts can be improved.";
  if (item.ownerId !== player.id) return "You do not own that district.";
  if (!ownsFullSet(state, player.id, space)) return "You need the full color set.";
  if (setHasMortgage(state, space)) return "Lift every mortgage in the set before building.";
  if (item.houses >= 5) return "That district already has a dome.";
  const group = GROUP_SPACES[def.group];
  const min = Math.min(...group.map((index) => holding(state, index).houses));
  if (item.houses > min) return "Build evenly across the set.";
  if (item.houses === 4) {
    if (state.domesLeft < 1) return "No domes remain.";
    if (player.cash < def.houseCost) return "You do not have enough credits.";
    return null;
  }
  if (state.habitatsLeft < 1) return "No habitats remain.";
  if (player.cash < def.houseCost) return "You do not have enough credits.";
  return null;
}

function canSell(state: GameState, player: Player, space: number): string | null {
  const def = SPACES[space];
  const item = holding(state, space);
  if (!def?.group || item.ownerId !== player.id) return "You cannot sell buildings there.";
  if (item.houses <= 0) return "There is nothing to sell.";
  const max = Math.max(...GROUP_SPACES[def.group].map((index) => holding(state, index).houses));
  if (item.houses < max) return "Sell evenly across the set.";
  if (item.houses === 5 && state.habitatsLeft < 4) return "The colony lacks 4 habitats to break this dome.";
  return null;
}

function raiseCapacity(state: GameState, player: Player): number {
  let total = player.cash;
  for (const space of ownedSpaces(state, player.id)) {
    const item = holding(state, space);
    const def = SPACES[space];
    if (item.houses > 0 && def.houseCost) total += Math.floor(def.houseCost / 2) * (item.houses === 5 ? 5 : item.houses);
    else if (!item.mortgaged && def.mortgage) total += def.mortgage;
  }
  return total;
}

function transferProperty(state: GameState, space: number, toId: string) {
  const item = holding(state, space);
  item.ownerId = toId;
}

function mortgageInterestDue(state: GameState, spaces: number[]): number {
  return spaces.reduce((sum, space) => {
    const item = holding(state, space);
    const mortgage = SPACES[space].mortgage ?? 0;
    return item.mortgaged ? sum + interestOn(mortgage) : sum;
  }, 0);
}

function checkWin(state: GameState) {
  const living = solvent(state);
  if (living.length === 1) {
    state.winnerId = living[0].id;
    state.phase = "ended";
    log(state, `${living[0].name} is the last solvent player and wins.`);
  }
}

function advanceTurn(state: GameState) {
  if (state.phase === "ended") return;
  state.extraRoll = false;
  state.doublesInRow = 0;
  state.dice = null;
  state.lastCard = null;
  const count = state.players.length;
  for (let step = 1; step <= count; step += 1) {
    const index = (state.currentIndex + step) % count;
    if (!state.players[index].bankrupt) {
      state.currentIndex = index;
      break;
    }
  }
  const player = currentPlayer(state);
  state.phase = player.inJail ? "jail" : "roll";
  log(state, `${player.name}'s turn.`);
}

function requireCurrent(state: GameState, playerId: string): string | null {
  if (currentPlayer(state).id !== playerId) return "It is not your turn.";
  return null;
}

export function applyAction(previous: GameState, playerId: string, action: Action): ActionResult {
  const state = clone(previous);
  if (state.phase === "ended") return fail(previous, "The game is over.");
  const actor = state.players.find((player) => player.id === playerId);
  if (!actor || actor.bankrupt) return fail(previous, "That player cannot act.");

  if (action.type === "acceptTrade" || action.type === "declineTrade") {
    if (!state.trade || state.trade.toId !== playerId) return fail(previous, "No trade is waiting for you.");
  } else if (action.type === "cancelTrade") {
    if (!state.trade || state.trade.fromId !== playerId) return fail(previous, "You have no trade to cancel.");
  } else if (action.type === "bid" || action.type === "passAuction") {
    if (state.phase !== "auction" || state.auction?.actorId !== playerId) return fail(previous, "It is not your bid.");
  } else if (action.type === "payDebt" || action.type === "bankrupt" || action.type === "sell" || action.type === "mortgage") {
    const debtOwner = state.debt?.playerId;
    if (state.phase === "debt") {
      if (debtOwner !== playerId) return fail(previous, "Only the player in debt can do that.");
    } else {
      const turnError = requireCurrent(state, playerId);
      if (turnError) return fail(previous, turnError);
    }
  } else {
    const turnError = requireCurrent(state, playerId);
    if (turnError) return fail(previous, turnError);
  }

  if (state.trade && !["acceptTrade", "declineTrade", "cancelTrade"].includes(action.type)) {
    return fail(previous, "Finish the open trade first.");
  }

  switch (action.type) {
    case "roll": {
      if (state.phase !== "roll" && state.phase !== "jail") return fail(previous, "You cannot roll right now.");
      const player = currentPlayer(state);
      const first = rollDie(state);
      const second = rollDie(state);
      state.dice = [first, second];
      const doubles = first === second;
      log(state, `${player.name} rolled ${first} and ${second}${doubles ? ", doubles" : ""}.`);

      if (player.inJail) {
        if (doubles) {
          player.inJail = false;
          player.jailTurns = 0;
          log(state, `${player.name} rolled doubles and left the Holding Ring.`);
          moveAlong(state, player, first + second, true);
          resolveSpace(state, player);
          state.extraRoll = false;
          finishLanding(state);
          return { ok: true, state };
        }
        player.jailTurns += 1;
        if (player.jailTurns < 3) {
          log(state, `${player.name} stays in the Holding Ring.`);
          state.phase = "manage";
          state.extraRoll = false;
          return { ok: true, state };
        }
        if (player.cash < JAIL_FINE && raiseCapacity(state, player) < JAIL_FINE) {
          log(state, `${player.name} cannot pay the holding fine.`);
        }
        const paid = charge(state, player, "bank", JAIL_FINE, "to leave the Holding Ring");
        player.inJail = false;
        player.jailTurns = 0;
        if (!paid) {
          state.pendingJailMove = true;
          state.extraRoll = false;
          return { ok: true, state };
        }
        moveAlong(state, player, first + second, true);
        resolveSpace(state, player);
        state.extraRoll = false;
        finishLanding(state);
        return { ok: true, state };
      }

      if (doubles) state.doublesInRow += 1;
      else state.doublesInRow = 0;
      if (state.doublesInRow >= 3) {
        sendToJail(state, player, "rolled three doubles and was sent to the Holding Ring.");
        state.phase = "manage";
        return { ok: true, state };
      }
      state.extraRoll = doubles;
      moveAlong(state, player, first + second, true);
      resolveSpace(state, player);
      finishLanding(state);
      return { ok: true, state };
    }
    case "buy": {
      if (state.phase !== "buy" || state.pendingBuy === null) return fail(previous, "Nothing is for sale.");
      const player = currentPlayer(state);
      const space = state.pendingBuy;
      const price = SPACES[space].price ?? 0;
      if (player.cash < price) return fail(previous, "You do not have enough credits.");
      player.cash -= price;
      holding(state, space).ownerId = player.id;
      state.pendingBuy = null;
      log(state, `${player.name} bought ${SPACES[space].name} for ${credits(price)}.`);
      resumeAfterPause(state);
      return { ok: true, state };
    }
    case "declineBuy": {
      if (state.phase !== "buy" || state.pendingBuy === null) return fail(previous, "Nothing is waiting.");
      const space = state.pendingBuy;
      state.pendingBuy = null;
      if (state.settings.auctions) beginAuction(state, space);
      else {
        log(state, `${currentPlayer(state).name} left ${SPACES[space].name} with the colony.`);
        resumeAfterPause(state);
      }
      return { ok: true, state };
    }
    case "bid": {
      const auction = state.auction;
      if (!auction) return fail(previous, "No auction is open.");
      if (!Number.isInteger(action.amount)) return fail(previous, "Bid a whole number of credits.");
      const minimum = auction.highBid + 1;
      if (action.amount < minimum) return fail(previous, `Bid at least ${credits(minimum)}.`);
      if (action.amount > actor.cash) return fail(previous, "You cannot bid more credits than you have.");
      auction.highBid = action.amount;
      auction.highBidderId = actor.id;
      auction.passed = auction.passed.filter((id) => id !== actor.id);
      log(state, `${actor.name} bid ${credits(action.amount)} for ${SPACES[auction.space].name}.`);
      const remaining = solvent(state).filter((player) => !auction.passed.includes(player.id));
      if (remaining.length === 1) closeAuction(state);
      else nextAuctionActor(state);
      return { ok: true, state };
    }
    case "passAuction": {
      const auction = state.auction;
      if (!auction) return fail(previous, "No auction is open.");
      if (!auction.passed.includes(actor.id)) auction.passed.push(actor.id);
      log(state, `${actor.name} passed.`);
      const remaining = solvent(state).filter((player) => !auction.passed.includes(player.id));
      if (remaining.length === 0 || (remaining.length === 1 && auction.highBidderId === remaining[0].id)) {
        closeAuction(state);
      } else nextAuctionActor(state);
      return { ok: true, state };
    }
    case "payJail": {
      const player = currentPlayer(state);
      if (state.phase !== "jail" || !player.inJail) return fail(previous, "You are not held.");
      if (player.cash < JAIL_FINE) return fail(previous, "You need 50 credits to leave.");
      player.cash -= JAIL_FINE;
      takeToBank(state, JAIL_FINE);
      player.inJail = false;
      player.jailTurns = 0;
      state.phase = "roll";
      log(state, `${player.name} paid ${credits(JAIL_FINE)} to leave the Holding Ring.`);
      return { ok: true, state };
    }
    case "useRelease": {
      const player = currentPlayer(state);
      if (state.phase !== "jail" || !player.inJail) return fail(previous, "You are not held.");
      const card = player.jailCards.shift();
      if (!card) return fail(previous, "You have no release pass.");
      returnRelease(state, card);
      player.inJail = false;
      player.jailTurns = 0;
      state.phase = "roll";
      log(state, `${player.name} used a holding release.`);
      return { ok: true, state };
    }
    case "build": {
      if (state.phase !== "manage" && state.phase !== "roll") return fail(previous, "You cannot build right now.");
      const player = currentPlayer(state);
      const problem = canBuild(state, player, action.space);
      if (problem) return fail(previous, problem);
      const def = SPACES[action.space];
      const item = holding(state, action.space);
      player.cash -= def.houseCost ?? 0;
      if (item.houses === 4) {
        item.houses = 5;
        state.habitatsLeft += 4;
        state.domesLeft -= 1;
        log(state, `${player.name} raised a dome on ${def.name}.`);
      } else {
        item.houses += 1;
        state.habitatsLeft -= 1;
        log(state, `${player.name} built a habitat on ${def.name}.`);
      }
      return { ok: true, state };
    }
    case "sell": {
      const player = playerById(state, playerId);
      const problem = canSell(state, player, action.space);
      if (problem) return fail(previous, problem);
      const def = SPACES[action.space];
      const item = holding(state, action.space);
      const refund = Math.floor((def.houseCost ?? 0) / 2);
      if (item.houses === 5) {
        item.houses = 4;
        state.domesLeft += 1;
        state.habitatsLeft -= 4;
        player.cash += refund;
        log(state, `${player.name} sold the dome on ${def.name}.`);
      } else {
        item.houses -= 1;
        state.habitatsLeft += 1;
        player.cash += refund;
        log(state, `${player.name} sold a habitat on ${def.name}.`);
      }
      return { ok: true, state };
    }
    case "mortgage": {
      const player = playerById(state, playerId);
      const def = SPACES[action.space];
      const item = holding(state, action.space);
      if (!def || item.ownerId !== player.id) return fail(previous, "You cannot mortgage that.");
      if (item.mortgaged) return fail(previous, "That deed is already mortgaged.");
      if (def.group && GROUP_SPACES[def.group].some((index) => holding(state, index).houses > 0)) {
        return fail(previous, "Sell the buildings in this set first.");
      }
      item.mortgaged = true;
      player.cash += def.mortgage ?? 0;
      log(state, `${player.name} mortgaged ${def.name} for ${credits(def.mortgage ?? 0)}.`);
      return { ok: true, state };
    }
    case "unmortgage": {
      if (state.phase === "debt") return fail(previous, "Pay the debt before lifting a mortgage.");
      const turnError = requireCurrent(state, playerId);
      if (turnError) return fail(previous, turnError);
      const player = currentPlayer(state);
      const def = SPACES[action.space];
      const item = holding(state, action.space);
      if (!def || item.ownerId !== player.id || !item.mortgaged) return fail(previous, "That deed is not mortgaged.");
      const cost = (def.mortgage ?? 0) + interestOn(def.mortgage ?? 0);
      if (player.cash < cost) return fail(previous, "You do not have enough credits.");
      player.cash -= cost;
      item.mortgaged = false;
      log(state, `${player.name} lifted the mortgage on ${def.name} for ${credits(cost)}.`);
      return { ok: true, state };
    }
    case "payDebt": {
      if (!state.debt || state.debt.playerId !== playerId) return fail(previous, "You have no debt to pay.");
      if (actor.cash < state.debt.amount) return fail(previous, "You still need more credits.");
      settleDebt(state);
      finishForcedJailMove(state, actor);
      return { ok: true, state };
    }
    case "bankrupt": {
      if (!state.debt || state.debt.playerId !== playerId) return fail(previous, "You can declare bankruptcy only while in debt.");
      if (raiseCapacity(state, actor) >= state.debt.amount) {
        return fail(previous, "You can still raise enough credits to pay this debt.");
      }
      resolveBankruptcy(state, actor);
      return { ok: true, state };
    }
    case "proposeTrade": {
      if (state.phase !== "manage" && state.phase !== "roll" && state.phase !== "debt") {
        return fail(previous, "Trades are closed right now.");
      }
      if (state.trade) return fail(previous, "A trade is already open.");
      const target = state.players.find((player) => player.id === action.toId);
      if (!target || target.bankrupt || target.id === playerId) return fail(previous, "Choose another player.");
      const problem = validateTrade(state, actor, target, action);
      if (problem) return fail(previous, problem);
      state.trade = {
        id: `t${state.nextTradeId}`,
        fromId: playerId,
        toId: target.id,
        offerCash: action.offerCash,
        requestCash: action.requestCash,
        offerSpaces: action.offerSpaces,
        requestSpaces: action.requestSpaces,
        offerCards: action.offerCards,
        requestCards: action.requestCards,
      };
      state.nextTradeId += 1;
      log(state, `${actor.name} offered a trade to ${target.name}.`);
      return { ok: true, state };
    }
    case "acceptTrade": {
      const trade = state.trade;
      if (!trade) return fail(previous, "No trade is open.");
      const from = playerById(state, trade.fromId);
      const to = playerById(state, trade.toId);
      const problem = validateTrade(state, from, to, trade);
      if (problem) return fail(previous, problem);
      const fromInterest = mortgageInterestDue(state, trade.requestSpaces);
      const toInterest = mortgageInterestDue(state, trade.offerSpaces);
      if (from.cash - trade.offerCash + trade.requestCash < fromInterest) {
        return fail(previous, "The proposer cannot cover mortgage interest.");
      }
      if (to.cash - trade.requestCash + trade.offerCash < toInterest) {
        return fail(previous, "You cannot cover mortgage interest on the received deeds.");
      }
      from.cash = from.cash - trade.offerCash + trade.requestCash - fromInterest;
      to.cash = to.cash - trade.requestCash + trade.offerCash - toInterest;
      if (state.settings.freeParkingJackpot) state.parkingPot += fromInterest + toInterest;
      for (const space of trade.offerSpaces) transferProperty(state, space, to.id);
      for (const space of trade.requestSpaces) transferProperty(state, space, from.id);
      for (const card of trade.offerCards) {
        from.jailCards.splice(from.jailCards.indexOf(card), 1);
        to.jailCards.push(card);
      }
      for (const card of trade.requestCards) {
        to.jailCards.splice(to.jailCards.indexOf(card), 1);
        from.jailCards.push(card);
      }
      state.trade = null;
      log(state, `${to.name} accepted ${from.name}'s trade.`);
      return { ok: true, state };
    }
    case "declineTrade": {
      log(state, `${actor.name} declined the trade.`);
      state.trade = null;
      return { ok: true, state };
    }
    case "cancelTrade": {
      log(state, `${actor.name} canceled the trade.`);
      state.trade = null;
      return { ok: true, state };
    }
    case "endTurn": {
      if (state.phase !== "manage") return fail(previous, "Finish the current action first.");
      if (state.extraRoll) return fail(previous, "Doubles grant another roll.");
      advanceTurn(state);
      return { ok: true, state };
    }
    default:
      return fail(previous, "Unknown action.");
  }
}

function finishForcedJailMove(state: GameState, player: Player) {
  if (!state.pendingJailMove || player.bankrupt || state.debt || !state.dice) return;
  state.pendingJailMove = false;
  moveAlong(state, player, state.dice[0] + state.dice[1], true);
  resolveSpace(state, player);
  state.extraRoll = false;
  finishLanding(state);
}

function validateTrade(
  state: GameState,
  from: Player,
  to: Player,
  trade: {
    offerCash: number;
    requestCash: number;
    offerSpaces: number[];
    requestSpaces: number[];
    offerCards: DeckName[];
    requestCards: DeckName[];
  },
): string | null {
  if (![trade.offerCash, trade.requestCash].every((amount) => Number.isInteger(amount) && amount >= 0)) {
    return "Trade credits must be whole numbers.";
  }
  if (trade.offerCash > from.cash || trade.requestCash > to.cash) return "A player cannot offer more credits than they have.";
  for (const space of trade.offerSpaces) {
    if (holding(state, space).ownerId !== from.id) return "You can offer only your own deeds.";
    if (SPACES[space].group && GROUP_SPACES[SPACES[space].group!].some((index) => holding(state, index).houses > 0)) {
      return "Sell buildings in a set before trading it.";
    }
  }
  for (const space of trade.requestSpaces) {
    if (holding(state, space).ownerId !== to.id) return "You can request only their deeds.";
    if (SPACES[space].group && GROUP_SPACES[SPACES[space].group!].some((index) => holding(state, index).houses > 0)) {
      return "Buildings must be sold before a set can be traded.";
    }
  }
  const fromCards = [...from.jailCards];
  for (const card of trade.offerCards) {
    const index = fromCards.indexOf(card);
    if (index < 0) return "You do not hold that release pass.";
    fromCards.splice(index, 1);
  }
  const toCards = [...to.jailCards];
  for (const card of trade.requestCards) {
    const index = toCards.indexOf(card);
    if (index < 0) return "They do not hold that release pass.";
    toCards.splice(index, 1);
  }
  return null;
}

function resolveBankruptcy(state: GameState, player: Player) {
  const debt = state.debt;
  if (!debt) return;
  const creditorId = debt.creditorId;
  // Buildings always return to the colony supply at half price, already reflected only if sold earlier.
  for (const space of ownedSpaces(state, player.id)) {
    const item = holding(state, space);
    if (item.houses === 5) {
      state.domesLeft += 1;
      item.houses = 0;
    } else if (item.houses > 0) {
      state.habitatsLeft += item.houses;
      item.houses = 0;
    }
  }
  if (creditorId === "bank") {
    for (const space of ownedSpaces(state, player.id)) {
      const item = holding(state, space);
      item.ownerId = null;
      item.mortgaged = false;
    }
    for (const card of player.jailCards) returnRelease(state, card);
    log(state, `${player.name}'s deeds returned to the colony.`);
  } else {
    const creditor = playerById(state, creditorId);
    creditor.cash += player.cash;
    for (const space of ownedSpaces(state, player.id)) {
      const item = holding(state, space);
      item.ownerId = creditor.id;
      if (item.mortgaged) {
        const fee = interestOn(SPACES[space].mortgage ?? 0);
        if (creditor.cash >= fee) {
          creditor.cash -= fee;
          takeToBank(state, fee);
          log(state, `${creditor.name} paid ${credits(fee)} interest to keep ${SPACES[space].name} mortgaged.`);
        } else {
          item.mortgaged = false;
        }
      }
    }
    creditor.jailCards.push(...player.jailCards);
    log(state, `${creditor.name} received ${player.name}'s remaining credits and deeds.`);
  }
  player.cash = 0;
  player.jailCards = [];
  player.bankrupt = true;
  state.debt = null;
  state.trade = null;
  log(state, `${player.name} went bankrupt.`);
  checkWin(state);
  if (state.phase !== "ended") advanceTurn(state);
}

export function currentActorId(state: GameState): string | null {
  if (state.phase === "ended") return null;
  if (state.trade) return state.trade.toId;
  if (state.debt) return state.debt.playerId;
  if (state.auction) return state.auction.actorId;
  return currentPlayer(state).id;
}

export { canBuild, canSell, ownsFullSet, raiseCapacity };
