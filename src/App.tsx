"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Board } from "./ui/Board";
import { TOKEN_COLOR, TOKEN_LABEL } from "./ui/tokens";
import { GROUP_COLOR, SPACES, money } from "./engine/board";
import { applyAction, chooseAction, createGame, currentActorId } from "./engine";
import {
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  TOKENS,
  type Action,
  type Difficulty,
  type GameState,
  type SeatConfig,
  type Settings,
  type Space,
  type TokenId,
} from "./engine/types";
import { isMuted, setMuted, sfx } from "./audio/sfx";

const SAVE_KEY = "monoply-save";
const SETTINGS_KEY = "monoply-settings";

interface OnlineSeat {
  id: string;
  name: string;
  token: TokenId;
  isAI: boolean;
  difficulty: Difficulty;
}

interface OnlineRoom {
  code: string;
  version: number;
  settings: Settings;
  you: string | null;
  seats: OnlineSeat[];
  game: GameState | null;
  secret?: string;
}

function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function subscribeStorage() {
  return () => undefined;
}

function savedGameSnapshot() {
  return localStorage.getItem(SAVE_KEY);
}

function noSavedGame() {
  return null;
}

let cachedSettingsRaw = "";
let cachedSettings = DEFAULT_SETTINGS;

function settingsSnapshot(): Settings {
  const raw = localStorage.getItem(SETTINGS_KEY) ?? "";
  if (raw === cachedSettingsRaw) return cachedSettings;
  cachedSettingsRaw = raw;
  cachedSettings = loadSettings();
  return cachedSettings;
}

function serverSettings(): Settings {
  return DEFAULT_SETTINGS;
}

const TWO_PLAYER: SeatConfig[] = [
  { name: "Player 1", token: "comet", isAI: false, difficulty: "normal" },
  { name: "Player 2", token: "lantern", isAI: false, difficulty: "normal" },
];

const VS_AI: SeatConfig[] = [
  { name: "Player 1", token: "comet", isAI: false, difficulty: "normal" },
  { name: "Player 2", token: "lantern", isAI: true, difficulty: "normal" },
];

export default function App() {
  const [screen, setScreen] = useState<"menu" | "setup" | "lobby" | "game" | "settings" | "rules">("menu");
  const storedSettings = useSyncExternalStore(subscribeStorage, settingsSnapshot, serverSettings);
  const [draftSettings, setDraftSettings] = useState<Settings | null>(null);
  const settings = draftSettings ?? storedSettings;
  const setSettings = (next: Settings) => setDraftSettings(next);
  const [local, setLocal] = useState<GameState | null>(null);
  const [online, setOnline] = useState<OnlineRoom | null>(null);
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [inspect, setInspect] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [muted, setMutedState] = useState(false);
  const [positions, setPositions] = useState<Record<string, number>>({});
  const [rolling, setRolling] = useState(false);
  const [shownDice, setShownDice] = useState<[number, number] | null>(null);
  const [hopReady, setHopReady] = useState(true);

  const state = online?.game ?? local;
  const you = online?.you ?? null;

  function seedPositions(game: GameState) {
    const next: Record<string, number> = {};
    for (const player of game.players) next[player.id] = player.position;
    setPositions(next);
  }

  useEffect(() => {
    if (!draftSettings) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(draftSettings));
  }, [draftSettings]);

  useEffect(() => {
    if (!local) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(local));
  }, [local]);

  useEffect(() => {
    if (!online?.code || !secret) return;
    const timer = window.setInterval(() => {
      void fetch(`/api/rooms/${online.code}`, { headers: { Authorization: `Bearer ${secret}` } })
        .then((res) => res.json())
        .then((room: OnlineRoom) => {
          if (room.game || room.seats) setOnline({ ...room, secret });
          if (room.game) {
            setPositions((current) => (Object.keys(current).length > 0 ? current : Object.fromEntries(room.game!.players.map((player) => [player.id, player.position]))));
            setScreen((current) => (current === "lobby" ? "game" : current));
          }
        })
        .catch(() => undefined);
    }, 700);
    return () => window.clearInterval(timer);
  }, [online?.code, secret]);

  const rollKey = state?.dice
    ? [
        state.dice[0],
        state.dice[1],
        state.currentIndex,
        state.doublesInRow,
        state.players[state.currentIndex]?.jailTurns ?? 0,
        state.players[state.currentIndex]?.position ?? 0,
        state.lastMove?.path.join(".") ?? "",
      ].join("|")
    : "";

  useEffect(() => {
    if (!rollKey) {
      const clear = window.setTimeout(() => {
        setShownDice(null);
        setRolling(false);
        setHopReady(true);
      }, 0);
      return () => window.clearTimeout(clear);
    }
    const start = window.setTimeout(() => {
      setRolling(true);
      setHopReady(false);
    }, 0);
    const land = window.setTimeout(() => {
      const [first, second] = rollKey.split("|");
      setShownDice([Number(first), Number(second)]);
      setRolling(false);
      setHopReady(true);
    }, 900);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(land);
    };
  }, [rollKey]);

  useEffect(() => {
    if (!state?.lastMove || !hopReady) return;
    const move = state.lastMove;
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      const space = move.path[Math.min(step, move.path.length) - 1];
      setPositions((current) => ({ ...current, [move.playerId]: space }));
      if (step >= move.path.length) window.clearInterval(timer);
    }, 150);
    return () => window.clearInterval(timer);
  }, [state?.lastMove, state?.nextLogId, hopReady]);

  useEffect(() => {
    if (!local || online || rolling) return;
    const actorId = currentActorId(local);
    const actor = local.players.find((player) => player.id === actorId);
    if (!actor?.isAI || local.phase === "ended") return;
    const timer = window.setTimeout(() => {
      const action = chooseAction(local, actor.id);
      if (!action) return;
      const result = applyAction(local, actor.id, action);
      if (result.ok) setLocal(result.state);
    }, 750);
    return () => window.clearTimeout(timer);
  }, [local, online, rolling]);

  async function dispatch(action: Action) {
    setError("");
    if (action.type === "roll") {
      setRolling(true);
      setHopReady(false);
      sfx.dice();
    }
    if (online && secret) {
      const res = await fetch(`/api/rooms/${online.code}/action`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ action }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Action failed.");
        setRolling(false);
        setHopReady(true);
      } else {
        setOnline({ ...body, secret });
        playFor(action);
      }
      return;
    }
    if (!local) return;
    const actor = currentActorId(local);
    if (!actor) return;
    const result = applyAction(local, actor, action);
    if (!result.ok) {
      setError(result.error ?? "Illegal action.");
      setRolling(false);
      setHopReady(true);
    } else {
      setLocal(result.state);
      playFor(action);
    }
  }

  function playFor(action: Action) {
    if (action.type === "buy") sfx.buy();
    if (action.type === "payJail") sfx.jail();
  }

  function startLocal(seats: SeatConfig[]) {
    const game = createGame(seats, settings, Date.now() % 100000);
    setLocal(game);
    setOnline(null);
    seedPositions(game);
    setShownDice(null);
    setScreen("game");
  }

  const savedGame = useSyncExternalStore(subscribeStorage, savedGameSnapshot, noSavedGame);
  const canContinue = Boolean(local) || Boolean(savedGame);

  if (screen === "menu") {
    return (
      <Shell>
        <p className="text-xs tracking-[0.35em] text-amber-200/80">WORLD CITIES</p>
        <h1 className="brand mt-2 text-6xl font-semibold tracking-tight">Monoply</h1>
        <p className="mt-3 max-w-xl text-emerald-50/80">A classic property game across 22 famous cities. Two players can sit down immediately, or host an online table for 2 to 6. Play money only.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="btn-gold rounded-xl px-4 py-2" onClick={() => startLocal(TWO_PLAYER)}>Play 2-player</button>
          <button className="btn-gold rounded-xl px-4 py-2" onClick={() => startLocal(VS_AI)}>Play vs AI</button>
          <button className="btn-ghost rounded-xl px-4 py-2" onClick={() => setScreen("setup")}>Custom table</button>
          <button className="btn-ghost rounded-xl px-4 py-2" disabled={!canContinue} onClick={() => {
            const saved = localStorage.getItem(SAVE_KEY);
            if (!saved) return;
            const restored = JSON.parse(saved) as GameState;
            setLocal(restored);
            setOnline(null);
            seedPositions(restored);
            setScreen("game");
          }}>Continue</button>
          <button className="btn-ghost rounded-xl px-4 py-2" onClick={() => setScreen("settings")}>Settings</button>
          <button className="btn-ghost rounded-xl px-4 py-2" onClick={() => setScreen("rules")}>Rules</button>
        </div>
        <JoinBox onJoined={(room, token) => { setOnline(room); setSecret(token); if (room.game) seedPositions(room.game); setScreen(room.game ? "game" : "lobby"); }} onError={setError} settings={settings} />
        {error && <p className="mt-3 text-rose-300">{error}</p>}
      </Shell>
    );
  }

  if (screen === "settings") {
    return (
      <Shell>
        <h2 className="text-3xl font-semibold">Settings</h2>
        <label className="mt-4 block">Starting cash
          <input className="mt-1 block rounded-lg bg-white/10 px-3 py-2" type="number" value={settings.startingCash} onChange={(event) => setSettings({ ...settings, startingCash: Number(event.target.value) || 1500 })} />
        </label>
        <Toggle label="Free Parking jackpot" checked={settings.freeParkingJackpot} onChange={(freeParkingJackpot) => setSettings({ ...settings, freeParkingJackpot })} />
        <Toggle label="Double salary for landing on GO" checked={settings.doubleStartSalary} onChange={(doubleStartSalary) => setSettings({ ...settings, doubleStartSalary })} />
        <Toggle label="Auctions" checked={settings.auctions} onChange={(auctions) => setSettings({ ...settings, auctions })} />
        <button className="btn-ghost mt-6 rounded-xl px-4 py-2" onClick={() => setScreen("menu")}>Back</button>
      </Shell>
    );
  }

  if (screen === "rules") {
    return (
      <Shell>
        <h2 className="text-3xl font-semibold">Rules</h2>
        <div className="mt-4 max-w-2xl space-y-2 text-emerald-50/80">
          <p>Two to six players circle the board. Roll two dice, buy unowned cities, and collect rent from visitors. Doubles roll again; three doubles in a row sends you to Jail.</p>
          <p>Passing GO pays $200. Leave Jail by rolling doubles, paying $50, or using a Get Out of Jail Free card within three turns.</p>
          <p>A full color set doubles bare rent. Build houses evenly, then a hotel. Railroads pay $25 / $50 / $100 / $200. Utilities pay 4× the dice roll, or 10× if the owner holds both.</p>
          <p>Mortgage for half the price and lift it for 10% more. Trade cities, cash, and jail cards. A player who cannot pay is bankrupt. The last solvent player wins.</p>
        </div>
        <button className="btn-ghost mt-6 rounded-xl px-4 py-2" onClick={() => setScreen("menu")}>Back</button>
      </Shell>
    );
  }

  if (screen === "setup") {
    return <Setup settings={settings} onBack={() => setScreen("menu")} onLocal={startLocal} onHost={async (name, token) => {
      const res = await fetch("/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, token, settings }) });
      const body = await res.json();
      if (!res.ok) { setError(body.error ?? "Could not host."); return; }
      setSecret(body.secret);
      setOnline(body);
      setScreen("lobby");
    }} error={error} />;
  }

  if (screen === "lobby" && online) {
    return (
      <Shell>
        <h2 className="text-3xl font-semibold">Table {online.code}</h2>
        <p className="text-emerald-50/80">Up to 6 players. Share this code.</p>
        <ul className="mt-4 space-y-2">
          {online.seats.map((seat) => <li key={seat.id}>{seat.name} · {TOKEN_LABEL[seat.token]}{seat.isAI ? ` · ${seat.difficulty} AI` : ""}</li>)}
        </ul>
        {online.you === "p1" && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(["easy", "normal", "hard"] as Difficulty[]).map((difficulty) => (
              <button key={difficulty} className="btn-ghost rounded-xl px-3 py-2" onClick={() => void fetch(`/api/rooms/${online.code}/ai`, { method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${secret}` }, body: JSON.stringify({ difficulty }) }).then((res) => res.json()).then((room) => setOnline({ ...room, secret }))}>Add {difficulty} AI</button>
            ))}
            <button className="btn-gold rounded-xl px-3 py-2" onClick={() => void fetch(`/api/rooms/${online.code}/start`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } }).then((res) => res.json()).then((room) => { setOnline({ ...room, secret }); if (room.game) seedPositions(room.game); setScreen("game"); })}>Start</button>
          </div>
        )}
        <button className="btn-ghost mt-4 rounded-xl px-3 py-2" onClick={() => setScreen("menu")}>Back</button>
        {error && <p className="mt-3 text-rose-300">{error}</p>}
      </Shell>
    );
  }

  if (!state) return <Shell><button onClick={() => setScreen("menu")}>Back to menu</button></Shell>;

  const actorId = currentActorId(state);
  const myTurn = !online || actorId === you;
  const canRoll = myTurn && (state.phase === "roll" || state.phase === "jail") && !rolling;
  const deed = inspect !== null ? SPACES[inspect] : null;
  const hovered = hover !== null ? SPACES[hover] : null;

  return (
    <main className="game-shell mx-auto grid max-w-7xl gap-4 p-4 md:grid-cols-[minmax(0,1fr)_320px]">
      <section className="game-board-col">
        <div className="mb-3 flex items-center justify-between">
          <button className="btn-ghost rounded-lg px-3 py-1" onClick={() => setScreen("menu")}>Menu</button>
          <div className="rounded-full bg-black/25 px-3 py-1 text-sm">
            {state.phase === "ended" ? "Game over" : `${state.players[state.currentIndex].name} to play`}
          </div>
          <button className="btn-ghost rounded-lg px-3 py-1" onClick={() => { const next = !muted; setMuted(next); setMutedState(next); }}>{muted || isMuted() ? "Unmute" : "Mute"}</button>
        </div>
        <Board
          state={state}
          positions={positions}
          dice={shownDice ?? state.dice}
          rolling={rolling}
          canRoll={canRoll}
          onRoll={() => void dispatch({ type: "roll" })}
          onInspect={setInspect}
          onHover={setHover}
        />
      </section>
      <aside className="shell-card space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{state.phase === "ended" ? "Game over" : "Table ledger"}</h2>
          {online && <span className="text-sm text-emerald-50/70">{online.code}</span>}
        </div>
        {state.lastCard && <div className="rounded-xl bg-amber-200/10 p-3 text-sm">{state.lastCard.text}</div>}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <p className="text-sm text-emerald-50/80">{statusLine(state, myTurn)}</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-gold rounded-xl px-3 py-2 disabled:opacity-40" disabled={!canRoll} onClick={() => void dispatch({ type: "roll" })}>Roll Dice</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "manage" || state.extraRoll} onClick={() => void dispatch({ type: "endTurn" })}>End turn</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "buy"} onClick={() => void dispatch({ type: "buy" })}>Buy</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "buy"} onClick={() => void dispatch({ type: "declineBuy" })}>{state.settings.auctions ? "Auction" : "Leave"}</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "jail"} onClick={() => void dispatch({ type: "payJail" })}>Pay $50</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "jail"} onClick={() => void dispatch({ type: "useRelease" })}>Use jail card</button>
          <button className="btn-ghost rounded-xl px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "debt"} onClick={() => void dispatch({ type: "payDebt" })}>Pay debt</button>
          <button className="rounded-xl bg-rose-400/20 px-3 py-2 disabled:opacity-40" disabled={!myTurn || state.phase !== "debt"} onClick={() => void dispatch({ type: "bankrupt" })}>Bankrupt</button>
        </div>
        {state.phase === "auction" && myTurn && <AuctionBid onBid={(amount) => void dispatch({ type: "bid", amount })} onPass={() => void dispatch({ type: "passAuction" })} min={(state.auction?.highBid ?? 0) + 1} />}
        {state.trade && state.trade.toId === (you ?? actorId) && (
          <div className="rounded-xl bg-white/10 p-3 text-sm">
            <p>Trade offer: {money(state.trade.offerCash)} for {money(state.trade.requestCash)}.</p>
            <div className="mt-2 flex gap-2">
              <button className="btn-gold rounded-lg px-3 py-1" onClick={() => void dispatch({ type: "acceptTrade" })}>Accept</button>
              <button className="btn-ghost rounded-lg px-3 py-1" onClick={() => void dispatch({ type: "declineTrade" })}>Decline</button>
            </div>
          </div>
        )}
        <TradeForm state={state} disabled={!myTurn} onOffer={(action) => void dispatch(action)} />
        <div className="space-y-2">
          {state.players.map((player) => (
            <div key={player.id} className={`rounded-xl p-2 ${player.id === state.players[state.currentIndex].id ? "bg-amber-200/15 ring-1 ring-amber-200/40" : "bg-black/20"}`}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2"><i className="token-dot" style={{ background: TOKEN_COLOR[player.token] }} />{player.name}{player.id === you ? " · you" : ""}</span>
                <strong>{money(player.cash)}</strong>
              </div>
              <div className="text-xs text-emerald-50/60">{player.bankrupt ? "Bankrupt" : player.inJail ? "Jail" : SPACES[player.position].name}{player.isAI ? ` · ${player.difficulty} AI` : ""}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {Object.entries(state.holdings).filter(([, holding]) => holding.ownerId === player.id).map(([space]) => (
                  <button key={space} className="rounded bg-white/10 px-1 text-[10px]" onClick={() => setInspect(Number(space))}>{SPACES[Number(space)].short}</button>
                ))}
              </div>
              {(!online || player.id === you) && !player.bankrupt && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {Object.entries(state.holdings).filter(([, holding]) => holding.ownerId === player.id).map(([space]) => (
                    <span key={space} className="flex gap-1">
                      <button className="text-[10px] underline" onClick={() => void dispatch({ type: "build", space: Number(space) })}>Build</button>
                      <button className="text-[10px] underline" onClick={() => void dispatch({ type: "sell", space: Number(space) })}>Sell</button>
                      <button className="text-[10px] underline" onClick={() => void dispatch({ type: "mortgage", space: Number(space) })}>Mortgage</button>
                      <button className="text-[10px] underline" onClick={() => void dispatch({ type: "unmortgage", space: Number(space) })}>Lift</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="max-h-40 overflow-auto text-xs text-emerald-50/70">
          {[...state.log].reverse().map((entry) => <p key={entry.id}>{entry.text}</p>)}
        </div>
      </aside>
      {hovered && !deed && (
        <div className="hover-deed">
          <DeedCard space={hovered} />
        </div>
      )}
      {deed && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/60 p-4" onClick={() => setInspect(null)}>
          <div onClick={(event) => event.stopPropagation()}>
            <DeedCard space={deed} />
            <button className="btn-ghost mt-3 rounded-lg px-3 py-1" onClick={() => setInspect(null)}>Close</button>
          </div>
        </div>
      )}
    </main>
  );
}

function DeedCard({ space }: { space: Space }) {
  return (
    <div className="deed-card">
      <div className="deed-band" style={{ background: space.group ? GROUP_COLOR[space.group] : "#3b2714" }} />
      <div className="deed-body">
        <h3>{space.name}</h3>
        {space.price ? <p className="mt-1 text-sm">Price {money(space.price)} · Mortgage {money(space.mortgage ?? 0)}</p> : null}
        {space.rent && (
          <ul>
            <li><span>Base rent</span><strong>{money(space.rent[0])}</strong></li>
            <li><span>Full color set</span><strong>{money(space.rent[0] * 2)}</strong></li>
            <li><span>1 house</span><strong>{money(space.rent[1])}</strong></li>
            <li><span>2 houses</span><strong>{money(space.rent[2])}</strong></li>
            <li><span>3 houses</span><strong>{money(space.rent[3])}</strong></li>
            <li><span>4 houses</span><strong>{money(space.rent[4])}</strong></li>
            <li><span>Hotel</span><strong>{money(space.rent[5])}</strong></li>
            <li><span>House cost</span><strong>{money(space.houseCost ?? 0)}</strong></li>
            <li><span>Mortgage</span><strong>{money(space.mortgage ?? 0)}</strong></li>
          </ul>
        )}
        {space.kind === "hub" && <p className="mt-2 text-sm">Rent $25 / $50 / $100 / $200 for 1–4 railroads.</p>}
        {space.kind === "utility" && <p className="mt-2 text-sm">Rent is 4× the dice roll, or 10× if the owner holds both utilities.</p>}
        {space.tax ? <p className="mt-2 text-sm">Pay {money(space.tax)}.</p> : null}
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center p-6">{children}</main>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="mt-3 flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function statusLine(state: GameState, myTurn: boolean) {
  if (state.phase === "ended") return `${state.players.find((player) => player.id === state.winnerId)?.name ?? "Someone"} wins.`;
  const current = state.players[state.currentIndex];
  if (!myTurn) return `Waiting for ${state.players.find((player) => player.id === currentActorId(state))?.name ?? current.name}.`;
  if (state.phase === "buy" && state.pendingBuy !== null) return `Buy ${SPACES[state.pendingBuy].name}?`;
  if (state.phase === "auction") return `Auction for ${SPACES[state.auction!.space].name}.`;
  if (state.phase === "debt") return `Raise ${money(state.debt?.amount ?? 0)}.`;
  if (state.phase === "jail") return `${current.name} is in Jail.`;
  if (state.extraRoll) return `${current.name} rolled doubles and may roll again.`;
  return `${current.name} · ${state.phase}`;
}

function AuctionBid({ min, onBid, onPass }: { min: number; onBid: (amount: number) => void; onPass: () => void }) {
  const [amount, setAmount] = useState(min);
  return (
    <div className="flex gap-2">
      <input className="w-24 rounded-lg bg-white/10 px-2" type="number" value={amount} onChange={(event) => setAmount(Number(event.target.value))} />
      <button className="btn-gold rounded-lg px-3" onClick={() => onBid(amount)}>Bid</button>
      <button className="btn-ghost rounded-lg px-3" onClick={onPass}>Pass</button>
    </div>
  );
}

function TradeForm({ state, disabled, onOffer }: { state: GameState; disabled: boolean; onOffer: (action: Action) => void }) {
  const from = state.players[state.currentIndex];
  const others = state.players.filter((player) => !player.bankrupt && player.id !== from.id);
  const [toId, setToId] = useState(others[0]?.id ?? "");
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerSpaces, setOfferSpaces] = useState<number[]>([]);
  const [requestSpaces, setRequestSpaces] = useState<number[]>([]);
  const mine = Object.entries(state.holdings).filter(([, holding]) => holding.ownerId === from.id).map(([space]) => Number(space));
  const theirs = Object.entries(state.holdings).filter(([, holding]) => holding.ownerId === toId).map(([space]) => Number(space));
  if (others.length === 0) return null;
  const toggle = (list: number[], space: number, setList: (next: number[]) => void) => {
    setList(list.includes(space) ? list.filter((item) => item !== space) : [...list, space]);
  };
  return (
    <div className="rounded-xl bg-black/20 p-2 text-sm">
      <div className="font-semibold">Trade</div>
      <select className="mt-1 w-full rounded bg-white/10 px-2 py-1" value={toId} onChange={(event) => setToId(event.target.value)}>
        {others.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
      </select>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <input className="rounded bg-white/10 px-2 py-1" type="number" value={offerCash} onChange={(event) => setOfferCash(Number(event.target.value))} />
        <input className="rounded bg-white/10 px-2 py-1" type="number" value={requestCash} onChange={(event) => setRequestCash(Number(event.target.value))} />
      </div>
      <p className="mt-1 text-xs text-emerald-50/60">Offer deeds</p>
      <div className="flex flex-wrap gap-1">{mine.map((space) => <button key={space} className={`rounded px-1 text-[10px] ${offerSpaces.includes(space) ? "bg-amber-300 text-slate-950" : "bg-white/10"}`} onClick={() => toggle(offerSpaces, space, setOfferSpaces)}>{SPACES[space].short}</button>)}</div>
      <p className="mt-1 text-xs text-emerald-50/60">Ask for deeds</p>
      <div className="flex flex-wrap gap-1">{theirs.map((space) => <button key={space} className={`rounded px-1 text-[10px] ${requestSpaces.includes(space) ? "bg-amber-300 text-slate-950" : "bg-white/10"}`} onClick={() => toggle(requestSpaces, space, setRequestSpaces)}>{SPACES[space].short}</button>)}</div>
      <button className="btn-ghost mt-2 rounded-lg px-3 py-1 disabled:opacity-40" disabled={disabled || !toId} onClick={() => onOffer({ type: "proposeTrade", toId, offerCash, requestCash, offerSpaces, requestSpaces, offerCards: from.jailCards, requestCards: [] })}>Propose trade</button>
    </div>
  );
}

function Setup({ settings, onBack, onLocal, onHost, error }: { settings: Settings; onBack: () => void; onLocal: (game: SeatConfig[]) => void; onHost: (name: string, token: TokenId) => void; error: string }) {
  const [seats, setSeats] = useState<SeatConfig[]>(TWO_PLAYER);
  void settings;
  return (
    <Shell>
      <h2 className="text-3xl font-semibold">New table</h2>
      <p className="mt-2 text-emerald-50/80">Two to six players. Local tables share this screen. Online tables use a room code.</p>
      <div className="mt-4 space-y-2">
        {seats.map((seat, index) => (
          <div key={index} className="grid grid-cols-[1fr_auto_auto] gap-2">
            <input className="rounded-lg bg-white/10 px-3 py-2" value={seat.name} onChange={(event) => setSeats(seats.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} />
            <select className="rounded-lg bg-white/10 px-2" value={seat.token} onChange={(event) => setSeats(seats.map((item, itemIndex) => itemIndex === index ? { ...item, token: event.target.value as TokenId } : item))}>
              {TOKENS.map((token) => <option key={token} value={token}>{TOKEN_LABEL[token]}</option>)}
            </select>
            <select className="rounded-lg bg-white/10 px-2" value={seat.isAI ? seat.difficulty : "human"} onChange={(event) => {
              const value = event.target.value;
              setSeats(seats.map((item, itemIndex) => itemIndex === index ? { ...item, isAI: value !== "human", difficulty: value === "human" ? item.difficulty : value as Difficulty } : item));
            }}>
              <option value="human">Human</option>
              <option value="easy">Easy AI</option>
              <option value="normal">Normal AI</option>
              <option value="hard">Hard AI</option>
            </select>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-ghost rounded-xl px-3 py-2" disabled={seats.length >= MAX_PLAYERS} onClick={() => setSeats([...seats, { name: `Player ${seats.length + 1}`, token: TOKENS[seats.length], isAI: false, difficulty: "normal" }])}>Add seat</button>
        <button className="btn-ghost rounded-xl px-3 py-2" disabled={seats.length <= 2} onClick={() => setSeats(seats.slice(0, -1))}>Remove seat</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-gold rounded-xl px-4 py-2" onClick={() => onLocal(seats)}>Start local table</button>
        <button className="btn-ghost rounded-xl px-4 py-2" onClick={() => onHost(seats[0].name, seats[0].token)}>Host online table</button>
        <button className="btn-ghost rounded-xl px-4 py-2" onClick={onBack}>Back</button>
      </div>
      {error && <p className="mt-3 text-rose-300">{error}</p>}
    </Shell>
  );
}

function JoinBox({ onJoined, onError, settings }: { onJoined: (room: OnlineRoom, secret: string) => void; onError: (message: string) => void; settings: Settings }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  void settings;
  return (
    <div className="shell-card mt-8 rounded-2xl p-4">
      <h2 className="font-semibold">Join an online table</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <input className="rounded-lg bg-white/10 px-3 py-2" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} />
        <input className="rounded-lg bg-white/10 px-3 py-2" placeholder="CODE" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
        <button className="btn-ghost rounded-xl px-3 py-2" onClick={() => {
          void (async () => {
            for (const token of TOKENS) {
              const res = await fetch(`/api/rooms/${code}/join`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, token }) });
              const body = await res.json();
              if (res.ok) {
                onJoined(body, body.secret);
                return;
              }
              if (!String(body.error ?? "").includes("token")) {
                onError(body.error ?? "Could not join.");
                return;
              }
            }
            onError("That table is full.");
          })();
        }}>Join</button>
      </div>
    </div>
  );
}
