import { randomBytes } from "node:crypto";
import { applyAction, chooseAction, createGame, currentActorId } from "../src/engine/index";
import { sql } from "../src/lib/db";
import type { Action, Difficulty, GameState, SeatConfig, Settings, TokenId } from "../src/engine/types";
import { DEFAULT_SETTINGS, TOKENS } from "../src/engine/types";

export interface Seat {
  id: string;
  name: string;
  token: TokenId;
  secret: string;
  isAI: boolean;
  difficulty: Difficulty;
}

export interface Room {
  code: string;
  hostSecret: string;
  settings: Settings;
  seats: Seat[];
  game: GameState | null;
  version: number;
}

interface RoomRow {
  code: string;
  state: Room;
  version: number;
}

function secret(): string {
  return randomBytes(24).toString("hex");
}

function cleanName(name: string): string | null {
  const trimmed = name.trim().slice(0, 18);
  return trimmed.length > 0 ? trimmed : null;
}

function cleanSettings(input: Partial<Settings> | undefined): Settings {
  const startingCash = Number(input?.startingCash ?? DEFAULT_SETTINGS.startingCash);
  return {
    startingCash: Number.isInteger(startingCash) ? Math.min(5000, Math.max(500, startingCash)) : 1500,
    freeParkingJackpot: Boolean(input?.freeParkingJackpot),
    doubleStartSalary: Boolean(input?.doubleStartSalary),
    auctions: input?.auctions !== false,
  };
}

function cleanCode(codeValue: string): string | null {
  const code = codeValue.trim().toUpperCase();
  return /^[A-Z0-9]{5}$/.test(code) ? code : null;
}

async function load(codeValue: string): Promise<Room | null> {
  const code = cleanCode(codeValue);
  if (!code) return null;
  const rows = await sql<RoomRow>("select code, state, version from rooms where code = $1", [code]);
  const row = rows[0];
  if (!row) return null;
  return { ...row.state, code: row.code, version: row.version };
}

async function save(room: Room, expectedVersion: number): Promise<boolean> {
  const nextVersion = expectedVersion + 1;
  const rows = await sql<{ version: number }>(
    "update rooms set state = $2::jsonb, version = $3, updated_at = now() where code = $1 and version = $4 returning version",
    [room.code, JSON.stringify({ ...room, version: nextVersion }), nextVersion, expectedVersion],
  );
  if (rows.length === 0) return false;
  room.version = nextVersion;
  return true;
}

async function freshCode(): Promise<string> {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let value = "";
    const bytes = randomBytes(5);
    for (const byte of bytes) value += alphabet[byte % alphabet.length];
    const existing = await sql("select code from rooms where code = $1", [value]);
    if (existing.length === 0) return value;
  }
  throw new Error("Could not open a table.");
}

export async function createRoom(name: string, token: TokenId, settings: Partial<Settings>): Promise<Room> {
  const clean = cleanName(name);
  if (!clean) throw new Error("Enter a name.");
  if (!TOKENS.includes(token)) throw new Error("Pick a token.");
  await sql("delete from rooms where updated_at < now() - interval '2 days'");
  const counted = await sql<{ count: string }>("select count(*)::text as count from rooms");
  if (Number(counted[0]?.count ?? 0) >= 400) throw new Error("Too many tables are open. Try again later.");
  const room: Room = {
    code: await freshCode(),
    hostSecret: secret(),
    settings: cleanSettings(settings),
    seats: [{ id: "p1", name: clean, token, secret: "", isAI: false, difficulty: "normal" }],
    game: null,
    version: 1,
  };
  room.seats[0].secret = room.hostSecret;
  await sql("insert into rooms (code, state, version) values ($1, $2::jsonb, 1)", [room.code, JSON.stringify(room)]);
  return room;
}

export async function getRoom(codeValue: string): Promise<Room | null> {
  return load(codeValue);
}

export async function joinRoom(codeValue: string, name: string, token: TokenId): Promise<{ room: Room; seat: Seat }> {
  const room = await load(codeValue);
  if (!room) throw new Error("No table with that code.");
  if (room.game) throw new Error("That table has already started.");
  if (room.seats.length >= 4) throw new Error("This table already has 4 players.");
  const clean = cleanName(name);
  if (!clean) throw new Error("Enter a name.");
  if (!TOKENS.includes(token)) throw new Error("Pick a token.");
  if (room.seats.some((seat) => seat.token === token)) throw new Error("That token is taken.");
  const expected = room.version;
  const seat: Seat = {
    id: `p${room.seats.length + 1}`,
    name: clean,
    token,
    secret: secret(),
    isAI: false,
    difficulty: "normal",
  };
  room.seats.push(seat);
  if (!(await save(room, expected))) throw new Error("The table changed. Try joining again.");
  return { room, seat };
}

export async function addAi(room: Room, difficulty: Difficulty) {
  if (room.game) throw new Error("The game has started.");
  if (room.seats.length >= 4) throw new Error("This table already has 4 players.");
  if (difficulty !== "easy" && difficulty !== "normal" && difficulty !== "hard") throw new Error("Unknown difficulty.");
  const token = TOKENS.find((item) => !room.seats.some((seat) => seat.token === item));
  if (!token) throw new Error("No token left.");
  const expected = room.version;
  room.seats.push({
    id: `p${room.seats.length + 1}`,
    name: `${difficulty === "hard" ? "Hard" : difficulty === "easy" ? "Easy" : "Normal"} AI`,
    token,
    secret: "",
    isAI: true,
    difficulty,
  });
  if (!(await save(room, expected))) throw new Error("The table changed. Try again.");
}

export async function startRoom(room: Room) {
  if (room.game) throw new Error("Already started.");
  if (room.seats.length < 2) throw new Error("Need at least 2 players.");
  const expected = room.version;
  const seats: SeatConfig[] = room.seats.map((seat) => ({
    name: seat.name,
    token: seat.token,
    isAI: seat.isAI,
    difficulty: seat.difficulty,
  }));
  room.game = createGame(seats, room.settings, randomBytes(4).readUInt32BE(0));
  stepAi(room);
  if (!(await save(room, expected))) throw new Error("The table changed. Try again.");
}

export async function act(room: Room, seatId: string, action: Action) {
  if (!room.game) throw new Error("The game has not started.");
  const expected = room.version;
  const result = applyAction(room.game, seatId, action);
  if (!result.ok) throw new Error(result.error ?? "Illegal action.");
  room.game = result.state;
  stepAi(room);
  if (!(await save(room, expected))) throw new Error("The table changed. Try again.");
}

export async function advanceAi(room: Room) {
  if (!room.game) return;
  const before = room.version;
  const changed = stepAi(room);
  if (changed) await save(room, before);
}

function stepAi(room: Room): boolean {
  if (!room.game) return false;
  const actorId = currentActorId(room.game);
  if (!actorId) return false;
  const seat = room.seats.find((item) => item.id === actorId);
  if (!seat?.isAI) return false;
  const action = chooseAction(room.game, actorId);
  if (!action) return false;
  const result = applyAction(room.game, actorId, action);
  if (!result.ok) return false;
  room.game = result.state;
  return true;
}

export function publicRoom(room: Room, seatId: string | null) {
  return {
    code: room.code,
    version: room.version,
    settings: room.settings,
    you: seatId,
    seats: room.seats.map((seat) => ({
      id: seat.id,
      name: seat.name,
      token: seat.token,
      isAI: seat.isAI,
      difficulty: seat.difficulty,
    })),
    game: room.game,
  };
}

export function seatFor(room: Room, token: string | undefined): Seat | undefined {
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return undefined;
  return room.seats.find((seat) => seat.secret === token);
}

const ACTION_TYPES = new Set([
  "roll",
  "buy",
  "declineBuy",
  "bid",
  "passAuction",
  "payJail",
  "useRelease",
  "build",
  "sell",
  "mortgage",
  "unmortgage",
  "payDebt",
  "bankrupt",
  "proposeTrade",
  "acceptTrade",
  "declineTrade",
  "cancelTrade",
  "endTurn",
]);

function boundedNumber(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1_000_000;
}

function spaceList(value: unknown): boolean {
  return Array.isArray(value) && value.length <= 40 && value.every((item) => Number.isInteger(item) && item >= 0 && item < 40);
}

export function isAction(value: unknown): value is Action {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  const action = value as Record<string, unknown>;
  if (typeof action.type !== "string" || !ACTION_TYPES.has(action.type)) return false;
  if (action.type === "bid") return boundedNumber(action.amount);
  if (action.type === "build" || action.type === "sell" || action.type === "mortgage" || action.type === "unmortgage") {
    return Number.isInteger(action.space) && Number(action.space) >= 0 && Number(action.space) < 40;
  }
  if (action.type === "proposeTrade") {
    return (
      typeof action.toId === "string" &&
      action.toId.length <= 8 &&
      boundedNumber(action.offerCash) &&
      boundedNumber(action.requestCash) &&
      spaceList(action.offerSpaces) &&
      spaceList(action.requestSpaces) &&
      Array.isArray(action.offerCards) &&
      action.offerCards.length <= 2 &&
      Array.isArray(action.requestCards) &&
      action.requestCards.length <= 2
    );
  }
  return true;
}
