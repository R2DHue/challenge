// Pure, deterministic fixed-timestep simulation step for StarBuggy Challenge Screens.
// Zero DOM, zero Math.random(), zero wall-clock calls.

import {
  CLAIM_REVEAL_S,
  DONE_TRACK_FADE_S,
  HINT_FLASH_S,
  INSTANT_REVERSE,
  LATE_TURN_MS,
  LAP_COMPLETE_EPS,
  LAP_MAX_DURATION_S,
  STALL_GRACE_S,
  TRACK_FADE_S,
  TURN_WINDOW_BUFFERED,
  TURN_WINDOW_RAW,
  WHEEL_DIST_PER_FRAME,
  WRONG_UNWIND_S,
} from './config.js';
import {
  BLOCK_PITCH,
  BORDER_PAD,
  nearestRoadCenter,
  roadCenter,
  toGridCoord,
} from './maze.js';

const DIR_VEC = {
  up:    { x:  0, y: -1 },
  down:  { x:  0, y:  1 },
  left:  { x: -1, y:  0 },
  right: { x:  1, y:  0 },
};

const OPPOSITE = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

// Late forgiveness is measured in time so it stays fair when the speed changes.
// Keep it below half a block so the corner just passed is unambiguous.
function getLateTurnWindow(state) {
  if (state.turnBufferMs <= 0) return TURN_WINDOW_RAW;
  return Math.min(
    BLOCK_PITCH * 0.45,
    Math.max(TURN_WINDOW_BUFFERED, state.cruiseSpeed * LATE_TURN_MS / 1000)
  );
}

function getPaintRestoreWindow(state) {
  return Math.max(TURN_WINDOW_BUFFERED, getLateTurnWindow(state)) + 1.5;
}

function distanceToNextIntersection(car) {
  const horiz = isHorizontal(car.dir);
  const cur = horiz ? car.x : car.y;
  const sign = horiz ? DIR_VEC[car.dir].x : DIR_VEC[car.dir].y;
  const g = toGridCoord(cur);
  const k = sign > 0 ? Math.ceil(g - 1e-6) : Math.floor(g + 1e-6);
  return Math.max(0, Math.abs(roadCenter(k) - cur));
}

function isHorizontal(dir) {
  return dir === 'left' || dir === 'right';
}

function getHeldDir(input) {
  if (!input) return null;
  if (input.up) return 'up';
  if (input.down) return 'down';
  if (input.left) return 'left';
  if (input.right) return 'right';
  return null;
}

function canMoveDir(dir, x, y, maze) {
  const eps = 0.01;
  if (dir === 'left')  return x > maze.minRoad + eps;
  if (dir === 'right') return x < maze.maxRoad - eps;
  if (dir === 'up')    return y > maze.minRoad + eps;
  if (dir === 'down')  return y < maze.maxRoad - eps;
  return false;
}

// Next uncompleted letter in sequence
export function getNextLetterIndex(state) {
  for (let i = 0; i < state.letters.length; i++) {
    if (!state.letters[i].claimed) return i;
  }
  return -1;
}

// Any unclaimed lettered building can be painted around (out-of-order loops are
// rejected on closure with black reverse-unwind + WRONG buzzer).
function isLetterPaintable(letter) {
  return !!letter && !letter.claimed;
}

function findPaintableLetterAt(state, col, row) {
  if (col < 0 || row < 0 || col >= state.maze.buildingsPerSide || row >= state.maze.buildingsPerSide) {
    return null;
  }
  for (let i = 0; i < state.letters.length; i++) {
    const l = state.letters[i];
    if (l.col === col && l.row === row && isLetterPaintable(l)) {
      return l;
    }
  }
  return null;
}

// Unclaimed lettered buildings bordering the straight segment (x0,y0) -> (x1,y1)
function adjacentPaintableLetters(state, x0, y0, x1, y1, dir) {
  const mx = toGridCoord((x0 + x1) * 0.5);
  const my = toGridCoord((y0 + y1) * 0.5);
  const out = [];
  if (isHorizontal(dir)) {
    const rowLine = Math.round(my);
    const col = Math.floor(mx);
    const above = findPaintableLetterAt(state, col, rowLine - 1);
    const below = findPaintableLetterAt(state, col, rowLine);
    if (above) out.push(above);
    if (below) out.push(below);
  } else {
    const colLine = Math.round(mx);
    const row = Math.floor(my);
    const left = findPaintableLetterAt(state, colLine - 1, row);
    const right = findPaintableLetterAt(state, colLine, row);
    if (left) out.push(left);
    if (right) out.push(right);
  }
  return out;
}

// Building on the inside of a 90-degree turn at intersection (cx, cy) from oldDir -> newDir
function insideBuildingForTurn(oldDir, newDir, cx, cy) {
  const v0 = DIR_VEC[oldDir];
  const v1 = DIR_VEC[newDir];
  const col = Math.floor(cx - v0.x * 0.5 + v1.x * 0.5);
  const row = Math.floor(cy - v0.y * 0.5 + v1.y * 0.5);
  return { col, row };
}

function polylineLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
}

// Keep the prefix of origPoints up to targetLen (erasing from the end in reverse order).
function trimPolylinePrefix(origPoints, targetLen) {
  if (!origPoints || origPoints.length < 2 || targetLen <= 1e-4) return [];
  const out = [{ x: origPoints[0].x, y: origPoints[0].y }];
  let acc = 0;
  for (let i = 1; i < origPoints.length; i++) {
    const a = origPoints[i - 1];
    const b = origPoints[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + seg >= targetLen) {
      const rem = targetLen - acc;
      const t = seg > 1e-6 ? rem / seg : 0;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      return out;
    }
    out.push({ x: b.x, y: b.y });
    acc += seg;
  }
  return out;
}

function createStroke(state, x0, y0) {
  const stroke = {
    id: state.nextStrokeId++,
    state: 'live',     // 'live' | 'fade' | 'done' | 'unwind'
    alpha: 1,
    fadeDuration: TRACK_FADE_S,
    fadeElapsed: 0,
    points: [{ x: x0, y: y0 }],
  };
  state.strokes.push(stroke);
  return stroke;
}

function appendStrokePoint(stroke, x, y) {
  if (!stroke) return;
  const pts = stroke.points;
  const last = pts[pts.length - 1];
  if (last && Math.hypot(last.x - x, last.y - y) < 0.05) return;
  pts.push({ x, y });
}

function fadeStroke(stroke, duration = TRACK_FADE_S, mode = 'fade') {
  if (!stroke || stroke.state !== 'live') return;
  stroke.state = mode;
  stroke.fadeDuration = duration;
  stroke.fadeElapsed = 0;
}

function unwindStroke(stroke, duration = WRONG_UNWIND_S) {
  if (!stroke || stroke.state !== 'live') return;
  stroke.state = 'unwind';
  stroke.alpha = 1;
  stroke.unwindDuration = duration;
  stroke.unwindElapsed = 0;
  stroke.origPoints = stroke.points.map(p => ({ x: p.x, y: p.y }));
  stroke.totalLength = polylineLength(stroke.origPoints);
}

function breakActiveLap(state, reason) {
  if (state.activeLap) {
    fadeStroke(state.activeLap.stroke, TRACK_FADE_S, 'fade');
    state.activeLap = null;
    state.brokenLaps += 1;
    state.perfect = false;
    state.events.push({ type: 'lapBroken', reason });
  }
}

function clearCandidateRun(state, countBreakIfSignificant = false, reason = 'left') {
  if (!state.candidateRun) return;
  const run = state.candidateRun;
  fadeStroke(run.stroke, TRACK_FADE_S, 'fade');
  state.candidateRun = null;
  if (countBreakIfSignificant && run.dist > 4.0) {
    state.brokenLaps += 1;
    state.perfect = false;
    state.events.push({ type: 'lapBroken', reason });
  }
}

function finishLap(state, letter) {
  if (letter.claimed) return;
  const nextIdx = getNextLetterIndex(state);
  if (!state.requireOrder || letter.index === nextIdx) {
    claimLetter(state, letter);
  } else {
    rejectWrongLap(state, letter, nextIdx);
  }
}

function rejectWrongLap(state, letter, expectedIndex) {
  if (state.activeLap) {
    unwindStroke(state.activeLap.stroke, WRONG_UNWIND_S);
    state.activeLap = null;
  }
  if (state.candidateRun) {
    fadeStroke(state.candidateRun.stroke, TRACK_FADE_S, 'fade');
    state.candidateRun = null;
  }
  state.recentBrokenLap = null;
  state.wrongLoops += 1;
  state.perfect = false;

  const hinted = !!(state.hints && expectedIndex >= 0);
  if (hinted) {
    state.hintFlash = {
      letterIndex: expectedIndex,
      elapsed: 0,
      duration: HINT_FLASH_S,
    };
  }

  state.events.push({
    type: 'wrongLetter',
    index: letter.index,
    char: letter.char,
    col: letter.col,
    row: letter.row,
    expectedIndex,
    expectedChar: expectedIndex >= 0 ? state.letters[expectedIndex].char : null,
    hinted,
  });
}

function claimLetter(state, letter) {
  if (letter.claimed) return;
  letter.claimed = true;
  letter.claimTime = state.elapsedTime;
  letter.revealProgress = 0;
  state.claimedCount += 1;

  if (state.hintFlash && state.hintFlash.letterIndex === letter.index) {
    state.hintFlash = null;
  }

  if (state.activeLap) {
    fadeStroke(state.activeLap.stroke, DONE_TRACK_FADE_S, 'done');
    state.activeLap = null;
  }
  if (state.candidateRun) {
    fadeStroke(state.candidateRun.stroke, DONE_TRACK_FADE_S, 'done');
    state.candidateRun = null;
  }

  state.events.push({
    type: 'letterClaimed',
    index: letter.index,
    char: letter.char,
    col: letter.col,
    row: letter.row,
    count: state.claimedCount,
    total: state.letters.length,
  });

  if (state.claimedCount >= state.letters.length) {
    state.phase = 'complete';
    state.car.speed = 0;
    state.hintFlash = null;
    state.events.push({
      type: 'challengeComplete',
      elapsedTime: state.elapsedTime,
      perfect: state.perfect,
      brokenLaps: state.brokenLaps,
      wrongLoops: state.wrongLoops,
    });
  }
}

// Check if point (x, y) lies on the perimeter of building (col, row)
function isOnBuildingPerimeter(col, row, x, y) {
  const gx = toGridCoord(x);
  const gy = toGridCoord(y);
  const eps = 0.012;
  if (Math.abs(gy - row) < eps || Math.abs(gy - (row + 1)) < eps) {
    return gx >= col - eps && gx <= col + 1 + eps;
  }
  if (Math.abs(gx - col) < eps || Math.abs(gx - (col + 1)) < eps) {
    return gy >= row - eps && gy <= row + 1 + eps;
  }
  return false;
}

function processStraightSegment(state, x0, y0, x1, y1, dir) {
  const segLen = Math.hypot(x1 - x0, y1 - y0);
  if (segLen < 1e-4) return;

  // The previous movement step may have ended exactly on an intersection.
  // If the car now continues straight, treat leaving it like crossing it mid-step.
  const pending = state.pendingStraightCross;
  state.pendingStraightCross = null;
  if (pending && pending.dir === dir && Math.hypot(pending.x - x0, pending.y - y0) < 0.001) {
    handleStraightCross(state, pending.x, pending.y);
    if (state.recentBrokenLap && !state.activeLap &&
        state.recentBrokenLap.crossX === pending.x && state.recentBrokenLap.crossY === pending.y) {
      state.recentBrokenLap.atDist = pending.atDist;
    }
    if (state.recentCandidate && !state.candidateRun &&
        state.recentCandidate.crossX === pending.x && state.recentCandidate.crossY === pending.y) {
      state.recentCandidate.atDist = pending.atDist;
    }
    if (state.phase !== 'playing') return;
  }

  processStraightSegmentInner(state, x0, y0, x1, y1, dir);
  if (state.phase !== 'playing') return;

  const horiz = isHorizontal(dir);
  const end = horiz ? x1 : y1;
  const k = Math.round(toGridCoord(end));
  if (Math.abs(toGridCoord(end) - k) <= 1e-5) {
    const center = roadCenter(k);
    state.pendingStraightCross = {
      x: horiz ? center : x0,
      y: horiz ? y1 : center,
      dir,
      atDist: state.car.distTraveled - Math.abs(end - center),
    };
  }
}

function processStraightSegmentInner(state, x0, y0, x1, y1, dir) {
  // Check if this segment passes straight through an interior intersection
  // (intersections strictly between p0 and p1; exact endpoints are handled above)
  const horiz = isHorizontal(dir);
  const a0 = toGridCoord(horiz ? x0 : y0);
  const a1 = toGridCoord(horiz ? x1 : y1);
  const stepSign = a1 > a0 ? 1 : -1;

  // Collect any integer intersections strictly crossed along this segment
  const crossedInts = [];
  if (stepSign > 0) {
    const firstInt = Math.floor(a0 + 1e-5) + 1;
    for (let k = firstInt; k < a1 - 1e-5; k++) crossedInts.push(k);
  } else {
    const firstInt = Math.ceil(a0 - 1e-5) - 1;
    for (let k = firstInt; k > a1 + 1e-5; k--) crossedInts.push(k);
  }

  // Split segment at any strictly crossed intersections so straight-through breaks happen cleanly
  if (crossedInts.length > 0) {
    let cx0 = x0, cy0 = y0;
    for (let i = 0; i < crossedInts.length; i++) {
      const k = crossedInts[i];
      const ix = horiz ? roadCenter(k) : x0;
      const iy = horiz ? y0 : roadCenter(k);
      processAtomicSegment(state, cx0, cy0, ix, iy, dir);
      if (state.phase !== 'playing') return;
      handleStraightCross(state, ix, iy);
      cx0 = ix;
      cy0 = iy;
    }
    processAtomicSegment(state, cx0, cy0, x1, y1, dir);
    return;
  }

  processAtomicSegment(state, x0, y0, x1, y1, dir);
}

function handleStraightCross(state, ix, iy) {
  if (state.activeLap) {
    const lap = state.activeLap;
    if (lap.progress >= 4 * BLOCK_PITCH - LAP_COMPLETE_EPS) {
      finishLap(state, lap.letter);
      return;
    }
    state.recentBrokenLap = {
      lap: { ...lap },
      crossX: ix,
      crossY: iy,
      atDist: state.car.distTraveled,
      wasPerfect: state.perfect,
      firstOvershootStrokeId: state.nextStrokeId,
    };
    breakActiveLap(state, 'passed-corner');
  }
  if (state.candidateRun) {
    state.recentCandidate = {
      ...state.candidateRun,
      crossX: ix,
      crossY: iy,
      atDist: state.car.distTraveled,
    };
    clearCandidateRun(state, false, 'passed-corner');
  }
}

function processAtomicSegment(state, x0, y0, x1, y1, dir) {
  const segLen = Math.hypot(x1 - x0, y1 - y0);
  if (segLen < 1e-4) return;

  // Case 1: Active committed lap around a lettered building
  if (state.activeLap) {
    const lap = state.activeLap;
    const { col, row } = lap.letter;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;

    if (isOnBuildingPerimeter(col, row, mx, my)) {
      appendStrokePoint(lap.stroke, x1, y1);
      lap.progress += segLen;
      if (lap.progress >= 4 * BLOCK_PITCH - LAP_COMPLETE_EPS) {
        finishLap(state, lap.letter);
      }
      return;
    } else {
      breakActiveLap(state, 'left-loop');
    }
  }

  // Case 2: No active lap — only paint if bordering an unclaimed lettered building
  const adj = adjacentPaintableLetters(state, x0, y0, x1, y1, dir);
  if (adj.length === 0) {
    if (state.candidateRun) {
      clearCandidateRun(state, false, 'left-building');
    }
    return;
  }

  if (state.candidateRun && state.candidateRun.dir === dir) {
    // Keep only buildings that are still adjacent on this continuous side
    const overlap = state.candidateRun.letters.filter(l => adj.some(a => a.index === l.index));
    if (overlap.length > 0 && state.candidateRun.dist + segLen <= BLOCK_PITCH + 1.0) {
      state.candidateRun.letters = overlap;
      state.candidateRun.dist += segLen;
      appendStrokePoint(state.candidateRun.stroke, x1, y1);
      return;
    }
    // Passed into a different building's side
    clearCandidateRun(state, false, 'switched-side');
  } else if (state.candidateRun) {
    clearCandidateRun(state, false, 'dir-change');
  }

  // Start a fresh candidate side along the adjacent unclaimed lettered building(s)
  const stroke = createStroke(state, x0, y0);
  appendStrokePoint(stroke, x1, y1);
  state.candidateRun = {
    dir,
    letters: adj,
    dist: segLen,
    startTime: state.time,
    stroke,
  };
}

function handleCornerTurn(state, oldDir, newDir, tx, ty) {
  state.pendingStraightCross = null;
  // The next turn queued after this corner belongs to an upcoming intersection.
  state.car.lastTurn = { x: tx, y: ty, dir: newDir };
  const v0 = DIR_VEC[oldDir];
  const v1 = DIR_VEC[newDir];
  const cross = v0.x * v1.y - v0.y * v1.x; // +1 CW, -1 CCW
  const turn = cross > 0 ? 1 : -1;
  const cx = Math.round(toGridCoord(tx));
  const cy = Math.round(toGridCoord(ty));
  const inside = insideBuildingForTurn(oldDir, newDir, cx, cy);

  // Corner-forgiveness revival: if player turned within TURN_WINDOW just past this corner,
  // restore the lap that was momentarily broken by the sub-window overshoot.
  if (!state.activeLap && state.recentBrokenLap) {
    const rb = state.recentBrokenLap;
    if (
      Math.hypot(rb.crossX - tx, rb.crossY - ty) < 0.5 &&
      state.car.distTraveled - rb.atDist <= getPaintRestoreWindow(state) &&
      rb.lap.letter.col === inside.col &&
      rb.lap.letter.row === inside.row &&
      rb.lap.turn === turn
    ) {
      rb.lap.stroke.state = 'live';
      rb.lap.stroke.alpha = 1;
      rb.lap.stroke.fadeElapsed = 0;
      if (rb.firstOvershootStrokeId !== undefined) {
        state.strokes = state.strokes.filter(stroke =>
          stroke.id < rb.firstOvershootStrokeId || stroke === rb.lap.stroke);
        state.candidateRun = null;
      }
      state.activeLap = rb.lap;
      state.brokenLaps = Math.max(0, state.brokenLaps - 1);
      state.perfect = rb.wasPerfect;
      state.recentBrokenLap = null;
      appendStrokePoint(state.activeLap.stroke, tx, ty);
      return;
    }
    state.recentBrokenLap = null;
  }

  if (state.activeLap) {
    const lap = state.activeLap;
    if (lap.letter.col === inside.col && lap.letter.row === inside.row && lap.turn === turn) {
      // Clean corner continuing the current lap!
      appendStrokePoint(lap.stroke, tx, ty);
      return;
    }
    // If the lap just reached the closing corner, finish it instead of breaking!
    if (lap.progress >= 4 * BLOCK_PITCH - LAP_COMPLETE_EPS) {
      finishLap(state, lap.letter);
      if (state.phase !== 'playing') return;
    } else {
      // Turned away from the building being circled
      breakActiveLap(state, 'turned-away');
    }
  }

  // Check if the building on the inside of this turn is an unclaimed lettered building
  const target = findPaintableLetterAt(state, inside.col, inside.row);
  if (target) {
    let stroke;
    let initialProgress = 0;
    let startTime = state.time;
    const cand = state.candidateRun && state.candidateRun.letters.some(l => l.index === target.index)
      ? state.candidateRun
      : (state.recentCandidate &&
          Math.hypot(state.recentCandidate.crossX - tx, state.recentCandidate.crossY - ty) < 0.5 &&
          state.car.distTraveled - state.recentCandidate.atDist <= getPaintRestoreWindow(state) &&
          state.recentCandidate.letters.some(l => l.index === target.index)
          ? state.recentCandidate
          : null);
    if (cand) {
      stroke = cand.stroke;
      stroke.state = 'live';
      stroke.alpha = 1;
      stroke.fadeElapsed = 0;
      initialProgress = Math.min(BLOCK_PITCH, cand.dist);
      startTime = cand.startTime;
      appendStrokePoint(stroke, tx, ty);
      state.candidateRun = null;
      state.recentCandidate = null;
    } else {
      if (state.candidateRun) clearCandidateRun(state, false, 'new-target');
      stroke = createStroke(state, tx, ty);
    }
    state.activeLap = {
      letter: target,
      turn,
      progress: initialProgress,
      startTime,
      stroke,
    };
    state.events.push({ type: 'turnSnap', dir: newDir });
  } else {
    if (state.candidateRun) {
      clearCandidateRun(state, false, 'non-letter-turn');
    }
  }
}

function updateStrokesAndReveals(state, dt) {
  // Update fading & unwinding tire-track strokes
  for (let i = state.strokes.length - 1; i >= 0; i--) {
    const s = state.strokes[i];
    if (s.state === 'fade' || s.state === 'done') {
      s.fadeElapsed += dt;
      s.alpha = Math.max(0, 1 - s.fadeElapsed / s.fadeDuration);
      if (s.fadeElapsed >= s.fadeDuration) {
        state.strokes.splice(i, 1);
      }
    } else if (s.state === 'unwind') {
      s.unwindElapsed += dt;
      const frac = Math.max(0, 1 - s.unwindElapsed / s.unwindDuration);
      s.points = trimPolylinePrefix(s.origPoints, s.totalLength * frac);
      if (s.unwindElapsed >= s.unwindDuration || s.points.length < 2) {
        state.strokes.splice(i, 1);
      }
    }
  }

  // Update hint flash timer
  if (state.hintFlash) {
    state.hintFlash.elapsed += dt;
    if (state.hintFlash.elapsed >= state.hintFlash.duration) {
      state.hintFlash = null;
    }
  }

  // Animate letter fill reveal
  for (let i = 0; i < state.letters.length; i++) {
    const l = state.letters[i];
    if (l.claimed && l.revealProgress < 1) {
      l.revealProgress = Math.min(1, l.revealProgress + dt / CLAIM_REVEAL_S);
    }
  }
}

/**
 * Advance Challenge Screen state by one fixed simulation step (dt = 1/60 s).
 */
export function stepChallenge(state, input, dt) {
  state.events = [];

  if (input && input.pausePressed && state.phase === 'playing') {
    state.paused = !state.paused;
  }

  const car = state.car;
  car.prevX = car.x;
  car.prevY = car.y;

  if (state.paused) {
    return state;
  }

  state.tick += 1;
  state.time = state.tick * dt;

  // Always animate reveals, hints & fading/unwinding strokes even right after completion
  updateStrokesAndReveals(state, dt);

  if (state.phase !== 'playing') {
    return state;
  }

  // Active play clock & optional countdown timer
  state.elapsedTime += dt;
  if (state.timerOn) {
    const prevWhole = Math.ceil(state.remainingTime);
    state.remainingTime = Math.max(0, state.timeLimitSec - state.elapsedTime);
    const nextWhole = Math.ceil(state.remainingTime);
    if (nextWhole <= 10 && nextWhole > 0 && nextWhole < prevWhole) {
      state.events.push({ type: 'timerTick', secondsLeft: nextWhole });
    }
    if (state.remainingTime <= 0) {
      state.phase = 'timeout';
      car.speed = 0;
      breakActiveLap(state, 'timeout');
      clearCandidateRun(state, false, 'timeout');
      state.events.push({ type: 'timeout' });
      return state;
    }
  }

  const maze = state.maze;
  const held = getHeldDir(input);
  const bufferSec = state.turnBufferMs / 1000;
  const turnWindow = state.turnBufferMs > 0 ? TURN_WINDOW_BUFFERED : TURN_WINDOW_RAW;

  // 1. Decay buffered turn timer if player released the direction
  if (car.wantDir && !held) {
    if (bufferSec <= 0) {
      car.wantDir = null;
      car.wantTimer = 0;
    } else {
      car.wantTimer = Math.max(0, car.wantTimer - dt);
      const waitingForNext = state.rememberTurnUntilNext &&
        Number.isFinite(car.wantTargetDist) &&
        car.distTraveled <= car.wantTargetDist + 1e-4;
      if (car.wantTimer <= 0 && !waitingForNext) {
        car.wantDir = null;
      }
    }
  }

  // 2. Process steering intent
  if (held) {
    if (held === car.dir) {
      car.wantDir = null;
      car.wantTimer = 0;
    } else if (held === OPPOSITE[car.dir]) {
      // Instant 180-degree reverse
      car.wantDir = null;
      car.wantTimer = 0;
      if (INSTANT_REVERSE) {
        state.pendingStraightCross = null;
        car.lastTurn = null;
        car.dir = held;
        car.speed = state.cruiseSpeed;
        breakActiveLap(state, 'reversed');
        clearCandidateRun(state, true, 'reversed');
        state.events.push({ type: 'reverse', dir: held });
      }
    } else {
      // Perpendicular turn request: shared by touch, keyboard, and gamepad.
      // Refresh every tick, so a held turn never expires before it can be taken.
      let toNext = distanceToNextIntersection(car);
      if (toNext <= 1e-4 && car.lastTurn && car.lastTurn.dir === car.dir &&
          Math.hypot(car.x - car.lastTurn.x, car.y - car.lastTurn.y) < 0.01) {
        toNext = BLOCK_PITCH;
      }
      car.wantDir = held;
      car.wantTimer = bufferSec > 0 ? bufferSec : dt;
      car.wantTargetDist = car.distTraveled + toNext;
    }
  }

  // 3. Speed update (crisp arcade cruise speed)
  if (car.speed <= 0.01 && car.wantDir && canMoveDir(car.wantDir, car.x, car.y, maze)) {
    // Stopped at a border T-intersection with a valid turn buffered: snap & go
    if (isHorizontal(car.dir)) {
      const snapX = nearestRoadCenter(car.x, maze);
      if (Math.abs(car.x - snapX) <= turnWindow) {
        const oldDir = car.dir;
        car.x = snapX;
        car.dir = car.wantDir;
        car.wantDir = null;
        car.wantTimer = 0;
        handleCornerTurn(state, oldDir, car.dir, car.x, car.y);
      }
    } else {
      const snapY = nearestRoadCenter(car.y, maze);
      if (Math.abs(car.y - snapY) <= turnWindow) {
        const oldDir = car.dir;
        car.y = snapY;
        car.dir = car.wantDir;
        car.wantDir = null;
        car.wantTimer = 0;
        handleCornerTurn(state, oldDir, car.dir, car.x, car.y);
      }
    }
  }

  if (canMoveDir(car.dir, car.x, car.y, maze)) {
    car.speed = state.cruiseSpeed;
    car.startedMoving = true;
  } else {
    car.speed = 0;
  }

  // 4. Advance position along active road centerline, executing buffered turns cleanly
  let remaining = car.speed * dt;
  let movedThisTick = 0;

  if (remaining > 0) {
    const horiz = isHorizontal(car.dir);
    const v = DIR_VEC[car.dir];

    // Check if a buffered perpendicular turn can execute at a nearby/crossed intersection.
    // Visit intersections in travel order, including every intersection crossed by this step.
    if (car.wantDir) {
      const curCoord = horiz ? car.x : car.y;
      const stepSign = horiz ? v.x : v.y;
      const lateWindow = getLateTurnWindow(state);

      let turnCenter = null;
      for (let n = 0; n <= maze.buildingsPerSide; n++) {
        const k = stepSign > 0 ? n : maze.buildingsPerSide - n;
        const center = roadCenter(k);
        const delta = (center - curCoord) * stepSign; // > 0: ahead; < 0: already passed
        if (delta > Math.max(turnWindow, remaining) + 1e-6) break;
        const eligible = delta < 0
          ? -delta <= lateWindow + 1e-6
          : delta <= Math.max(turnWindow, remaining) + 1e-6;
        if (!eligible) continue;
        const tx = horiz ? center : car.x;
        const ty = horiz ? car.y : center;
        // Late forgiveness applies when the car drove straight past a corner.
        // If it already turned there, queue the new direction for the next intersection.
        const alreadyTurned = delta <= 1e-4 && car.lastTurn && car.lastTurn.dir === car.dir &&
          Math.hypot(tx - car.lastTurn.x, ty - car.lastTurn.y) < 0.01;
        if (alreadyTurned) continue;
        if (canMoveDir(car.wantDir, tx, ty, maze)) {
          turnCenter = center;
          break;
        }
      }

      if (turnCenter !== null) {
        const tx = horiz ? turnCenter : car.x;
        const ty = horiz ? car.y : turnCenter;
        if (canMoveDir(car.wantDir, tx, ty, maze)) {
          const oldX = car.x;
          const oldY = car.y;
          const oldDir = car.dir;
          const distToTurn = Math.abs(turnCenter - curCoord);
          const used = Math.min(remaining, distToTurn);

          // Process straight segment up to the turn corner only if corner is ahead (not snapping back)
          if ((turnCenter - curCoord) * stepSign > 1e-4) {
            processStraightSegment(state, oldX, oldY, tx, ty, oldDir);
          }

          car.x = tx;
          car.y = ty;
          car.dir = car.wantDir;
          car.wantDir = null;
          car.wantTimer = 0;
          car.distTraveled += used;
          movedThisTick += used;
          remaining = Math.max(0, remaining - used);

          if (state.phase === 'playing') {
            handleCornerTurn(state, oldDir, car.dir, tx, ty);
          }
        }
      }
    }

    // Move remaining distance along current direction
    if (remaining > 0 && state.phase === 'playing') {
      const oldX = car.x;
      const oldY = car.y;
      const v2 = DIR_VEC[car.dir];
      let nx = oldX + v2.x * remaining;
      let ny = oldY + v2.y * remaining;
      let hitBorder = false;

      if (nx < maze.minRoad) { nx = maze.minRoad; hitBorder = true; }
      if (nx > maze.maxRoad) { nx = maze.maxRoad; hitBorder = true; }
      if (ny < maze.minRoad) { ny = maze.minRoad; hitBorder = true; }
      if (ny > maze.maxRoad) { ny = maze.maxRoad; hitBorder = true; }

      const segDist = Math.hypot(nx - oldX, ny - oldY);
      car.x = nx;
      car.y = ny;
      car.distTraveled += segDist;
      movedThisTick += segDist;

      if (segDist > 1e-4) {
        processStraightSegment(state, oldX, oldY, nx, ny, car.dir);
      }

      // Outer corner auto-turn so the car flows smoothly around corner buildings (like S and top-right G)
      if (hitBorder && state.phase === 'playing') {
        const atLeft = car.x <= maze.minRoad + 0.01;
        const atRight = car.x >= maze.maxRoad - 0.01;
        const atTop = car.y <= maze.minRoad + 0.01;
        const atBottom = car.y >= maze.maxRoad - 0.01;
        const atCorner = (atLeft || atRight) && (atTop || atBottom);

        if (atCorner) {
          const oldDir = car.dir;
          const autoDir = isHorizontal(car.dir)
            ? (atTop ? 'down' : 'up')
            : (atLeft ? 'right' : 'left');
          car.dir = autoDir;
          car.wantDir = null;
          car.wantTimer = 0;
          handleCornerTurn(state, oldDir, autoDir, car.x, car.y);
        } else {
          // Hit a straight outer border T-intersection with no turn buffered -> stopped
          car.speed = 0;
        }
      }
    }
  }

  // 5. Wheel animation
  car.wheelFrame = Math.floor(car.distTraveled / WHEEL_DIST_PER_FRAME) & 3;

  // 6. Stall check: if stopped for even a brief moment while painting, paint evaporates
  if (movedThisTick < 0.05) {
    car.stallTimer += dt;
    if (car.stallTimer >= STALL_GRACE_S) {
      if (state.activeLap) breakActiveLap(state, 'stalled');
      if (state.candidateRun) clearCandidateRun(state, true, 'stalled');
    }
  } else {
    car.stallTimer = 0;
  }

  // 7. Max lap duration check
  if (state.activeLap && state.time - state.activeLap.startTime > LAP_MAX_DURATION_S) {
    breakActiveLap(state, 'too-slow');
  }

  return state;
}
