# StarBuggy Challenge Screens

Isolated sandbox and showcase repository for **StarBuggy** (a Targ arcade remake) Challenge Screens — enemy-free "palate cleanser" bonus boards focused on precision steering and speed-running.

Live site: **https://r2dhue.github.io/challenge/**

## Challenge Screen #1: `STARBUGGY`
- Same 8×8 maze proportions, blue roads, fuchsia rounded frame, and 8×8 driving pacing (`66.67` game units/sec) as the main game, with zero enemies and plain solid yellow non-letter buildings.
- Nine lettered buildings spell **STARBUGGY**: `S` starts in the lowest-left corner beside the StarBuggy, continuing diagonally up-right (`T, A, R, B, U, G, G`) to the top-right corner, with `Y` directly below the second `G`.
- Drive around all four sides of a lettered building in one continuous motion to fill its vector outline solid with color.
- Tire tracks are laid **only** around lettered buildings to keep the rest of the board spotless.
- Stopping, stalling, reversing, or leaving the building's loop breaks the lap and causes the laid paint to evaporate (alpha fade).
- Records elapsed completion time, best time, recent run history (`localStorage`), and a **PERFECT** badge when every letter is painted with zero broken laps.

## Architecture
- **Zero outside libraries or frameworks** in shipped code (pure ES modules, Canvas 2D at full device pixel ratio, Web Audio synthesis, Gamepad API, Pointer/Touch events).
- **Separated layers** ready for future native ports (Godot + Rust, Swift, Kotlin):
  - `data/screens.json` — Data-driven screen definitions (word, letter coordinates, colors, par time).
  - `engine/sim/` — Pure deterministic 60 Hz simulation (`config.js`, `maze.js`, `state.js`, `step.js`) with zero DOM dependencies.
  - `engine/render/` — Resolution-independent Canvas 2D renderer (`canvas2d.js`) and geometric vector letter paths (`letters.js`).
  - `engine/input/` — Touch thumb D-pad, playfield swipes, keyboard (Arrows / WASD), and Xbox Gamepad API.
  - `engine/audio/` — Pure Web Audio synthesizer (`synth.js`, zero copyrighted assets).

## URL Parameters
| Parameter | Default | Description |
|---|---|---|
| `?timer=1` | `0` (off) | Show and enforce the countdown timer at the top of the screen |
| `?timelimit=<sec>` | `45` | Countdown duration in seconds when `?timer=1` is active |
| `?turnbuffer=<ms>` | `260` | Buffered turn memory window in ms (`0` disables turn buffering) |
| `?speed=<factor>` | `1` | Speed multiplier on top of the 8×8 pacing (`66.67` game units/sec) |
| `?paint=<color>` | `pink` | Tire-track & letter fill color: `pink` (`#FF4FA8`), `yellow` (`#EFFF00`), `green` (`#39FF14`), `cyan`, `orange`, or any 6-digit hex |
| `?order=1` | `0` (off) | Require painting letters strictly in sequence (default allows any order while highlighting the next letter) |
| `?look=<name>` | `blue` | Board palette: `blue`, `black`, or `night` |
| `?screen=<id>` | `starbuggy` | Challenge Screen ID from `data/screens.json` |
| `?muted=1` | `0` | Start with audio muted |

## Controls
- **Touch (iPad / iPhone PWA):** On-screen thumb D-pad (slide thumb smoothly across directions without lifting) or swipe anywhere on the playfield.
- **Keyboard:** Arrow keys or `WASD` to steer, `Space`/`Enter` to start or replay, `P` to pause, `R` to restart, `M` to mute.
- **Xbox Controller:** D-pad or left stick to steer, `A` to start/replay, `Start` to pause.
