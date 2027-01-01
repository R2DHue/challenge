# StarBuggy Challenge Screens

Isolated, all-native Challenge Screens for **StarBuggy** — zero ROM, zero enemies, zero third-party libraries (browser built-ins only: Canvas 2D, Web Audio, Gamepad API, Service Worker PWA).

Live: **https://r2dhue.github.io/challenge/**

## Gameplay

- **Paint in order:** Drive all four sides around each lettered building in one continuous motion, following the word from first letter to last.
- **Clean board:** Plain solid yellow blocks with outlined vector letters. Paint tracks appear only around lettered buildings.
- **Broken laps:** Hesitate, reverse, or leave the loop and the paint evaporates (alpha fade).
- **Out-of-order loops:** Painting around the wrong letter still lays paint, but closing the loop turns the track **black with a thin white outline**, plays the **WRONG** buzzer (`sounds/wrong_gentler.mp3`), and rapidly unwinds the track in the reverse direction it was painted. The letter stays unfilled and the run loses **PERFECT**.
- **Early-level hints:** On early levels (Levels 1–6, `hints: true`), a wrong loop flashes the expected next yellow block white several times. High levels (Levels 7–19, `hints: false`) give no hints.
- **Controls:** Main-game 4-way on-screen joystick (6.5% center dead zone, 1.15× axis hysteresis, 26px outer touch ring, no left-side buttons, no double-tap brake), playfield swipes, Arrow keys / WASD, and Xbox / standard Gamepad.
- **Records:** Best time, best PERFECT time, and recent run history are saved per level in `localStorage`. Countdown timer is off by default while real completion times are logged.

## StarBuggy Speed

Edit **`STARBUGGY_SPEED_PERCENT` on line 11 of [`engine/sim/config.js`](./engine/sim/config.js)**.
This single setting controls the constant driving speed on every Challenge Screen.

- `100` = original standard speed: 66.67 game units per second on the 8×8 board.
- `90` = 10% slower: 60 game units per second.
- `88.875` = 11.125% slower. Decimal values work.
- `70` = 30% slower: 46.67 game units per second (current setting).
- `110` = 10% faster.

Enter only a number greater than 0, without quotes or a percent sign, then commit the change.
Challenge driving has no inertia. Slowing the car makes completion times longer, which affects
time-based bonus points and any future countdown. The countdown is still off by default.

## Steering

Touch, keyboard, Xbox analog stick, and Xbox D-pad all use the same queued-turn rules.
Hold the next direction before reaching an intersection: the StarBuggy keeps driving at
constant speed and turns at the first intersection where that turn is possible.
A held turn never expires. Unlike the main game, holding a perpendicular direction on a
Challenge Screen does not stop the car against a wall.

If the StarBuggy has just turned, queuing the next direction immediately afterward waits
for the following intersection instead of pulling the car back to the corner just used.
If the car drove straight past an intersection, pressing a new direction up to **150 ms**
later still snaps back and takes that turn, preserving an active painting lap.
The late-turn distance is capped at 45% of one block.
Controls are read on every 60 Hz simulation step; brief presses between steps are remembered,
and fresh controller snapshots are also read on every display refresh.

Xbox settings in [`engine/sim/config.js`](./engine/sim/config.js):
- `GAMEPAD_STICK_DEADZONE = 0.28` ignores drift near the center of the left stick.
- `GAMEPAD_STICK_HYSTERESIS = 1.35` keeps the current direction until the other axis is clearly stronger.

An active D-pad takes priority over the stick; releasing the D-pad returns control to the stick.
See [the Challenge rulebook](./docs/rulebook.md) for the complete steering and boundary rules.

## Movement Music

Original movement tunes can play while the StarBuggy moves. The default is **A**, a short revised loop.
Each tune has a steady tempo and a continuous eighth-note accompaniment.
The music stops shortly after the car stops, and resumes from the same position.
Stops shorter than `MOVE_MUSIC_STOP_HOLD_MS` do not interrupt it.
Pause, leaving the page, mute, and the end of a level stop it immediately.
Restarting or changing levels starts the selected tune from the beginning.

- **A — bright and bouncy, short loop (default):** 4 bars, about 6.5 seconds. Bars 1-2 state the first stanza of the earlier A in C major. Bars 3-4 repeat that same melody a whole step higher, in D major, with the bass and arpeggio lifted by the same whole step, plus a third-below harmony, an octave shimmer, and the low tuba bounce. The previous default, which lifted the repeat a fourth into F major, remains available as **A3** (?tune=A3). The earlier 8-bar A remains available as **A1** (?tune=A1). ?tune=A2 selects A3.
- **B — sweet and lyrical:** F major, 144 BPM, I–vi–IV–V, ABAC.
- **C — jaunty:** G major, 140 BPM, I–IV–I–V, AABA.

Tune A's low tuba alternates C2 and G2 on every quarter-note beat, the same two notes in both halves. Each note lasts 110% of an eighth note (about 223 ms at 148 BPM), with a soft 10 ms attack and a gentle release. By default it enters with a pickup at the end of bar 2 and plays through bars 3-4. Set `MOVE_MUSIC_TUBA_FROM_START = true`, or open the game with `?tuba=start`, to play it from bar 1.

Settings in [`engine/sim/config.js`](./engine/sim/config.js):
- `MOVE_MUSIC_ON = true` — Enable or disable movement music.
- `MOVE_MUSIC_VOLUME = 0.45` — Music volume, from 0 to 1.
- `MOVE_MUSIC_TEMPO_BPM = 0` — `0` uses the selected tune's own tempo. A positive value overrides it.
- `MOVE_MUSIC_FAST_ON = false` — Enable the faster version of the same tune.
- `MOVE_MUSIC_FAST_MULTIPLIER = 1.5` — Faster-version tempo multiplier.
- `MOVE_MUSIC_TUNE = 'A'` — Choose `'A'` (revised short loop, default), `'A1'` (earlier 8-bar A), `'B'`, or `'C'`.
- `MOVE_MUSIC_STOP_HOLD_MS = 320` — Keep playing through stops shorter than this many milliseconds.
- `MOVE_MUSIC_TUBA_FROM_START = false` — Play tune A's tuba from bar 1 when enabled.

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
- `?turnbuffer=<ms>` — Turn memory duration in milliseconds after releasing a control. By default, a released turn is remembered for at least `260` ms and until the next intersection. A custom value sets a fixed duration; `0` disables memory after release. Held turns always persist while held.
- `?paint=pink|yellow|green|cyan|orange|#RRGGBB` — Override paint color.
- `?timer=1` — Enable countdown timer (default off).
- `?timelimit=<sec>` — Countdown duration in seconds when `?timer=1`.
- `?speed=<factor>` — Temporary multiplier on top of `STARBUGGY_SPEED_PERCENT` (`0.25`–`3.0`, default `1.0`). For example, with the setting at 90, `?speed=0.5` gives 45% of standard speed.
- `?speedpercent=<percent>` — Temporarily replace `STARBUGGY_SPEED_PERCENT`, using the same percentage scale (e.g. `?speedpercent=88.875`). Remove the URL parameter to return to the saved setting.
- `?look=blue|black|night` — Board color look (default `blue`).
- `?music=0` — Disable movement music only (`?music=1` enables it).
- `?tune=A|A3|A1|B|C` — Choose a movement tune for this visit. `?tune=A2` selects A3.
- `?tuba=start` — Play tune A's low tuba from bar 1 for this visit.
- `?paddebug=1` — Show the controller debug overlay: raw stick axes, D-pad, interpreted direction, queued turn, car direction, and the last 12 input events.
- `?muted=1` — Start with all sound muted.

## Architecture & Tests

- `data/screens.json` — Ordered level definitions, paths, start positions, and per-level `hints`.
- `engine/sim/` — Pure, deterministic 60 Hz simulation (`config.js`, `maze.js`, `state.js`, `step.js`).
- `engine/render/` — Resolution-independent Canvas 2D renderer (`canvas2d.js`, `letters.js`).
- `engine/input/input.js` — Main-game 4-way joystick, swipes, keyboard, and Gamepad.
- `engine/audio/synth.js` — Web Audio synthesizer + preloaded `sounds/wrong_gentler.mp3` buffer + movement-music control.
- `engine/audio/move-music.js` — Original movement-tune note data and Web Audio lookahead sequencer.
- `tests/sim.test.mjs` — Simulation and all-level tests. Run with `node tests/sim.test.mjs`.
- `tests/controls.test.mjs` — Steering through synthesized touch joystick events and a mock Xbox gamepad, at 60 Hz and 120 Hz. Run with `node tests/controls.test.mjs`.
- `tests/preturn.test.mjs` — Early held turns with noisy analog stick, D-pad, and touch; consecutive turns, reverse, and outer walls. Run with `node tests/preturn.test.mjs`.
- `tests/music.test.mjs` — Movement-music sequence, pause, resume, and looping. Run with `node tests/music.test.mjs`.
