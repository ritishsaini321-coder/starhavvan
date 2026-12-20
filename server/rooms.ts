import { applyAction, chooseAction, createGame, currentActorId } from "../src/engine/index";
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

const rooms = new Map<string, Room>();

function code(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = "";
  for (let i = 0; i < 5; i += 1) value += alphabet[Math.floor(Math.random() * alphabet.length)];
  return rooms.has(value) ? code() : value;
}

function secret(): string {
  return `${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`;
}

function cleanName(name: string): string | null {
  const trimmed = name.trim().slice(0, 18);
  return trimmed.length > 0 ? trimmed : null;
}

export function createRoom(name: string, token: TokenId, settings: Partial<Settings>): Room {
  const clean = cleanName(name);
  if (!clean) throw new Error("Enter a name.");
  if (!TOKENS.includes(token)) throw new Error("Pick a token.");
  const room: Room = {
    code: code(),
    hostSecret: secret(),
    settings: { ...DEFAULT_SETTINGS, ...settings },
    seats: [{ id: "p1", name: clean, token, secret: "", isAI: false, difficulty: "normal" }],
    game: null,
    version: 1,
  };
  room.seats[0].secret = room.hostSecret;
  rooms.set(room.code, room);
  return room;
}

export function getRoom(codeValue: string): Room | undefined {
  return rooms.get(codeValue.toUpperCase());
}

export function joinRoom(codeValue: string, name: string, token: TokenId): { room: Room; seat: Seat } {
  const room = getRoom(codeValue);
  if (!room) throw new Error("No table with that code.");
  if (room.game) throw new Error("That table has already started.");
  if (room.seats.length >= 4) throw new Error("This table already has 4 players.");
  const clean = cleanName(name);
  if (!clean) throw new Error("Enter a name.");
  if (room.seats.some((seat) => seat.token === token)) throw new Error("That token is taken.");
  const seat: Seat = {
    id: `p${room.seats.length + 1}`,
    name: clean,
    token,
    secret: secret(),
    isAI: false,
    difficulty: "normal",
  };
  room.seats.push(seat);
  room.version += 1;
  return { room, seat };
}

export function addAi(room: Room, difficulty: Difficulty) {
  if (room.game) throw new Error("The game has started.");
  if (room.seats.length >= 4) throw new Error("This table already has 4 players.");
  const token = TOKENS.find((item) => !room.seats.some((seat) => seat.token === item));
  if (!token) throw new Error("No token left.");
  room.seats.push({
    id: `p${room.seats.length + 1}`,
    name: `${difficulty === "hard" ? "Hard" : difficulty === "easy" ? "Easy" : "Normal"} AI`,
    token,
    secret: "",
    isAI: true,
    difficulty,
  });
  room.version += 1;
}

export async function startRoom(room: Room) {
  if (room.game) throw new Error("Already started.");
  if (room.seats.length < 2) throw new Error("Need at least 2 players.");
  const seats: SeatConfig[] = room.seats.map((seat) => ({
    name: seat.name,
    token: seat.token,
    isAI: seat.isAI,
    difficulty: seat.difficulty,
  }));
  room.game = createGame(seats, room.settings, Date.now() % 1_000_000);
  room.version += 1;
  await driveAi(room);
}

export async function act(room: Room, seatId: string, action: Action) {
  if (!room.game) throw new Error("The game has not started.");
  const result = applyAction(room.game, seatId, action);
  if (!result.ok) throw new Error(result.error ?? "Illegal action.");
  room.game = result.state;
  room.version += 1;
  await driveAi(room);
}

async function driveAi(room: Room) {
  if (!room.game) return;
  for (let step = 0; step < 12; step += 1) {
    const actorId = currentActorId(room.game);
    if (!actorId) return;
    const seat = room.seats.find((item) => item.id === actorId);
    if (!seat?.isAI) return;
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (!room.game) return;
    const action = chooseAction(room.game, actorId);
    if (!action) return;
    const result = applyAction(room.game, actorId, action);
    if (!result.ok) return;
    room.game = result.state;
    room.version += 1;
  }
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
  if (!token) return undefined;
  return room.seats.find((seat) => seat.secret === token);
}
