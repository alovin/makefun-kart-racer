# Neon Orchard Kart Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/alovin/makefun-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/alovin/makefun-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original 8-kart arcade racer in the browser: five laps around a neon
orchard circuit against seven rivals, with a starting grid under the gantry,
`?` item crates, drift boosts, spark mines, bubble shields, a magnet star
for comebacks, boost pads, a dirt shortcut through the hairpin, a live lap
counter, standings and minimap — and a chequered finish you can cross first.

Entered in the make.fun bounty
[best-kart-racer-game-20261222-1600](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # http://localhost:8080
```

- **WASD / arrow keys** — drive
- **SHIFT** — drift; release after the charge bar fills for a mini-boost
- **SPACE / E** — use your item (chili boost, bubble shield, spark mine, magnet star)
- **P** pause · **M** mute · **R** restart
- Mouse/touch pedals under the canvas work too.

Grass slows you down. The dirt cut across the orchard hairpin is shorter but
slower — take it with a boost. Trailing racers draw stronger items, so no
race is settled until the line.

## Layout

- `game/` — the static game (no build step, no network requests)
  - `game/src/track.js` — circuit spline, surfaces, shortcut, crates and pads
  - `game/src/karts.js` — kart physics, rival AI, items and lap timing
  - `game/src/render.js` — scenery, road, karts and effects
  - `game/src/hud.js` — lap/position/item HUD, minimap, title and results
  - `game/src/input.js`, `game/src/audio.js`, `game/src/config.js`
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (grid, race, items, finish)

MIT licensed. All art, names and sounds are original and drawn/synthesized
in code.
