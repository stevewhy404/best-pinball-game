# Nova Drift Pinball

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/stevewhy404/best-pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/stevewhy404/best-pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

An original neon space pinball game for the make.fun "Make the best pinball
game" competition. It runs entirely from static files in a desktop browser —
no build step, no network request, no library. Every sound is synthesized live
with WebAudio, and the physics is a small hand-rolled circle engine.

## How to play

Serve the game and open it, or just open `game/index.html` from any static
server:

```sh
node serve.ts
# open http://localhost:8080
```

- **Z / Left arrow** — left flipper (or click the left half of the screen)
- **/ / Right arrow** — right flipper (or click the right half)
- **Hold Space** — charge the plunger, **release** — launch the ball
- **P** pause, **M** mute, **N** nudge the table

You get 3 balls. Keep the ball alive, light all four **NOVA** rollover lanes
for +5,000 and a higher multiplier (up to x5), ride the **ramp** for +1,000,
clear the three drop targets for +1,500, and hit the skill shot off the launch
for +2,500. Bumpers pay 100, slingshots 50, lanes 250, the spinner 100 a spin.
Whatever is lit when a ball drains is banked as a bonus.

## Layout

- `main.ts` — the program that hands the game in: copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts`.
- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — table size, scoring, tuning and palette in one place.
- `game/src/random.js` — the seeded generator behind the star field and shots.
- `game/src/audio.js` — all sound, synthesized with WebAudio; no audio files.
- `game/src/physics.js` — circle-vs-segment and circle-vs-circle collision.
- `game/src/table.js` — the table itself: walls, bumpers, lanes, targets,
  slingshots, spinner, ramp and plunger.
- `game/src/game.js` — screens, the fixed-step simulation, scoring and rules.
- `game/src/render.js` — everything the eye sees: table, ball, panels, overlays.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the `?shot=start|play|end` scenes the screenshots come
  from: real games played forward by the autopilot from a fixed seed.
- `game/src/main.js` — boot and the one loop.
- `screenshots/` — three real renders of the game's own code, taken in headless
  Chromium from the `?shot=` scenes.
- `serve.ts` — a tiny static server for local play.

## License

MIT — see `LICENSE`.
