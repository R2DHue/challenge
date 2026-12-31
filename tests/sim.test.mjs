import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TURN_WINDOW_BUFFERED, LATE_TURN_MS, FIXED_DT, HINT_FLASH_S, TRACK_FADE_S, WRONG_UNWIND_S } from '../engine/sim/config.js';
import { roadCenter } from '../engine/sim/maze.js';
import { createChallengeState } from '../engine/sim/state.js';
import { stepChallenge } from '../engine/sim/step.js';
import { DIR_ANGLE } from '../engine/render/canvas2d.js';

const screensData = JSON.parse(fs.readFileSync(new URL('../data/screens.json', import.meta.url), 'utf8'));
const screens = screensData.screens;
const level1 = screens[0];

function polylineLen(pts) {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    sum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return sum;
}

// Drive cleanly along road segments using buffered turns (no oscillating past target)
function drivePath(state, waypoints, maxTicksPerLeg = 140) {
  const eventsSeen = [];
  for (let w = 0; w < waypoints.length; w++) {
    const [gx, gy] = waypoints[w];
    const tx = roadCenter(gx);
    const ty = roadCenter(gy);
    let arrived = false;
    for (let i = 0; i < maxTicksPerLeg; i++) {
      const dx = tx - state.car.x;
      const dy = ty - state.car.y;
      if (state.phase === 'complete' || Math.hypot(dx, dy) < 0.65) { arrived = true; break; }
      const inp = {};
      if (Math.abs(dx) >= Math.abs(dy)) {
        if (dx > 0) inp.right = true; else inp.left = true;
      } else {
        if (dy > 0) inp.down = true; else inp.up = true;
      }
      stepChallenge(state, inp, FIXED_DT);
      if (state.events.length) eventsSeen.push(...state.events);
      if (Math.hypot(tx - state.car.x, ty - state.car.y) < 0.65) { arrived = true; break; }
    }
    assert.ok(arrived, `Failed to reach waypoint (${gx},${gy}), car at (${state.car.x.toFixed(1)},${state.car.y.toFixed(1)})`);
  }
  return eventsSeen;
}

// General bot: navigate to any building's corner without reversing or stalling, then circle it cleanly!
function botCompleteLevel(screen) {
  const st = createChallengeState(screen, {});
  st.phase = 'playing';
  const N = st.maze.buildingsPerSide;

  function gridPos() {
    return [
      Math.round((st.car.x - st.maze.borderPad) / st.maze.blockPitch),
      Math.round((st.car.y - st.maze.borderPad) / st.maze.blockPitch),
    ];
  }

  // Plan a shortest route without reversing. A new turn is queued for an upcoming
  // intersection after the car has already turned, just like a player's early input.
  function gotoIntersection(tx, ty) {
    const [cx, cy] = gridPos();
    if (cx === tx && cy === ty) return;
    const vec = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
    const car = st.car;
    const [vx, vy] = vec[car.dir];
    const gx = (car.x - st.maze.borderPad) / st.maze.blockPitch;
    const gy = (car.y - st.maze.borderPad) / st.maze.blockPitch;
    const along = vx !== 0 ? gx : gy;
    const sign = vx + vy;
    const nearest = Math.round(along);
    const onNode = Math.abs(along - nearest) < 0.001;
    const aheadK = onNode ? nearest : (sign > 0 ? Math.ceil(along) : Math.floor(along));
    const behindK = sign > 0 ? Math.floor(along) : Math.ceil(along);
    const at = (k) => vx !== 0 ? [k, Math.round(gy)] : [Math.round(gx), k];

    const queue = [];
    const seen = new Set();
    function push(x, y, dir, route) {
      if (x < 0 || y < 0 || x > N || y > N) return;
      const key = x + ',' + y + ',' + dir;
      if (seen.has(key)) return;
      seen.add(key);
      queue.push({ x, y, dir, route });
    }
    const lateWindow = Math.min(st.maze.blockPitch * 0.45,
      Math.max(TURN_WINDOW_BUFFERED, st.cruiseSpeed * LATE_TURN_MS / 1000));
    if (onNode) {
      const turnedHere = car.lastTurn && car.lastTurn.dir === car.dir &&
        Math.hypot(car.x - car.lastTurn.x, car.y - car.lastTurn.y) < 0.01;
      const [x, y] = at(aheadK);
      if (turnedHere) push(x + vx, y + vy, car.dir, [[x + vx, y + vy]]);
      else push(x, y, car.dir, []);
    } else {
      const [x, y] = at(aheadK);
      const [bx, by] = at(behindK);
      const turnedBehind = car.lastTurn && car.lastTurn.dir === car.dir &&
        Math.hypot(roadCenter(bx) - car.lastTurn.x, roadCenter(by) - car.lastTurn.y) < 0.01;
      if (!turnedBehind && Math.abs(along - behindK) * st.maze.blockPitch < lateWindow - 1) {
        for (const d of Object.keys(vec)) {
          const [dx, dy] = vec[d];
          if (dx * vx + dy * vy !== 0) continue;
          push(bx + dx, by + dy, d, [[bx + dx, by + dy]]);
        }
      }
      push(x, y, car.dir, [[x, y]]);
    }

    while (queue.length) {
      const node = queue.shift();
      if (node.x === tx && node.y === ty) {
        drivePath(st, node.route);
        return;
      }
      for (const d of Object.keys(vec)) {
        if (d === opp[node.dir]) continue;
        const [dx, dy] = vec[d];
        const x = node.x + dx, y = node.y + dy;
        push(x, y, d, [...node.route, [x, y]]);
      }
    }
    assert.fail('Bot found no route to (' + tx + ',' + ty + ')');
  }

  for (let k = 0; k < st.letters.length; k++) {
    const l = st.letters[k];
    const corners = [
      [l.col,     l.row    ], // TL (0)
      [l.col + 1, l.row    ], // TR (1)
      [l.col + 1, l.row + 1], // BR (2)
      [l.col,     l.row + 1], // BL (3)
    ];
    const [cx, cy] = gridPos();
    // Pick nearest corner of building (l.col, l.row)
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 4; i++) {
      const d = Math.abs(corners[i][0] - cx) + Math.abs(corners[i][1] - cy);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    gotoIntersection(corners[bestIdx][0], corners[bestIdx][1]);

    // Choose CW (+1) or CCW (-1) so the first leg of the loop is NOT opposite to current car.dir
    const cwNext = corners[(bestIdx + 1) % 4];
    const dx = cwNext[0] - corners[bestIdx][0];
    const dy = cwNext[1] - corners[bestIdx][1];
    const cwDir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' }[st.car.dir];
    const step = (cwDir !== opp) ? 1 : 3; // 1 = CW, 3 = CCW

    const loop = [
      corners[(bestIdx + step) % 4],
      corners[(bestIdx + 2 * step) % 4],
      corners[(bestIdx + 3 * step) % 4],
      corners[bestIdx],
    ];
    drivePath(st, loop);
    assert.equal(st.letters[k].claimed, true, `Level ${screen.level} (${screen.word}): letter ${k} (${l.char}) not claimed`);
  }

  assert.equal(st.claimedCount, st.letters.length, `Level ${screen.level}: all letters claimed`);
  assert.equal(st.phase, 'complete', `Level ${screen.level}: phase complete`);
  assert.equal(st.perfect, true, `Level ${screen.level}: PERFECT run`);
  return st;
}

// 1. In-order run: clean lap around S (0,7) then T (1,6)
{
  const st = createChallengeState(level1, {});
  assert.equal(st.requireOrder, true, 'requireOrder defaults to true');
  st.phase = 'playing';
  drivePath(st, [[1,8], [1,7]]);
  assert.ok(st.activeLap !== null && st.activeLap.letter.char === 'S', 'activeLap live on S');
  assert.ok(st.strokes.length >= 1, 'paint strokes laid around S');
  drivePath(st, [[0,7], [0,8]]);
  assert.equal(st.letters[0].claimed, true, 'S claimed');
  assert.equal(st.claimedCount, 1);
  assert.equal(st.perfect, true);

  drivePath(st, [[1,8], [1,7], [2,7], [2,6], [1,6], [1,7]]);
  assert.equal(st.letters[1].claimed, true, 'T claimed');
  assert.equal(st.claimedCount, 2);
  assert.equal(st.perfect, true);
  assert.equal(st.brokenLaps, 0);
  assert.equal(st.wrongLoops, 0);
}

// 2. Plain yellow building (3,7) must lay ZERO paint
{
  const st = createChallengeState(level1, {});
  st.phase = 'playing';
  st.car.x = roadCenter(3);
  st.car.y = roadCenter(8);
  st.car.dir = 'right';
  drivePath(st, [[4,8], [4,7], [3,7], [3,8]]);
  assert.equal(st.strokes.length, 0, 'plain yellow building lays zero paint');
  assert.equal(st.claimedCount, 0);
}

// 3. Broken lap (reversing mid-lap on S) triggers alpha fade evaporation and clears PERFECT
{
  const st = createChallengeState(level1, {});
  st.phase = 'playing';
  drivePath(st, [[1,8], [1,7]]);
  assert.ok(st.activeLap !== null, 'activeLap live on S');
  stepChallenge(st, { down: true }, FIXED_DT);
  assert.equal(st.activeLap, null, 'activeLap cleared on reverse');
  assert.equal(st.brokenLaps, 1);
  assert.equal(st.perfect, false);
  const fading = st.strokes.find(s => s.state === 'fade');
  assert.ok(fading, 'paint stroke entered fade state');
  const alphaStart = fading.alpha;
  const halfTicks = Math.round((TRACK_FADE_S * 0.5) / FIXED_DT);
  for (let i = 0; i < halfTicks; i++) stepChallenge(st, {}, FIXED_DT);
  assert.ok(fading.alpha < alphaStart && fading.alpha > 0.1, `alpha fading mid-way (${fading.alpha})`);
  const restTicks = Math.round((TRACK_FADE_S * 0.7) / FIXED_DT);
  for (let i = 0; i < restTicks; i++) stepChallenge(st, {}, FIXED_DT);
  assert.equal(st.strokes.includes(fading), false, 'faded stroke removed once alpha hits 0');
}

// 4. Buffered turn pressed early before intersection executes cleanly
{
  const st = createChallengeState(level1, { turnBufferMs: 260 });
  st.phase = 'playing';
  for (let i = 0; i < 12; i++) stepChallenge(st, {}, FIXED_DT);
  stepChallenge(st, { up: true }, FIXED_DT);
  assert.equal(st.car.wantDir, 'up');
  for (let i = 0; i < 20; i++) stepChallenge(st, {}, FIXED_DT);
  assert.equal(st.car.dir, 'up', 'buffered UP executed automatically at (1,8)');
}

// 5. Wrong-letter loop triggers black reverse-unwind + wrongLetter event + hint flash (on hinted level), with NO fill
{
  const st = createChallengeState(level1, {});
  assert.equal(st.hints, true, 'Level 1 has hints enabled');
  st.phase = 'playing';
  // Skip S(0,7) and drive directly to T(1,6) at (1,7), then circle T CCW: (2,7)->(2,6)->(1,6)->(1,7)
  st.car.x = roadCenter(1);
  st.car.y = roadCenter(7);
  st.car.dir = 'right';
  const evs = drivePath(st, [[2,7], [2,6], [1,6], [1,7]]);
  const wrongEv = evs.find(e => e.type === 'wrongLetter');
  assert.ok(wrongEv, 'wrongLetter event emitted when painting T before S');
  assert.equal(wrongEv.char, 'T');
  assert.equal(wrongEv.expectedChar, 'S');
  assert.equal(wrongEv.hinted, true);
  assert.equal(st.letters[1].claimed, false, 'T stays unfilled');
  assert.equal(st.claimedCount, 0);
  assert.equal(st.wrongLoops, 1);
  assert.equal(st.perfect, false, 'wrong loop clears PERFECT');

  const unwind = st.strokes.find(s => s.state === 'unwind');
  assert.ok(unwind, 'stroke transitioned to black unwind state');
  const lenStart = polylineLen(unwind.points);
  assert.ok(lenStart > 60, `unwind starts with full perimeter (${lenStart.toFixed(1)})`);

  // Step halfway through WRONG_UNWIND_S: length must shrink from the end (reverse direction)
  const midTicks = Math.max(1, Math.round((WRONG_UNWIND_S * 0.5) / FIXED_DT));
  for (let i = 0; i < midTicks; i++) stepChallenge(st, {}, FIXED_DT);
  const lenMid = polylineLen(unwind.points);
  assert.ok(lenMid > 5 && lenMid < lenStart * 0.75, `unwind shrinking mid-way (${lenMid.toFixed(1)} < ${lenStart.toFixed(1)})`);
  // First point remains anchored while end retreats
  assert.equal(unwind.points[0].x, unwind.origPoints[0].x);
  assert.equal(unwind.points[0].y, unwind.origPoints[0].y);

  // Hint flash should be active on S (index 0)
  assert.ok(st.hintFlash !== null && st.hintFlash.letterIndex === 0, 'hintFlash active on S');

  // Finish unwind
  const endTicks = Math.round((WRONG_UNWIND_S * 0.8) / FIXED_DT);
  for (let i = 0; i < endTicks; i++) stepChallenge(st, {}, FIXED_DT);
  assert.equal(st.strokes.includes(unwind), false, 'unwind stroke removed after finishing');

  // Finish hint flash
  const hintTicks = Math.round((HINT_FLASH_S + 0.1) / FIXED_DT);
  for (let i = 0; i < hintTicks; i++) stepChallenge(st, {}, FIXED_DT);
  assert.equal(st.hintFlash, null, 'hintFlash cleared after duration');
}

// 6. High-level screen (hints: false) does NOT trigger hintFlash on wrong loop
{
  const level7 = screens[6];
  assert.equal(level7.hints, false, 'Level 7 has hints disabled');
  const st = createChallengeState(level7, {});
  st.phase = 'playing';
  // Level 7 is GALAXIES on row 0; circle A(1,0) before G(0,0)
  st.car.x = roadCenter(1);
  st.car.y = roadCenter(1);
  st.car.dir = 'right';
  const evs = drivePath(st, [[2,1], [2,0], [1,0], [1,1]]);
  const wrongEv = evs.find(e => e.type === 'wrongLetter');
  assert.ok(wrongEv, 'wrongLetter emitted on Level 7');
  assert.equal(wrongEv.hinted, false, 'no hint on Level 7');
  assert.equal(st.hintFlash, null, 'hintFlash remains null when hints=false');
  assert.equal(st.letters[1].claimed, false);
}

// 7. Car heading & DIR_ANGLE verification (all 4 directions + 180-degree reverse)
{
  assert.equal(DIR_ANGLE.right, 0, 'native sprite faces right (+X)');
  assert.equal(DIR_ANGLE.down, Math.PI * 0.5);
  assert.equal(DIR_ANGLE.left, Math.PI);
  assert.equal(DIR_ANGLE.up, -Math.PI * 0.5);

  const st = createChallengeState(level1, {});
  st.phase = 'playing';
  st.car.x = roadCenter(1);
  st.car.y = roadCenter(7);
  st.car.dir = 'right';
  drivePath(st, [[2,7]]);
  assert.equal(st.car.dir, 'right');
  drivePath(st, [[2,6]]);
  assert.equal(st.car.dir, 'up');
  drivePath(st, [[1,6]]);
  assert.equal(st.car.dir, 'left');
  drivePath(st, [[1,7]]);
  assert.equal(st.car.dir, 'down');
  // Instant 180-degree reverse: down -> up
  stepChallenge(st, { up: true }, FIXED_DT);
  assert.equal(st.car.dir, 'up', 'heading updates immediately on 180-degree reverse');
}

// 8. Every single level in data/screens.json loads and is 100% completable in order with PERFECT
{
  assert.equal(screens.length, 19, '19 levels present (STARBUGGY + 18 eight-letter words)');
  for (const scr of screens) {
    const res = botCompleteLevel(scr);
    console.log(`Level ${String(scr.level).padStart(2, ' ')} (${scr.word.padEnd(9, ' ')}, ${scr.pathShape.padEnd(13, ' ')}, hints=${String(scr.hints).padEnd(5, ' ')}) -> PERFECT in ${res.elapsedTime.toFixed(2)}s`);
  }
}

console.log('ALL SIM TESTS PASSED (8/8 suites, 19/19 levels completable)');
