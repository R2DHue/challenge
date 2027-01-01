# StarBuggy Challenge Screens Rulebook

These notes describe Challenge Screens only. The main game's driving rules are unchanged.
The common board dimensions and painting behavior are referenced from the main StarBuggy rulebook.

## Driving

1. The StarBuggy drives in four directions at a constant speed, with no inertia. It continues automatically when the player releases the controls. Speed is set by `STARBUGGY_SPEED_PERCENT` in `engine/sim/config.js`.
2. Touch joystick, swipes, keyboard, Xbox left stick, and Xbox D-pad feed the same queued-turn model.
3. A perpendicular direction pressed or held early is queued. The car keeps driving straight without stopping or reversing and takes that turn at the first intersection where it is possible. As before, a newly requested turn within 4.5 game units before an intersection can take that intersection early.
4. A held turn remains queued for as long as the control is held. Releasing it retains the request for the release-buffer duration. Pressing the current direction cancels a queued perpendicular turn; pressing another perpendicular direction replaces it.
5. After the car turns at an intersection, including an automatic outer-corner turn, the next perpendicular direction waits for a later intersection. The car does not return to the intersection where it just turned.
6. If the car drove straight past an intersection without turning, a new perpendicular direction within 150 ms (at most 45% of a block) snaps back to that intersection and restores interrupted paint.
7. Pressing the direction opposite to travel reverses immediately.

## Outer walls and corners

- If the queued direction points off the board, the car ignores that obstruction as a reason to stop and continues straight, retaining the queued direction while it is held.
- On reaching one of the board's four outer corners, if the requested turn is available the car takes it. Otherwise the car automatically turns along the only open path, clears the old queued turn, and continues.
- On reaching a T-intersection along an outer wall, the car takes an available queued turn. If it drives straight into that wall without an available turn, it stops against the wall until the player steers along the wall or reverses.

## Xbox controller

- Fresh Gamepad API snapshots are read on every display refresh and every simulation step.
- The left stick ignores radial movement up to `GAMEPAD_STICK_DEADZONE` (0.28).
- Changing to the other axis requires that axis to exceed the current one by `GAMEPAD_STICK_HYSTERESIS` (1.35). Pushing directly to the opposite side reverses immediately.
- The active D-pad takes priority over the stick. If two D-pad directions overlap, the newest press wins. Releasing the D-pad uses the stick if the stick is active.
- If multiple controllers are connected, the first connected controller with an active direction controls the car.

## Painting and wrong loops

Paint around each lettered building in order, in one continuous motion. Reversing, leaving a loop, or stopping breaks the paint. A wrong letter's completed loop turns black with a thin white outline, plays `sounds/wrong_gentler.mp3`, and unwinds rapidly in reverse over 0.30 seconds. Playback skips the recording's first 0.05 seconds of silence so the sound starts with the unwind. Wrong loops count against PERFECT. The original `sounds/wrong.mp3` remains unused.

## Movement music

Original movement tunes are available. `MOVE_MUSIC_TUNE` selects `'A'`, `'A3'`, `'A1'`, `'B'`, or `'C'`, and `?tune=A|A3|A1|B|C` overrides that choice. The default `'A'` repeats its opening a whole step higher, in D major. `'A3'` is the previous default, which lifted that repeat a fourth into F major. `'A1'` is the earlier 8-bar A. `'A2'` selects A3.

- A is bright and bouncy: 4 bars at 148 BPM. The first 2 bars are the opening stanza of the earlier A in C major, ending on G. The next 2 bars repeat that melody a whole step higher in D major, with the bass and arpeggio lifted by the same whole step, with added harmony a third below, an octave shimmer, and a tuba-like pluck, and end on A, which leads back to the opening C.
- B is sweet and lyrical: F major, 144 BPM, chords I–vi–IV–V, form ABAC.
- C is jaunty: G major, 140 BPM, chords I–IV–I–V, form AABA.

Tune A's low tuba alternates C2 and G2 on every quarter-note beat, the same two notes in both halves. Each note lasts 110% of an eighth note (about 223 ms at 148 BPM), with a soft 10 ms attack and a gentle release. By default it enters with a pickup at the end of bar 2 and plays through bars 3-4. Set `MOVE_MUSIC_TUBA_FROM_START = true`, or open the game with `?tuba=start`, to play it from bar 1.

A1, B, and C are 8 bars. A is 4 bars. The accompaniment keeps a continuous eighth-note pulse, and the lead is legato. Tune A uses a custom warm arcade waveform, a slightly detuned second voice, a quiet octave layer, delayed vibrato, and a subtle dotted-eighth echo.
The music plays only while the StarBuggy moves during an active Challenge Screen.
If the car stops, the music keeps going for `MOVE_MUSIC_STOP_HOLD_MS` (320 ms) and then fades out in 18 ms.
If the car moves again before that hold ends, the music continues without a break.
Pause, hiding the page, mute, and the end of a level stop the music immediately.
When movement resumes during the same run, the tune continues from its saved position.
A restart or level change resets it to the beginning.
`MOVE_MUSIC_ON`, `?music=0`, the mute button, and `?muted=1` are respected.
