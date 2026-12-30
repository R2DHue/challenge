# StarBuggy Challenge Screens

Isolated, all-native Challenge Screens for **StarBuggy** — zero ROM, zero enemies, zero third-party libraries (browser built-ins only: Canvas 2D, Web Audio, Gamepad API, Service Worker PWA).

Live: **https://r2dhue.github.io/challenge/**

## Gameplay

- **Paint in order:** Drive all four sides around each lettered building in one continuous motion, following the word from first letter to last.
- **Clean board:** Plain solid yellow blocks with outlined vector letters. Paint tracks appear only around lettered buildings.
- **Broken laps:** Hesitate, reverse, or leave the loop and the paint evaporates (alpha fade).
- **Out-of-order loops:** Painting around the wrong letter still lays paint, but closing the loop turns the track **black with a thin white outline**, plays the **WRONG** buzzer (`sounds/wrong.mp3`), and rapidly unwinds the track in the reverse direction it was painted. The letter stays unfilled and the run loses **PERFECT**.
- **Early-level hints:** On early levels (Levels 1–6, `hints: true`), a wrong loop flashes the expected next yellow block white several times. High levels (Levels 7–19, `hints: false`) give no hints.
- **Controls:** Main-game 4-way on-screen joystick (6.5% center dead zone, 1.15× axis hysteresis, 26px outer touch ring, no left-side buttons, no double-tap brake), playfield swipes, Arrow keys / WASD, and Xbox / standard Gamepad.
- **Records:** Best time, best PERFECT time, and recent run history are saved per level in `localStorage`. Countdown timer is off by default while real completion times are logged.

## Levels (19)

| Level | Word | Path Shape | Hints |
|---:|---|---|---|
| 1 | STARBUGGY | diagonal-hook | Yes |
| 2 | HUMANOID | row (row 4) | Yes |
| 3 | SPACEMEN | col (col 0) | Yes |
| 4 | UNIVERSE | diagonal | Yes |
| 5 | ASTEROID | v | Yes |
| 6 | NEUTRINO | inv-v | Yes |
| 7 | GALAXIES | row (row 0) | No |
| 8 | STARSHIP | col (col 7) | No |
| 9 | INFINITY | v (shifted) | No |
| 10 | VOYAGERS | inv-v (shifted) | No |
| 11 | NEUTRONS | col (col 2) | No |
| 12 | VELOCITY | row (row 7) | No |
| 13 | SUNSPOTS | diagonal | No |
| 14 | ORBITERS | v (shifted) | No |
| 15 | BOOSTERS | col (col 5) | No |
| 16 | VISITORS | inv-v (shifted) | No |
| 17 | PEACEFUL | row (row 2) | No |
| 18 | EXOMOONS | col (col 1) | No |
| 19 | ISOTROPY | v (shifted) | No |

`data/screens.json` reserves `supportedPathShapes` for future 9- and 10-letter levels (`L`, `M`, `W`, `N`, `Z`).

## URL Parameters

- `?level=N` — Jump directly to level `N` (1–19).
- `?screen=<id>` — Jump to a level by word id (e.g. `?screen=asteroid`).
- `?order=1` / `?order=0` — Enforce in-order painting (default `1`).
- `?hints=1` / `?hints=0` — Override per-level hint setting.
- `?turnbuffer=<ms>` — Turn memory duration in milliseconds (default `260`, `0` = off).
- `?paint=pink|yellow|green|cyan|orange|#RRGGBB` — Override paint color.
- `?timer=1` — Enable countdown timer (default off).
- `?timelimit=<sec>` — Countdown duration in seconds when `?timer=1`.
- `?speed=<factor>` — Speed multiplier (`0.25`–`3.0`, default `1.0`).
- `?look=blue|black|night` — Board color look (default `blue`).
- `?muted=1` — Start muted.

## Architecture & Tests

- `data/screens.json` — Ordered level definitions, paths, start positions, and per-level `hints`.
- `engine/sim/` — Pure, deterministic 60 Hz simulation (`config.js`, `maze.js`, `state.js`, `step.js`).
- `engine/render/` — Resolution-independent Canvas 2D renderer (`canvas2d.js`, `letters.js`).
- `engine/input/input.js` — Main-game 4-way joystick, swipes, keyboard, and Gamepad.
- `engine/audio/synth.js` — Web Audio synthesizer + preloaded `sounds/wrong.mp3` buffer.
- `tests/sim.test.mjs` — Run with `node --test tests/sim.test.mjs`.
