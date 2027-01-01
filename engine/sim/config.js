// ============================================================================
// STARBUGGY SPEED — change only the number below, then save/commit this file.
//   100    = original standard speed (66.67 game units per second on 8x8)
//   90     = 10% slower (60 game units per second)
//   88.875 = 11.125% slower (decimals are allowed)
//   80     = 20% slower
//   110    = 10% faster
// Enter a number greater than 0, without quotes or a percent sign.
// Challenge Screens always drive at this constant speed (no inertia).
// ============================================================================
export const STARBUGGY_SPEED_PERCENT = 70;

// Tunable gameplay constants for StarBuggy Challenge Screens.
// Every value here can be tweaked directly or overridden via URL parameters.

export const FIXED_DT = 1 / 60;              // 60 Hz deterministic simulation step

// Driving speed & 8x8 pacing (matches StarBuggy rulebook "8x8 Pacing")
export const BASE_CRUISE_SPEED = 75.0;       // 9x9 reference cruise speed (game units/sec)
export const REFERENCE_MAZE_SIZE = 9;        // 9x9 reference grid for pacing ratio
export const CAR_SIZE = 9.4;                 // Drawn StarBuggy size (game units)
export const WHEEL_DIST_PER_FRAME = 2.0;     // Distance per wheel animation frame

// ---------------------------------------------------------------------------
// TURNS AND INTERSECTIONS
// Distances below are in "game units". One city block, from the middle of one
// intersection to the middle of the next, is 96 game units. At the current
// speed (70%) the car covers about 47 game units per second, so 10 game units
// is roughly a fifth of a second of driving.
// ---------------------------------------------------------------------------

// DEFAULT_TURN_BUFFER_MS: how long, in milliseconds, the game remembers a turn
// you asked for and then let go of. If you tap "left" and release before the
// corner, the car still turns left at the next intersection where left is
// possible. The memory lasts at least this long, and also until that next
// intersection, whichever ends later. Holding the direction keeps the turn
// queued for as long as you hold it.
// Raise it: a released tap is remembered longer, so very early taps still work.
// Lower it: a released tap is forgotten sooner, so an old tap is less likely to
// turn the car later than you meant. 0 means a released turn is forgotten at once.
// Safe range: 150 to 400. Current: 260 (about a quarter of a second).
// Can also be set for one visit with ?turnbuffer=<ms>.
export const DEFAULT_TURN_BUFFER_MS = 260;

// TURN_WINDOW_BUFFERED: how close, in game units, the car must be to an
// intersection to turn there when you ask, measured as a small zone around the
// intersection. It matters most when the car has stopped at the outer edge of
// the board and you ask for a turn: if it is within this distance, it snaps to
// the intersection and goes.
// Raise it: turns are accepted from farther away. Lower it: you must be closer.
// Safe range: 3 to 8. Current: 4.5.
export const TURN_WINDOW_BUFFERED = 4.5;

// LATE_TURN_MS: forgiveness, in milliseconds, for asking to turn a little AFTER
// the car has already driven past the intersection. If the turn is still
// possible there, the car hops back to that intersection and turns, as long as
// it passed it no more than this long ago. It never hops back to an
// intersection where it has just turned.
// Raise it: later presses still catch the corner you just passed.
// Lower it: a late press waits for the next intersection instead.
// Safe range: 80 to 250. It is also capped at 45% of a block, so it cannot
// reach back to the intersection before that. Current: 150.
export const LATE_TURN_MS = 150;

// TURN_WINDOW_RAW: the same kind of closeness zone as TURN_WINDOW_BUFFERED, but
// only used when turn memory is switched off with ?turnbuffer=0. Normally unused.
// Safe range: 1 to 3. Current: 1.5.
export const TURN_WINDOW_RAW = 1.5;

// INSTANT_REVERSE: true means pressing the direction opposite to the way the car
// is driving turns it around immediately. false would ignore opposite presses.
// Leave it true unless you want opposite presses ignored. Current: true.
export const INSTANT_REVERSE = true;

// Xbox / gamepad left analog stick. Stick values run from 0 (center) to 1 (fully pushed).
// GAMEPAD_STICK_DEADZONE: pushes smaller than this distance from center are ignored,
// so a stick that does not rest exactly at center does not steer. Raise it to ignore
// more wobble; lower it to react to lighter pushes. Safe range: 0.20 to 0.40. Current: 0.28.
export const GAMEPAD_STICK_DEADZONE = 0.28;
// GAMEPAD_STICK_HYSTERESIS: when the stick is diagonal, the direction already chosen
// is kept until the other axis is this many times stronger. Higher means the current
// choice sticks more. Safe range: 1.1 to 1.6. Current: 1.35.
export const GAMEPAD_STICK_HYSTERESIS = 1.35;
// GAMEPAD_TURN_AXIS_MIN: when the stick is pushed diagonally and BOTH sideways amounts
// are at least this big, the game picks the direction that turns the car (across its
// current travel) instead of the direction it is already driving or its opposite.
// Lower it: lighter sideways pushes count as a turn request. Higher it: you must push
// more clearly sideways. Safe range: 0.30 to 0.55. Current: 0.40.
export const GAMEPAD_TURN_AXIS_MIN = 0.40;
// GAMEPAD_REVERSE_HOLD_MS: a stick push opposite to the last stick direction only
// reverses the car if it lasts at least this many milliseconds. This filters the
// brief overshoot when a released stick springs back past center.
// Raise it: reversals need a longer deliberate push. Lower it: reversals respond sooner
// but spring-back is more likely to sneak through. Safe range: 50 to 120. Current: 80.
export const GAMEPAD_REVERSE_HOLD_MS = 80;
// GAMEPAD_REVERSE_MIN_DEFLECTION: that opposite push must also be at least this far
// from center (0 to 1). Safe range: 0.45 to 0.75. Current: 0.60.
export const GAMEPAD_REVERSE_MIN_DEFLECTION = 0.60;
// GAMEPAD_REVERSE_WINDOW_MS: how long after the stick returns to center a following
// opposite push is treated as a possible spring-back. The hold and firmness rules
// above apply to every stick reversal; this value is only shown in the debug log.
// Safe range: 100 to 300. Current: 180.
export const GAMEPAD_REVERSE_WINDOW_MS = 180;
// PAD_DEBUG_ON: true shows the controller debug overlay. ?paddebug=1 turns it on for one visit.
export const PAD_DEBUG_ON = false;

// Movement music — plays only while the StarBuggy is moving
export const MOVE_MUSIC_ON = true;             // true = music on; false = music off; URL: ?music=0 or ?music=1
export const MOVE_MUSIC_VOLUME = 0.45;         // Music volume from 0 (silent) to 1 (full music level)
export const MOVE_MUSIC_TEMPO_BPM = 0;         // 0 = use the selected tune's own tempo (A 148, B 144, C 140). A positive value overrides it
export const MOVE_MUSIC_FAST_ON = false;       // Optional faster version of the same tune
export const MOVE_MUSIC_FAST_MULTIPLIER = 1.5; // Tempo multiplier when MOVE_MUSIC_FAST_ON is true
export const MOVE_MUSIC_TUNE = 'A';            // Which movement tune plays: 'A' default, repeat lifted to D major; 'A3' previous default, repeat lifted to F major; 'A1' earlier 8-bar A; 'B' sweet and lyrical; 'C' jaunty. URL: ?tune=A|A3|A1|B|C
export const MOVE_MUSIC_STOP_HOLD_MS = 320;    // Keep the music going through stops shorter than this (milliseconds), so brief pauses do not chop it
// false = tune A's low tuba plays only in the lifted second half, plus the pickup into it.
// true = the tuba plays from the first beat of bar 1 through the whole loop. URL: ?tuba=start
export const MOVE_MUSIC_TUBA_FROM_START = false;

// Painting & lap rules
export const REQUIRE_ORDER = true;           // true = letters must be painted in order (default); ?order=0 = any order
export const TRACK_FADE_S = 1.6;             // Seconds for broken-lap paint to evaporate (alpha 1 -> 0)
export const DONE_TRACK_FADE_S = 1.1;        // Seconds for completed-lap tire tracks to fade away
export const WRONG_UNWIND_S = 0.30;          // Seconds for wrong-letter black paint to unwind in reverse
export const HINT_FLASH_S = 1.6;             // Seconds to flash the expected next yellow block white (when hints=true)
export const HINT_FLASH_COUNT = 4;           // Number of white flashes during a hint
export const LAP_MAX_DURATION_S = 4.5;       // Max seconds allowed to finish one lap before it evaporates
export const STALL_GRACE_S = 0.08;           // Seconds stopped/stalled before paint starts evaporating
export const CLAIM_REVEAL_S = 0.45;          // Seconds for the letter fill animation upon completion
export const LAP_COMPLETE_EPS = 1.5;         // Tolerance (game units) for closing the 96-unit perimeter
export const TRACK_WIDTH = 2.6;              // Tire-track stroke width (game units)
export const TRACK_ALPHA = 0.94;             // Peak opacity of fresh paint (0..1)
export const DEFAULT_PAINT_COLOR = '#FF4FA8';// Default paint color (pink); ?paint=pink|yellow|green|cyan|orange|#RRGGBB

// Timer (built and wired, but disabled by default so Mike can time real runs first)
export const TIMER_ON = false;               // Default off; URL override: ?timer=1
export const DEFAULT_TIME_LIMIT_S = 45;      // Default countdown seconds when ?timer=1 (?timelimit=<sec>)

// Board color looks (?look=blue|black|night)
export const LOOKS = {
  blue: {
    road: '#0000FF',
    building: '#FFFF00',
    buildingEdge: '#D8D800',
    frame: '#F105FF',
    bg: '#000000',
  },
  black: {
    road: '#000000',
    building: '#E4AE14',
    buildingEdge: '#B88908',
    frame: '#F105FF',
    bg: '#000000',
  },
  night: {
    road: '#000000',
    building: '#3448BE',
    buildingEdge: '#243490',
    frame: '#F105FF',
    bg: '#000000',
  },
};
