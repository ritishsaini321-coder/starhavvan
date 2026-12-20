export type ColorGroup =
  | "brown"
  | "lightblue"
  | "pink"
  | "orange"
  | "red"
  | "yellow"
  | "green"
  | "darkblue";

export type SpaceKind =
  | "start"
  | "property"
  | "hub"
  | "utility"
  | "tax"
  | "fortune"
  | "treasury"
  | "jail"
  | "parking"
  | "gotojail";

export type TokenId = "comet" | "lantern" | "spire" | "kite" | "anvil" | "moth";
export type Difficulty = "easy" | "normal" | "hard";
export type DeckName = "fortune" | "treasury";

export interface Space {
  index: number;
  name: string;
  short: string;
  kind: SpaceKind;
  group?: ColorGroup;
  price?: number;
  /** Rent for 0–4 houses, then a hotel. */
  rent?: [number, number, number, number, number, number];
  houseCost?: number;
  mortgage?: number;
  tax?: number;
}

export type CardEffect =
  | { type: "start" }
  | { type: "goto"; space: number }
  | { type: "nearestHub" }
  | { type: "nearestUtility" }
  | { type: "cash"; amount: number }
  | { type: "eachPays"; amount: number }
  | { type: "payEach"; amount: number }
  | { type: "repairs"; habitat: number; dome: number }
  | { type: "back"; spaces: number }
  | { type: "jail" }
  | { type: "release" };

export interface Card {
  id: number;
  text: string;
  effect: CardEffect;
}

export interface Settings {
  startingCash: number;
  freeParkingJackpot: boolean;
  doubleStartSalary: boolean;
  auctions: boolean;
}

export interface Player {
  id: string;
  name: string;
  token: TokenId;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailCards: DeckName[];
  bankrupt: boolean;
  isAI: boolean;
  difficulty: Difficulty;
}

export interface Holding {
  ownerId: string | null;
  /** 0–4 houses, 5 means a hotel. */
  houses: number;
  mortgaged: boolean;
}

export interface Auction {
  space: number;
  highBid: number;
  highBidderId: string | null;
  actorId: string;
  passed: string[];
}

export interface TradeOffer {
  id: string;
  fromId: string;
  toId: string;
  offerCash: number;
  requestCash: number;
  offerSpaces: number[];
  requestSpaces: number[];
  offerCards: DeckName[];
  requestCards: DeckName[];
}

export interface Debt {
  playerId: string;
  amount: number;
  creditorId: string | "bank";
  reason: string;
}

export interface LogEntry {
  id: number;
  text: string;
}

export type Phase = "lobby" | "roll" | "jail" | "buy" | "auction" | "manage" | "debt" | "ended";

export interface GameState {
  seed: number;
  rngState: number;
  settings: Settings;
  players: Player[];
  currentIndex: number;
  phase: Phase;
  dice: [number, number] | null;
  doublesInRow: number;
  /** True when the current player rolled doubles and still owes another roll. */
  extraRoll: boolean;
  holdings: Record<string, Holding>;
  habitatsLeft: number;
  domesLeft: number;
  fortune: number[];
  treasury: number[];
  fortuneDiscard: number[];
  treasuryDiscard: number[];
  pendingBuy: number | null;
  auction: Auction | null;
  trade: TradeOffer | null;
  debt: Debt | null;
  lastCard: { deck: DeckName; text: string } | null;
  lastMove: { playerId: string; path: number[] } | null;
  /** Set when a third failed jail roll still owes the move after the fine is paid. */
  pendingJailMove: boolean;
  /** Cash each other player is owed after a chairman card is paid off. */
  pendingSpeakerPay: number;
  parkingPot: number;
  winnerId: string | null;
  log: LogEntry[];
  nextLogId: number;
  nextTradeId: number;
}

export type Action =
  | { type: "roll" }
  | { type: "buy" }
  | { type: "declineBuy" }
  | { type: "bid"; amount: number }
  | { type: "passAuction" }
  | { type: "payJail" }
  | { type: "useRelease" }
  | { type: "build"; space: number }
  | { type: "sell"; space: number }
  | { type: "mortgage"; space: number }
  | { type: "unmortgage"; space: number }
  | { type: "payDebt" }
  | { type: "bankrupt" }
  | {
      type: "proposeTrade";
      toId: string;
      offerCash: number;
      requestCash: number;
      offerSpaces: number[];
      requestSpaces: number[];
      offerCards: DeckName[];
      requestCards: DeckName[];
    }
  | { type: "acceptTrade" }
  | { type: "declineTrade" }
  | { type: "cancelTrade" }
  | { type: "endTurn" };

export interface SeatConfig {
  name: string;
  token: TokenId;
  isAI: boolean;
  difficulty: Difficulty;
}

export const TOKENS: TokenId[] = ["comet", "lantern", "spire", "kite", "anvil", "moth"];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

export const DEFAULT_SETTINGS: Settings = {
  startingCash: 1500,
  freeParkingJackpot: false,
  doubleStartSalary: false,
  auctions: true,
};
