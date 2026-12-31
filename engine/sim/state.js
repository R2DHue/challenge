// Pure simulation state factory for StarBuggy Challenge Screens.

import {
  BASE_CRUISE_SPEED,
  DEFAULT_PAINT_COLOR,
  STARBUGGY_SPEED_PERCENT,
  DEFAULT_TIME_LIMIT_S,
  DEFAULT_TURN_BUFFER_MS,
  REFERENCE_MAZE_SIZE,
  REQUIRE_ORDER,
  TIMER_ON,
} from './config.js';
import { createMaze, roadCenter } from './maze.js';

/**
 * Create a fresh deterministic Challenge Screen simulation state.
 */
export function createChallengeState(screen, options = {}) {
  const mazeSize = screen.mazeSize || 8;
  const maze = createMaze(mazeSize);

  const speedFactor = options.speedFactor ?? 1.0; // Optional URL multiplier; 1 = use STARBUGGY_SPEED_PERCENT unchanged
  const pacingRatio = mazeSize / REFERENCE_MAZE_SIZE; // 8/9 for 8x8 board
  const speedPercent = options.speedPercent ?? STARBUGGY_SPEED_PERCENT;
  const cruiseSpeed = BASE_CRUISE_SPEED * pacingRatio * (speedPercent / 100) * speedFactor;

  const turnBufferMs = options.turnBufferMs ?? DEFAULT_TURN_BUFFER_MS;
  const requireOrder = options.requireOrder ?? REQUIRE_ORDER;
  const timerOn = options.timerOn ?? TIMER_ON;
  const timeLimitSec = options.timeLimitSec ?? screen.parTimeSec ?? DEFAULT_TIME_LIMIT_S;
  const paintColor = options.paintColor || screen.paintColor || DEFAULT_PAINT_COLOR;
  const lookName = options.look || screen.look || 'blue';
  const hints = options.hints !== undefined ? !!options.hints : (screen.hints !== false);

  const startRoadX = screen.start?.roadX ?? 0;
  const startRoadY = screen.start?.roadY ?? mazeSize;
  const startDir = screen.start?.dir || 'right';
  const startX = roadCenter(startRoadX);
  const startY = roadCenter(startRoadY);

  const letters = (screen.letters || []).map((entry, index) => ({
    index,
    char: String(entry.char).toUpperCase(),
    col: entry.col,
    row: entry.row,
    claimed: false,
    claimTime: null,
    revealProgress: 0, // 0 -> 1 animation when claimed
  }));

  return {
    phase: 'start', // 'start' | 'playing' | 'complete' | 'timeout'
    paused: false,
    level: screen.level || 1,
    screenId: screen.id || 'starbuggy',
    title: screen.title || 'STARBUGGY',
    word: screen.word || letters.map(l => l.char).join(''),
    pathShape: screen.pathShape || 'custom',
    subtitle: screen.subtitle || '',
    look: lookName,
    paintColor,
    hints,
    maze,

    // Tunables active for this run
    cruiseSpeed,
    speedPercent,
    speedFactor,
    turnBufferMs,
    rememberTurnUntilNext: options.rememberTurnUntilNext ?? true,
    requireOrder,
    timerOn,
    timeLimitSec,

    // Clocks
    tick: 0,
    time: 0,           // Total sim seconds since boot/reset
    elapsedTime: 0,    // Active play seconds (for completion time & countdown)
    remainingTime: timeLimitSec,

    // Player StarBuggy
    car: {
      x: startX,
      y: startY,
      prevX: startX,
      prevY: startY,
      dir: startDir,
      speed: 0,
      wantDir: null,
      wantTimer: 0,
      distTraveled: 0,
      wheelFrame: 0,
      stallTimer: 0,
      startedMoving: false,
    },

    // Letter buildings & painting state
    letters,
    claimedCount: 0,
    brokenLaps: 0,
    wrongLoops: 0,
    perfect: true,

    // Hint flash on the expected next yellow block after an out-of-order loop (only when hints=true)
    hintFlash: null,

    // Active committed lap around one specific lettered building
    activeLap: null,
    // Candidate partial side along 1+ unclaimed lettered buildings before first corner turn
    candidateRun: null,
    recentCandidate: null,
    recentBrokenLap: null,
    // Visual tire-track strokes (live, fading on break, done-fading on claim, or black unwind on wrong letter)
    strokes: [],
    nextStrokeId: 1,

    // Per-tick sound/UI events consumed by main loop
    events: [],
  };
}
