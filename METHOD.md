# STARFALL PROSPECTOR — METHOD

## What it is

A complete 2D space exploration game in static files (`game/`, no build step, no
network). One ship, one sector, three star systems (Helio Gate, Vermilion Reach,
The Pale), 12 planets, 5 ores, 3 stations with different prices, 9 contracts,
8 hidden discoveries, 6 upgrades x 2 tiers, 6 medals, a ship log, a star map and
a minimap. Seed 20261204 makes the sector deterministic.

## The loop

Thrust costs fuel; coasting is free — so a route is a fuel decision. Mine
asteroids (hold E), haul ore to the station that pays best (Aurum 1.6x at
Vermilion, Voidglass 1.8x at the Pale), buy fuel and upgrades, take contracts
with sol deadlines. Scan (F) reveals hidden discoveries and rich rocks; each
discovery logs, pays and changes the map. Survey all 12 planets to win.

## Judge criteria, mapped

1. **Complete game in screenshots** — ship, planets, resource figure (cargo +
   credits + fuel), and the ship log are all on screen in every frame.
2. **Fun and depth** — fuel + sol deadlines make routes decisions; discoveries
   reveal richer fields; the map rewards going further (Voidglass only in the Pale).
3. **Feel and polish** — visible thrust flame + drift trail, scan pulses that
   answer with real reveals, discovery banners that land.
4. **Look and originality** — 12 named planets with distinct palettes, a
   recognisable dart-with-solar-wings ship, an interface that fits the fiction.
   All names, art and sounds are original.
5. **Structure** — one file per job in `game/src/`, named for what it does
   (`config`, `random`, `world`, `ship`, `scan`, `economy`, `log`, `render`,
   `input`, `shots`, `audio`, `main`).

## Screenshots

Four real renders of the game's own code, via `?shot=` states (the kit starter's
pattern): `1-cover.jpg` (busiest flight moment), `2-map.jpg` (star map),
`3-trade.jpg` (docked trade), `4-discovery.jpg` (Ancient Beacon found).
Captured with Playwright at 1280x800, JPEG, no edits.

## Validation

- Playwright end-to-end: page loads with 0 console errors; thrust burns fuel;
  scan reveals; mining fills cargo; docking opens the trade board; a contract
  accepts and completes; survey counts to 12 and triggers the win state.
- `main.ts` run twice into fresh output dirs: byte-identical `/output`
  (dossier.json included), exit 0.
- Grader parity: Node 22/24 stdlib only, no network at runtime, `/output`
  never deleted (only its entries), run well inside 10 s.
