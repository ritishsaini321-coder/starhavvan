"use client";

import { GROUP_COLOR, SPACES, money } from "../engine/board";
import type { GameState } from "../engine/types";
import { DicePair } from "./Dice";
import { TOKEN_COLOR } from "./tokens";

function gridPos(index: number): { row: number; col: number; side: string } {
  if (index === 0) return { row: 11, col: 11, side: "corner" };
  if (index <= 9) return { row: 11, col: 11 - index, side: "bottom" };
  if (index === 10) return { row: 11, col: 1, side: "corner" };
  if (index <= 19) return { row: 11 - (index - 10), col: 1, side: "left" };
  if (index === 20) return { row: 1, col: 1, side: "corner" };
  if (index <= 29) return { row: 1, col: index - 19, side: "top" };
  if (index === 30) return { row: 1, col: 11, side: "corner" };
  return { row: index - 29, col: 11, side: "right" };
}

function spacePriceLine(space: (typeof SPACES)[number]): string | null {
  if (space.kind === "property" && space.price && space.rent) {
    return `${money(space.price)} · Rent ${money(space.rent[0])}`;
  }
  if ((space.kind === "hub" || space.kind === "utility") && space.price) {
    return money(space.price);
  }
  if (space.tax) return money(space.tax);
  if (space.kind === "start") return "Collect $200";
  return null;
}

export function Board({
  state,
  positions,
  dice,
  rolling,
  canRoll,
  onRoll,
  onInspect,
  onHover,
}: {
  state: GameState;
  positions: Record<string, number>;
  dice: [number, number] | null;
  rolling: boolean;
  canRoll: boolean;
  onRoll: () => void;
  onInspect: (space: number) => void;
  onHover: (space: number | null) => void;
}) {
  const current = state.players[state.currentIndex];
  return (
    <div className="board-scroll">
    <div className="board" role="grid" aria-label="Monoply board">
      {SPACES.map((space) => {
        const pos = gridPos(space.index);
        const holding = state.holdings[String(space.index)];
        const owner = state.players.find((player) => player.id === holding?.ownerId);
        const here = state.players.filter(
          (player) => !player.bankrupt && (positions[player.id] ?? player.position) === space.index,
        );
        const priceLine = spacePriceLine(space);
        return (
          <button
            key={space.index}
            type="button"
            className={`space kind-${space.kind} side-${pos.side}`}
            style={{ gridRow: pos.row, gridColumn: pos.col }}
            onClick={() => onInspect(space.index)}
            onMouseEnter={() => onHover(space.index)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(space.index)}
            onBlur={() => onHover(null)}
          >
            {space.group && <span className="band" style={{ background: GROUP_COLOR[space.group] }} />}
            <span className="space-name space-name-full">{space.name}</span>
            <span className="space-name space-name-short">{space.short}</span>
            {priceLine ? <span className="space-price space-price-full">{priceLine}</span> : null}
            {space.kind === "property" && space.price && space.rent ? (
              <span className="space-price space-price-compact">{money(space.price)}<br />Rent {money(space.rent[0])}</span>
            ) : priceLine ? (
              <span className="space-price space-price-compact">{priceLine}</span>
            ) : null}
            {holding && holding.houses > 0 && (
              <span className="buildings" aria-label={holding.houses === 5 ? "Hotel" : `${holding.houses} houses`}>
                {holding.houses === 5 ? <i className="hotel" /> : Array.from({ length: holding.houses }, (_, i) => <i key={i} className="house" />)}
              </span>
            )}
            {owner && <span className="owner-pip" style={{ background: TOKEN_COLOR[owner.token] }} title={`${owner.name} owns this`} />}
            {holding?.mortgaged && <span className="mortgaged">Mortgaged</span>}
            <span className="tokens">
              {here.map((player) => (
                <span
                  key={player.id}
                  className={`token-dot ${player.id === current.id ? "token-active" : ""}`}
                  style={{ background: TOKEN_COLOR[player.token] }}
                  title={player.name}
                />
              ))}
            </span>
          </button>
        );
      })}
      <div className="board-center" style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}>
        <div className="board-kicker">WORLD TOUR</div>
        <div className="board-title">MONOPLY</div>
        <p className="turn-banner">
          {state.phase === "ended"
            ? `${state.players.find((player) => player.id === state.winnerId)?.name ?? "Someone"} wins`
            : `${current.name}'s turn`}
        </p>
        <div className="dice-tray">
          <DicePair dice={dice} rolling={rolling} />
          <button
            type="button"
            className="roll-btn"
            disabled={!canRoll || rolling}
            onClick={onRoll}
          >
            {rolling ? "Rolling…" : "Roll Dice"}
          </button>
        </div>
        <div className="board-footnote">Play money only</div>
      </div>
    </div>
    </div>
  );
}
