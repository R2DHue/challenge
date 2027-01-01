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

// Buffered turns & corner forgiveness (makes steering crisp on touch, keyboard & gamepad)
export const DEFAULT_TURN_BUFFER_MS = 260;   // Released turns: at least this long and until next intersection; ?turnbuffer=<ms> (0 = off)
export const TURN_WINDOW_BUFFERED = 4.5;     // Early corner forgiveness window when buffer is on (game units)
export const LATE_TURN_MS = 150;            // Late press forgiveness: snap back to the corner just passed (milliseconds)
export const TURN_WINDOW_RAW = 1.5;          // Minimal snap window when ?turnbuffer=0 (game units)
export const INSTANT_REVERSE = true;         // 180-degree reverse happens immediately with no skid lag

// Xbox / gamepad left analog stick
export const GAMEPAD_STICK_DEADZONE = 0.28;      // Ignore stick movement within this radial distance from center (0 to 1)
export const GAMEPAD_STICK_HYSTERESIS = 1.35;    // Other axis must be this many times stronger to change the held direction

// Movement music — plays only while the StarBuggy is moving
export const MOVE_MUSIC_ON = true;             // true = music on; false = music off; URL: ?music=0 or ?music=1
export const MOVE_MUSIC_VOLUME = 0.45;         // Music volume from 0 (silent) to 1 (full music level)
export const MOVE_MUSIC_TEMPO_BPM = 0;         // 0 = use the selected tune's own tempo (A 148, B 144, C 140). A positive value overrides it
export const MOVE_MUSIC_FAST_ON = false;       // Optional faster version of the same tune
export const MOVE_MUSIC_FAST_MULTIPLIER = 1.5; // Tempo multiplier when MOVE_MUSIC_FAST_ON is true
export const MOVE_MUSIC_TUNE = 'A';            // Which movement tune plays: 'A' revised short loop (default), 'A1' earlier 8-bar A, 'B' sweet and lyrical, 'C' jaunty. URL: ?tune=A|A1|B|C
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
