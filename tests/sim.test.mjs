import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIXED_DT, TRACK_FADE_S } from '../engine/sim/config.js';
import { roadCenter } from '../engine/sim/maze.js';
import { createChallengeState } from '../engine/sim/state.js';
import { stepChallenge } from '../engine/sim/step.js';

const screensData = JSON.parse(fs.readFileSync(new URL('../data/screens.json', import.meta.url), 'utf8'));
const screen = screensData.screens[0];

// Drive cleanly along road segments using buffered turns (no oscillating past target)
function drivePath(state, waypoints, maxTicksPerLeg = 120) {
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
      if (Math.hypot(tx - state.car.x, ty - state.car.y) < 0.65) { arrived = true; break; }
    }
    assert.ok(arrived, `Failed to reach waypoint (${gx},${gy}), car at (${state.car.x.toFixed(1)},${state.car.y.toFixed(1)})`);
  }
}

// 1. Clean lap around S (0,7) then T (1,6)
{
  const st = createChallengeState(screen, {});
  st.phase = 'playing';
  drivePath(st, [[1,8], [1,7]]);
  assert.ok(st.activeLap !== null && st.activeLap.letter.char === 'S', 'activeLap live on S');
  assert.ok(st.strokes.length >= 1, 'paint strokes laid around S');
  drivePath(st, [[0,7], [0,8]]);
  assert.equal(st.letters[0].claimed, true, 'S claimed');
  assert.equal(st.claimedCount, 1);
  assert.equal(st.perfect, true);

  // Drive to T (1,6) and circle it CCW: (1,8)->(1,7)->(2,7)->(2,6)->(1,6)->(1,7)
  drivePath(st, [[1,8], [1,7], [2,7], [2,6], [1,6], [1,7]]);
  assert.equal(st.letters[1].claimed, true, 'T claimed');
  assert.equal(st.claimedCount, 2);
  assert.equal(st.perfect, true);
  assert.equal(st.brokenLaps, 0);
}

// 2. Plain yellow building (3,7) must lay ZERO paint
{
  const st = createChallengeState(screen, {});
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
  const st = createChallengeState(screen, {});
  st.phase = 'playing';
  drivePath(st, [[1,8], [1,7]]);
  assert.ok(st.activeLap !== null, 'activeLap live on S');
  // Reverse immediately (was heading up -> push down)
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
  const st = createChallengeState(screen, { turnBufferMs: 260 });
  st.phase = 'playing';
  for (let i = 0; i < 12; i++) stepChallenge(st, {}, FIXED_DT);
  stepChallenge(st, { up: true }, FIXED_DT);
  assert.equal(st.car.wantDir, 'up');
  for (let i = 0; i < 20; i++) stepChallenge(st, {}, FIXED_DT);
  assert.equal(st.car.dir, 'up', 'buffered UP executed automatically at (1,8)');
}

// 5. Full 9-letter STARBUGGY run completes with PERFECT
{
  const st = createChallengeState(screen, {});
  st.phase = 'playing';
  // Each diagonal letter (col, row) circled CCW starting from bottom-left corner (col, row+1):
  // (col+1, row+1) -> (col+1, row) -> (col, row) -> (col, row+1) -> then advance right to (col+1, row+1) -> up to (col+1, row) which is bottom-left of next!
  // Wait: even simpler, start from (0,8), circle S, then move to (1,7), circle T, etc.!
  for (let k = 0; k < 7; k++) {
    const col = k, row = 7 - k;
    drivePath(st, [[col + 1, row + 1], [col + 1, row], [col, row], [col, row + 1]]);
    assert.equal(st.letters[k].claimed, true, `Letter ${k} (${st.letters[k].char}) claimed`);
    // Advance to bottom-left corner of next letter (col+1, row)
    drivePath(st, [[col + 1, row + 1], [col + 1, row]]);
  }
  // Now at (7,1) heading up: circle top-right G(7,0) clockwise: (7,0)->(8,0)->(8,1)->(7,1)
  drivePath(st, [[7, 0], [8, 0], [8, 1], [7, 1]]);
  assert.equal(st.letters[7].claimed, true, 'Letter 7 (G) claimed');
  // Now at (7,1) heading left -> circle Y(7,1) CCW: (7,2)->(8,2)->(8,1)->(7,1)
  drivePath(st, [[7, 2], [8, 2], [8, 1], [7, 1]]);
  assert.equal(st.letters[8].claimed, true, 'Y claimed');
  assert.equal(st.claimedCount, 9);
  assert.equal(st.phase, 'complete', 'Challenge complete!');
  assert.equal(st.perfect, true, 'Full 9-letter run is PERFECT!');
  console.log(`Full STARBUGGY PERFECT run completed in ${st.elapsedTime.toFixed(2)}s`);
}

console.log('ALL SIM TESTS PASSED (5/5)');
