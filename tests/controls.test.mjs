// Headless steering tests through the real on-screen joystick and Gamepad input paths.
// Run with: node tests/controls.test.mjs   (REPORT=1 prints the success-rate table)
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.CHALLENGE_ROOT
  ? pathToFileURL(path.resolve(process.env.CHALLENGE_ROOT) + '/')
  : new URL('../', import.meta.url);
const load = (p) => import(new URL(p, root).href);
const { createInputManager } = await load('engine/input/input.js');
const { createChallengeState } = await load('engine/sim/state.js');
const { stepChallenge } = await load('engine/sim/step.js');
const { roadCenter } = await load('engine/sim/maze.js');
const { FIXED_DT } = await load('engine/sim/config.js');

let clock = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { hidden: false });

let pads = [];
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => pads },
  configurable: true,
});

const V = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

export function createControls() {
  window = new EventTarget();
  document = Object.assign(new EventTarget(), { hidden: false });
  const makeEl = () => Object.assign(new EventTarget(), {
    classList: { toggle() {} },
    style: {},
    contains() { return true; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    setPointerCapture() {},
    releasePointerCapture() {},
  });
  const els = {};
  for (const id of ['padZone', 'stick', 'knob', 'dup', 'ddown', 'dleft', 'dright']) els[id] = makeEl();
  const dpad = makeEl();
  dpad.querySelector = (sel) => els[sel.slice(1)];
  clock = 1000;
  pads = [];
  const mgr = createInputManager({ swipeElement: null, dpadElement: dpad });
  let touchDown = false;
  let current = null;

  function pointer(type, x = 100, y = 100) {
    const e = new Event(type, { cancelable: true });
    Object.assign(e, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y });
    els.padZone.dispatchEvent(e);
  }

  const vec = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const dpadButton = { up: 12, down: 13, left: 14, right: 15 };

  function set(mode, dir) {
    if (dir === current) return;
    current = dir;
    if (mode === 'touch') {
      if (!dir) {
        if (touchDown) pointer('pointerup');
        touchDown = false;
      } else {
        const [x, y] = vec[dir];
        pointer(touchDown ? 'pointermove' : 'pointerdown', 100 + x * 70, 100 + y * 70);
        touchDown = true;
      }
      return;
    }
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const axes = [0, 0, 0, 0];
    if (dir) {
      if (mode === 'dpad') buttons[dpadButton[dir]] = { pressed: true, value: 1 };
      else {
        axes[0] = vec[dir][0];
        axes[1] = vec[dir][1];
      }
    }
    pads = [null, { connected: true, buttons, axes, mapping: 'standard' }];
  }

  function setDpad(dirs) {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    for (const d of dirs) buttons[dpadButton[d]] = { pressed: true, value: 1 };
    pads = [{ connected: true, buttons, axes: [0, 0, 0, 0], mapping: 'standard' }];
  }

  return { mgr, set, setDpad, pointer };
}

// One trial: drive toward an interior intersection and request a perpendicular turn.
// pressMs and releaseMs are relative to the moment the car would reach that intersection.
// The car starts just after the previous intersection, 23.6 game units before the target.
export function trial({ mode = 'touch', travel = 'right', turn = 'up', pressMs = -50,
  releaseMs = 150, phase = 0, hz = 60, forward = true, speedFactor = 1, paint = false, absoluteSpeed = null } = {}) {
  const c = createControls();
  const cx = roadCenter(4), cy = roadCenter(4);
  const v = V[travel], w = V[turn];
  // Building on the inside of this turn, optionally lettered to verify paint survival.
  const inside = {
    col: Math.floor(4 - v.x * 0.5 + w.x * 0.5),
    row: Math.floor(4 - v.y * 0.5 + w.y * 0.5),
  };
  const letters = paint ? [{ index: 0, char: 'S', ...inside }] : [];
  const st = createChallengeState({ mazeSize: 8, letters }, { speedFactor });
  st.phase = 'playing';
  if (absoluteSpeed !== null) st.cruiseSpeed = absoluteSpeed;
  const startDist = 23.6 - phase * st.cruiseSpeed * FIXED_DT;
  st.car.x = cx - v.x * startDist;
  st.car.y = cy - v.y * startDist;
  st.car.prevX = st.car.x;
  st.car.prevY = st.car.y;
  st.car.dir = travel;
  st.car.speed = st.cruiseSpeed;
  const arrivalMs = startDist / st.cruiseSpeed * 1000;
  const start = clock;
  if (pressMs < -arrivalMs + 1) throw new Error('Test input begins before the trial: ' + pressMs);
  let result = null;
  let accumulator = 0;
  let elapsed = 0;
  const frameMs = 1000 / hz;

  const desired = (tm) => {
    const rel = tm - arrivalMs;
    if (rel >= pressMs - 1e-6 && rel < releaseMs - 1e-6) return turn;
    if (rel < pressMs && forward) return travel;
    return null;
  };
  c.set(mode, desired(0));
  // Seed the initial forward input.
  while (elapsed < arrivalMs + 300 && !result) {
    const frameEnd = elapsed + frameMs;
    const events = [arrivalMs + pressMs, arrivalMs + releaseMs]
      .filter((tm) => tm > elapsed && tm <= frameEnd).sort((a, b) => a - b);
    for (const e of events) {
      clock = start + e + 0.0001;
      c.set(mode, desired(e + 0.0001));
    }
    accumulator += frameMs / 1000;
    elapsed = frameEnd;
    clock = start + elapsed;
    c.set(mode, desired(elapsed));
    if (c.mgr.sample) c.mgr.sample();
    while (accumulator + 1e-9 >= FIXED_DT && !result) {
      stepChallenge(st, c.mgr.poll(), FIXED_DT);
      accumulator -= FIXED_DT;
      const car = st.car;
      if (car.dir !== travel) {
        const along = (car.x - cx) * v.x + (car.y - cy) * v.y;
        result = {
          ok: car.dir === turn && Math.abs(along) < 0.01,
          dir: car.dir, x: car.x, y: car.y,
          paint: !!st.activeLap,
          brokenLaps: st.brokenLaps,
          perfect: st.perfect,
        };
      }
    }
  }
  c.mgr.destroy();
  return result || { ok: false, dir: st.car.dir, x: st.car.x, y: st.car.y };
}

const TURN_PAIRS = [];
for (const travel of ['up', 'down', 'left', 'right']) {
  for (const turn of ['up', 'down', 'left', 'right']) {
    if (V[travel].x * V[turn].y !== V[travel].y * V[turn].x) TURN_PAIRS.push({ travel, turn });
  }
}

export const SCENARIOS = {
  'Hold continuously while approaching': [],
  'Flick early, release before corner': [],
  'Press near corner, release after it': [],
  'Press late (up to 100 ms)': [],
  'Early input at slower speed (45 units/s)': [],
  'Quick 8 ms tap between simulation steps': [],
};
// Early inputs begin after the forgiveness window of the previous intersection,
// so each one unambiguously requests a turn at the target intersection.
for (const p of [-210, -180, -150, -100, -50]) {
  SCENARIOS['Hold continuously while approaching'].push({ pressMs: p, releaseMs: 150 });
}
for (const p of [-210, -180, -150, -120, -100, -80, -60, -50]) {
  SCENARIOS['Flick early, release before corner'].push({ pressMs: p, releaseMs: p + 40 });
}
for (const p of [-200, -150, -100, -50, -20, 0]) {
  for (const r of [40, 100, 150]) {
    SCENARIOS['Press near corner, release after it'].push({ pressMs: p, releaseMs: r });
  }
}
for (const p of [10, 20, 40, 60, 80, 100]) {
  for (const d of [30, 100]) SCENARIOS['Press late (up to 100 ms)'].push({ pressMs: p, releaseMs: p + d });
}
for (const p of [-350, -330, -310, -290, -270]) {
  SCENARIOS['Early input at slower speed (45 units/s)'].push(
    { pressMs: p, releaseMs: 150, absoluteSpeed: 45 },
    { pressMs: p, releaseMs: p + 40, absoluteSpeed: 45 },
  );
}
for (const p of [-200, -120, -60, -30, 20, 50, 80]) {
  SCENARIOS['Quick 8 ms tap between simulation steps'].push({ pressMs: p, releaseMs: p + 8 });
}

export function runAll(extra = {}) {
  const report = {};
  for (const [name, cases] of Object.entries(SCENARIOS)) {
    report[name] = {};
    for (const mode of ['touch', 'gamepad']) {
      let ok = 0, total = 0;
      const fails = [];
      for (const hz of [60, 120]) {
        for (const phase of [0.15, 0.7]) {
          cases.forEach((cs, i) => {
            const pair = TURN_PAIRS[(i + (hz === 120 ? 3 : 0) + (phase > 0.5 ? 1 : 0)) % TURN_PAIRS.length];
            const r = trial({ mode, hz, phase, ...pair, ...extra, ...cs });
            total++;
            if (r.ok) ok++; else fails.push({ ...cs, hz, phase, ...pair, result: r });
          });
        }
      }
      report[name][mode] = { ok, total, fails };
    }
  }
  return report;
}

export function printReport(report) {
  const fmt = (r) => (r.ok + '/' + r.total + ' (' + (100 * r.ok / r.total).toFixed(1) + '%)');
  let to = 0, tt = 0, go = 0, gt = 0;
  for (const [name, r] of Object.entries(report)) {
    console.log(name + ': touch ' + fmt(r.touch) + ', gamepad ' + fmt(r.gamepad));
    to += r.touch.ok; tt += r.touch.total; go += r.gamepad.ok; gt += r.gamepad.total;
  }
  console.log('TOTAL: touch ' + fmt({ ok: to, total: tt }) + ', gamepad ' + fmt({ ok: go, total: gt }));
}


// Establish a real lap around S, then turn late at its upper-right corner.
// This includes speeds that land exactly on an intersection.
function latePaintTrial({ mode = 'touch', lateTicks = 3, offset = 0, options = {} } = {}) {
  const c = createControls();
  const st = createChallengeState({ mazeSize: 8, letters: [{ index: 0, char: 'S', col: 0, row: 7 }] }, options);
  st.phase = 'playing';
  const car = st.car;
  car.x = roadCenter(0) + offset;
  car.y = roadCenter(8);
  car.dir = 'right';

  while (car.dir === 'right') {
    const near = roadCenter(1) - car.x <= st.cruiseSpeed * FIXED_DT + 1e-8;
    stepChallenge(st, near ? { up: true } : {}, FIXED_DT);
  }
  assert.ok(st.activeLap, 'lap begins');
  let guard = 0;
  while (car.y > roadCenter(7) + 1e-6 && guard++ < 200) stepChallenge(st, {}, FIXED_DT);
  for (let i = 0; i < lateTicks; i++) stepChallenge(st, {}, FIXED_DT);
  const overshoot = roadCenter(7) - car.y;
  c.set(mode, 'left');
  stepChallenge(st, c.mgr.poll(), FIXED_DT);
  c.mgr.destroy();
  return { st, overshoot };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const extra = process.env.SPEED_FACTOR ? { speedFactor: Number(process.env.SPEED_FACTOR) } : {};
  const report = runAll(extra);
  printReport(report);

  // Paint recovery is measured for both old and new builds when comparing versions.
  let paintOk = 0, paintTotal = 0;
  for (const mode of ['touch', 'gamepad']) {
    for (const offset of [0, 0.3]) {
      for (const lateTicks of [0, 1, 2, 3, 4, 5]) {
        const { st } = latePaintTrial({ mode, lateTicks, offset, options: extra });
        paintTotal++;
        if (st.car.dir === 'left' && st.activeLap && st.brokenLaps === 0 && st.perfect) paintOk++;
      }
    }
  }
  console.log('LATE TURN PAINT RECOVERY: ' + paintOk + '/' + paintTotal);

  if (process.env.FAILS) {
    for (const [name, r] of Object.entries(report)) {
      const grouped = {};
      for (const mode of ['touch', 'gamepad']) for (const f of r[mode].fails) {
        const k = mode + ' ' + f.pressMs + ' -> ' + f.releaseMs;
        grouped[k] = (grouped[k] || 0) + 1;
      }
      console.log(name, JSON.stringify(grouped));
    }
  }

  if (!process.env.REPORT) {
    for (const [name, r] of Object.entries(report)) {
      for (const mode of ['touch', 'gamepad']) {
        // A gamepad press that starts and ends between polls cannot be observed.
        if (mode === 'gamepad' && name.startsWith('Quick 8 ms')) continue;
        assert.equal(r[mode].ok, r[mode].total,
          name + ' / ' + mode + ': ' + JSON.stringify(r[mode].fails.slice(0, 3)));
      }
    }
    assert.equal(paintOk, paintTotal, 'late turns preserve the active painted lap');

    const config = await load('engine/sim/config.js');
    const base = createChallengeState({ mazeSize: 8, letters: [] });
    assert.ok(Math.abs(base.cruiseSpeed - 75 * 8 / 9 * config.STARBUGGY_SPEED_PERCENT / 100) < 1e-9);
    for (const percent of [100, 90, 88.875, 0.5, 150]) {
      const st = createChallengeState({ mazeSize: 8, letters: [] }, { speedPercent: percent });
      assert.ok(Math.abs(st.cruiseSpeed - 75 * 8 / 9 * percent / 100) < 1e-9);
    }
    const multiplied = createChallengeState({ mazeSize: 8, letters: [] }, { speedPercent: 90, speedFactor: 0.5 });
    assert.ok(Math.abs(multiplied.cruiseSpeed - 30) < 1e-9);

    // Constant speed, with no acceleration or slowdown when the controls are released.
    {
      const st = createChallengeState({ mazeSize: 8, letters: [] });
      st.phase = 'playing';
      st.car.x = roadCenter(1); st.car.y = roadCenter(4); st.car.dir = 'right';
      for (const inp of [{ right: true }, {}, {}, { right: true }]) {
        const x = st.car.x;
        stepChallenge(st, inp, FIXED_DT);
        assert.equal(st.car.speed, st.cruiseSpeed);
        assert.ok(Math.abs(st.car.x - x - st.cruiseSpeed * FIXED_DT) < 1e-9);
      }
    }

    // Every direction and turn combination, including the Xbox D-pad.
    for (const mode of ['touch', 'gamepad', 'dpad']) {
      for (const pair of TURN_PAIRS) {
        for (const pressMs of [-180, -80, 0, 60, 100]) {
          const r = trial({ mode, ...pair, pressMs, releaseMs: pressMs + 40, phase: 0.4 });
          assert.ok(r.ok, mode + ' ' + JSON.stringify({ ...pair, pressMs, r }));
        }
      }
    }

    // Overlapping Xbox D-pad presses: the most recently pressed direction wins.
    {
      const c = createControls();
      c.setDpad(['up']);
      assert.equal(c.mgr.poll().up, true);
      c.setDpad(['up', 'left']);
      assert.equal(c.mgr.poll().left, true);
      assert.equal(c.mgr.poll().left, true);
      c.setDpad(['up']);
      assert.equal(c.mgr.poll().up, true);
      c.setDpad([]);
      const released = c.mgr.poll();
      assert.equal(released.up || released.down || released.left || released.right, false);
      c.mgr.destroy();
    }

    // Too late to rewind: use the next intersection instead.
    {
      const c = createControls();
      const st = createChallengeState({ mazeSize: 8, letters: [] });
      st.phase = 'playing';
      st.car.x = roadCenter(3) + 11;
      st.car.y = roadCenter(4);
      st.car.dir = 'right';
      c.set('touch', 'up');
      for (let i = 0; i < 40 && st.car.dir === 'right'; i++) stepChallenge(st, c.mgr.poll(), FIXED_DT);
      assert.equal(st.car.dir, 'up');
      assert.equal(st.car.x, roadCenter(4));
      c.mgr.destroy();
    }

    // Never turn off the outer edge of the board.
    {
      const st = createChallengeState({ mazeSize: 8, letters: [] });
      st.phase = 'playing';
      st.car.x = roadCenter(3); st.car.y = roadCenter(0); st.car.dir = 'right';
      for (let i = 0; i < 30; i++) {
        stepChallenge(st, { up: true }, FIXED_DT);
        assert.equal(st.car.y, roadCenter(0));
        assert.equal(st.car.dir, 'right');
      }
    }

    // Continuing straight through a corner must still break the lap,
    // even when a simulation step lands exactly on that corner.
    {
      const { st } = latePaintTrial({ lateTicks: 12 });
      assert.equal(st.activeLap, null);
      assert.equal(st.perfect, false);
    }

    // A high-speed step crossing several intersections still takes the first one.
    {
      const st = createChallengeState({ mazeSize: 8, letters: [] });
      st.phase = 'playing';
      st.cruiseSpeed = 3000;
      st.car.x = roadCenter(3) + 12; st.car.y = roadCenter(4); st.car.dir = 'right';
      stepChallenge(st, { up: true }, FIXED_DT);
      assert.equal(st.car.dir, 'up');
      assert.equal(st.car.x, roadCenter(4));
    }

    console.log('ALL CONTROL TESTS PASSED');
  }
}
