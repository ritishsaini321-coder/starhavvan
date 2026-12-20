import { GROUP_COLOR, SPACES } from "../engine/board";
import type { GameState } from "../engine/types";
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

export function Board({
  state,
  positions,
  onInspect,
}: {
  state: GameState;
  positions: Record<string, number>;
  onInspect: (space: number) => void;
}) {
  return (
    <div className="board" role="grid" aria-label="Starhaven board">
      {SPACES.map((space) => {
        const pos = gridPos(space.index);
        const holding = state.holdings[String(space.index)];
        const owner = state.players.find((player) => player.id === holding?.ownerId);
        const here = state.players.filter((player) => !player.bankrupt && (positions[player.id] ?? player.position) === space.index);
        return (
          <button
            key={space.index}
            type="button"
            className={`space kind-${space.kind} side-${pos.side}`}
            style={{ gridRow: pos.row, gridColumn: pos.col }}
            onClick={() => onInspect(space.index)}
          >
            {space.group && <span className="band" style={{ background: GROUP_COLOR[space.group] }} />}
            <span className="space-name">{space.short}</span>
            {space.price ? <span className="space-price">{space.price}</span> : null}
            {space.tax ? <span className="space-price">{space.tax}</span> : null}
            {holding && holding.houses > 0 && (
              <span className="text-[10px] text-emerald-300">{holding.houses === 5 ? "◆" : "▮".repeat(holding.houses)}</span>
            )}
            {owner && <span className="token-dot absolute right-1 top-3" style={{ background: TOKEN_COLOR[owner.token] }} />}
            {holding?.mortgaged && <span className="text-[9px] text-amber-200">Mortgaged</span>}
            <span className="mt-auto flex gap-0.5 pb-0.5">
              {here.map((player) => (
                <span key={player.id} className="token-dot" style={{ background: TOKEN_COLOR[player.token] }} title={player.name} />
              ))}
            </span>
          </button>
        );
      })}
      <div className="flex flex-col items-center justify-center text-center" style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}>
        <div className="text-xs tracking-[0.35em] text-sky-200/70">STARHAVEN</div>
        <div className="mt-2 text-3xl font-semibold">Colony ring</div>
        <div className="mt-2 text-sm text-slate-300">Play credits only</div>
      </div>
    </div>
  );
}