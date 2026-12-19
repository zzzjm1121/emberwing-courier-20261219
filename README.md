# Emberwing Courier — Sky Ring Run

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-22%2B-green.svg)](https://nodejs.org)
[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/zzzjm1121/emberwing-courier-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/zzzjm1121/emberwing-courier-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

An original mail-plane flight game over a river valley. Thread the glowing
sky-rings in order, mind the fuel gauge, drop the mail crate on the meadow
mark, and grease her onto Ember Field — gear down, nose straight, sink gentle.

## Sorties

1. **Ring Run at Dawn** — 8 rings over the river, then land. A gentle first post round.
2. **Canyon Mail** — 10 low rings through the gorge in a crosswind; drop the
   mail crate (**X**) on the marked meadow before landing.
3. **Storm Landing at Dusk** — 6 rings in gusting dusk air on a short tank.

## How to fly

- **↑ / ↓** pitch · **← →** or **A / D** bank into a turn (steep banks bleed speed)
- **W / S** throttle · **SPACE** boost (fast, thirsty)
- **G** landing gear · **F** flaps (lower the stall, slow the approach)
- **X** drop the mail crate · **C** chase view ⇄ cockpit with lit gauges
- **Mouse drag** steers like a stick · **P** pause · **M** mute · **H** handbook · **R** restart

Altitude, speed and heading stay on the HUD in both cameras: compass tape,
speed and altitude tapes, throttle/fuel/hull bars, a valley chart with the
rings and runway, and warnings for stall, low fuel and gear-up approaches.
Stall her and the nose drops; run the tank dry and you glide; arrive sideways,
gear-up or falling like a piano and the valley keeps her. Landings are graded
from *greased* to *heavy*, and the debrief stamps your postal rank.

## Run it

No build step, no dependencies, no network requests — static files under `game/`.

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server. Add `?seed=123` for a
different ring layout, or `?shot=title|ring|cockpit|landing` for staged scenes.

To produce the make.fun dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — missions, palettes, tuning
- `game/src/world.js` — deterministic terrain, river, rings, runway
- `game/src/flight.js` — flight model, stall, landing judgement
- `game/src/render.js` — sky, faceted terrain, runway, rings, clouds
- `game/src/aircraft.js` — the Emberwing and her instrument panel
- `game/src/hud.js` — tapes, compass, valley chart, title/help/debrief
- `game/src/input.js` / `game/src/audio.js` — keyboard+mouse, synthesised sound
- `game/src/main.js` — sortie flow, scoring, screenshot scenes
- `main.ts` / `serve.ts` — dossier builder / local static server
- `screenshots/` — ring run, title, cockpit and landing renders

Verified headless with an autopilot: all three sorties thread every ring and
land (Ring Run 136 s of 150 par, Canyon Mail 149 s of 185, Storm Landing
reaches the strip on 15% fuel).

MIT licensed. Built as an entry for a [make.fun](https://make.fun) flight-game bounty.
