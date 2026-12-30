// Plain-data Challenge Screen state (no DOM, JSON-serializable for replay & native ports).

import {
  BASE_CRUISE_SPEED,
  DEFAULT_PAINT_COLOR,
  DEFAULT_SPEED_FACTOR,
  DEFAULT_TIME_LIMIT_S,
  DEFAULT_TURN_BUFFER_MS,
  LOOKS,
  REFERENCE_MAZE_SIZE,
  REQUIRE_ORDER,
  TIMER_ON,
} from './config.js';
import { createMaze, roadCenter } from './maze.js';

export function createChallengeState(screen, options = {}) {
  const mazeSize = screen.mazeSize || 8;
  const maze = createMaze(mazeSize);

  const speedFactor = Number.isFinite(options.speedFactor) && options.speedFactor > 0
    ? options.speedFactor
    : DEFAULT_SPEED_FACTOR;
  const paceRatio = mazeSize / REFERENCE_MAZE_SIZE; // 8/9 = 0.8889 on 8x8
  const cruiseSpeed = BASE_CRUISE_SPEED * paceRatio * speedFactor;

  const turnBufferMs = Number.isFinite(options.turnBufferMs) && options.turnBufferMs >= 0
    ? options.turnBufferMs
    : DEFAULT_TURN_BUFFER_MS;

  const timerOn = typeof options.timerOn === 'boolean' ? options.timerOn : TIMER_ON;
  const timeLimitSec = Number.isFinite(options.timeLimitSec) && options.timeLimitSec > 0
    ? options.timeLimitSec
    : (screen.parTimeSec || DEFAULT_TIME_LIMIT_S);

  const requireOrder = typeof options.requireOrder === 'boolean' ? options.requireOrder : REQUIRE_ORDER;
  const lookName = LOOKS[options.look] ? options.look : (LOOKS[screen.look] ? screen.look : 'blue');
  const paintColor = options.paintColor || screen.paintColor || DEFAULT_PAINT_COLOR;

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
    screenId: screen.id || 'starbuggy',
    title: screen.title || 'STARBUGGY',
    word: screen.word || letters.map(l => l.char).join(''),
    subtitle: screen.subtitle || '',
    look: lookName,
    paintColor,
    maze,

    // Tunables active for this run
    cruiseSpeed,
    speedFactor,
    turnBufferMs,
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
    perfect: true,

    // Active committed lap around one specific lettered building
    activeLap: null,
    // Candidate partial side along 1+ eligible lettered buildings before first corner turn
    candidateRun: null,
    recentCandidate: null,
    recentBrokenLap: null,
    // Visual tire-track strokes (live, fading on break, or done-fading on claim)
    strokes: [],
    nextStrokeId: 1,

    // Per-tick sound/UI events consumed by main loop
    events: [],
  };
}
