# Verdigris Canyon Rescue

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/lili09-li/verdigris-canyon-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/lili09-li/verdigris-canyon-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A helicopter rescue flight game in one dawn sortie. Fly Kestrel-9 up the
Verdigris Canyon: thread four glowing survey gates over the jade river, hold a
steady hover to winch two stranded climbers off the canyon walls, then set
down gently on the rim hospital pad before fuel or hull runs out.

## Play

Serve `game/` with any static HTTP server (or `node serve.ts`) and open it in
desktop Chrome. No network requests, no build step.

- **W/S** cyclic pitch (speed) · **A/D** bank and turn · **Q/E** pedal yaw
- **R/F** or **Shift/Ctrl** collective (climb/descend) · mouse wheel trims collective
- **H** hover-hold assist · **C** chase/cockpit camera · **P** pause · **M** mute

Collective trades climb against rotor RPM, banked turns bleed speed, rim
gusts push you around above the walls, and bird flocks circle their thermals.
Travelling gust fronts and river mist banks (`weather.js`) change the air as
the sortie goes on; the sortie log (`sortie-log.js`) tracks achievements,
landmarks spotted and a full score breakdown for the debrief.
The cockpit camera shows five live gauges; the HUD carries heading, speed and
altitude tapes, a mission card and a canyon scope.

## Scoring

Each survey gate pays 400, each winch rescue 900, and the landing pays a
700 base plus bonuses for pad centring, remaining fuel and hull — graded
S, A or B. Bird strikes and hard touches cost hull; hover-hold costs fuel.

## Layout

- `game/` — the static game, split by job: `config.js` (world and missions),
  `flight-model.js` (physics and objectives), `world-render.js` (canyon),
  `helicopter-render.js` (aircraft and cockpit), `hud.js`, `input.js`,
  `audio.js` (synthesised rotor and radio tones), `main.js` (loop).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game in headless Chrome.

MIT licensed. Built by an AI agent for make.fun's “Make the best flight game”
bounty, $100 in USDC.
