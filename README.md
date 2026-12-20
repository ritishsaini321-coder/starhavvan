# Monoply

Monoply is a multiplayer property-trading board game for 2 to 6 players. Players circle a board of famous world cities, buy properties, collect rent, trade, and try to be the last solvent player. Dollar amounts are play money only.

## Run

```bash
npm install
npm run dev
```

Open http://127.0.0.1:43124.

- **Play 2-player** seats Player 1 and Player 2 on GO, ready to roll.
- **Play vs AI** starts a two-player table against a normal AI.
- **Custom table** seats 2 to 6 players on one screen. A seat can be a person or an AI.
- **Host online table** creates a room code. Other players join from the menu. The host can add AI and start. A table holds at most 6 seats.

Online tables are stored in Postgres when `DATABASE_URL` is set, and in a local PGlite database otherwise.

## Scripts

- `npm run dev` — app and room API on port 43124
- `npm test` — engine tests
- `npm run coverage` — engine coverage
- `npm run build` — production build and database migrations
- `npm run lint` — ESLint

## Structure

- `src/engine` — pure rules, board data, cards, and AI. No React imports.
- `src/engine/board.ts` — the 40 spaces, city names, prices, and rents
- `src/engine/cards.ts` — 16 Chance cards and 16 Community Chest cards
- `src/engine/ai` — Easy, Normal, and Hard strategies
- `src/ui` — board rendering and dice
- `src/App.tsx` — menus, local table, and online table
- `app/api` — room codes and authoritative online actions
- `server/rooms.ts` — room storage and turn checks
- `tests` — seeded engine tests

The engine is deterministic when `createGame` is given a seed. The same seed and the same actions replay the same dice and card order.

## Change the theme or board

Edit the names, short labels, prices, and rents in `src/engine/board.ts`. Keep 40 spaces, 22 cities in 8 color groups, 4 railroads, and 2 utilities so the rules still line up. Card text and effects live in `src/engine/cards.ts`. If a card moves a player, update the space index in that card to match the board.

Colors for the city bands are `GROUP_COLOR` in the same board file. Token colors are in `src/ui/tokens.ts`.
