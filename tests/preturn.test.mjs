// Early held turns on Challenge Screens, through fresh Gamepad API snapshots and touch.
// Run with: node tests/preturn.test.mjs
// REPORT=1 prints results without failing; CHALLENGE_ROOT compares another checkout.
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
const { roadCenter: R } = await load('engine/sim/maze.js');
const { FIXED_DT } = await load('engine/sim/config.js');

let pads = [];
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => structuredClone(pads) },
  configurable: true,
});

const V = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};
const B = { up: 12, down: 13, left: 14, right: 15 };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const PAIRS = [];
for (const travel of Object.keys(V)) for (const turn of Object.keys(V)) {
  if (V[travel].x * V[turn].y !== V[travel].y * V[turn].x) PAIRS.push({ travel, turn });
}

function controls() {
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  pads = [];
  const el = () => Object.assign(new EventTarget(), {
    classList: { toggle() {} }, style: {}, contains() { return true; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    setPointerCapture() {}, releasePointerCapture() {},
  });
  const els = {};
  for (const id of ['padZone', 'stick', 'knob', 'dup', 'ddown', 'dleft', 'dright']) els[id] = el();
  const zone = el();
  zone.querySelector = (s) => els[s.slice(1)];
  const mgr = createInputManager({ swipeElement: null, dpadElement: zone });
  let touching = false;

  function pad({ x = 0, y = 0, dpad = [] } = {}) {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    for (const d of dpad) buttons[B[d]] = { pressed: true, value: 1 };
    pads = [null, { connected: true, mapping: 'standard', axes: [x, y, 0, 0], buttons }];
  }
  function touch(dir) {
    const p = dir ? V[dir] : { x: 0, y: 0 };
    if (!dir && !touching) return;
    const type = !dir ? 'pointerup' : touching ? 'pointermove' : 'pointerdown';
    touching = !!dir;
    const e = new Event(type, { cancelable: true });
    Object.assign(e, { pointerId: 1, pointerType: 'touch', clientX: 100 + p.x * 70, clientY: 100 + p.y * 70 });
    els.padZone.dispatchEvent(e);
  }
  // Express stick input as a main component plus a component along another direction.
  function axes(dir, main = 1, other = null, cross = 0) {
    const p = V[dir], q = other ? V[other] : { x: 0, y: 0 };
    return { x: p.x * main + q.x * cross, y: p.y * main + q.y * cross };
  }
  function set(mode, dir) {
    if (mode === 'touch') { touch(dir); return; }
    if (!dir) { pad(); return; }
    if (mode === 'dpad') pad({ x: 0.1, y: -0.1, dpad: [dir] });
    else pad(axes(dir));
  }
  return { mgr, pad, set, axes };
}

function makeState(gx, gy, dir, letters = [], options = {}) {
  const st = createChallengeState({ mazeSize: 8, letters }, options);
  st.phase = 'playing';
  Object.assign(st.car, { x: R(gx), y: R(gy), prevX: R(gx), prevY: R(gy), dir });
  st.car.speed = st.cruiseSpeed;
  return st;
}

const direction = (input) => ['up', 'down', 'left', 'right'].find((d) => input[d]) || null;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Make a first turn, then queue the next turn while driving along the side of a building.
// timing.after = seconds after the first turn; timing.hold = seconds before the next corner.
function lapTrial({ mode = 'stick', travel = 'right', turn = 'up', hold = null, after = null,
  style = 'straight', seed = 1 } = {}) {
  const c = controls();
  const v = V[travel], w = V[turn];
  const letter = {
    index: 0, char: 'S',
    col: Math.floor(4 - v.x * 0.5 + w.x * 0.5),
    row: Math.floor(4 - v.y * 0.5 + w.y * 0.5),
  };
  const st = makeState(4, 4, travel, [letter]);
  // A side is crossed in about half a second at normal speed.
  // Slow the car only when the requested hold would otherwise be longer than one side.
  if (hold !== null) st.cruiseSpeed = Math.min(st.cruiseSpeed, 24 / (hold / 0.85));
  const car = st.car;
  car.x -= v.x * 0.2; car.y -= v.y * 0.2;
  car.prevX = car.x; car.prevY = car.y;
  const rand = seeded(seed);
  let reversed = false;
  const tick = () => {
    c.mgr.sample();
    stepChallenge(st, c.mgr.poll(), FIXED_DT);
    if (st.events.some((e) => e.type === 'reverse')) reversed = true;
  };
  c.set(mode, turn);
  tick();
  const done = (r) => { c.mgr.destroy(); return r; };
  if (car.dir !== turn) return done({ ok: false, reason: 'initial turn', dir: car.dir });

  const next = OPP[travel], n = V[next];
  const start = { x: R(4), y: R(4) };
  const along = () => (car.x - start.x) * w.x + (car.y - start.y) * w.y;
  const across = () => (car.x - start.x) * n.x + (car.y - start.y) * n.y;
  const arrival = (24 - along()) / st.cruiseSpeed;
  const pressTime = after !== null ? after : Math.max(0, arrival - hold);
  let elapsed = 0, pressedTicks = 0;
  let lastAlong = along();

  for (let i = 0; i < Math.ceil((arrival + 0.5) / FIXED_DT); i++) {
    if (elapsed + 1e-9 >= pressTime) {
      const k = pressedTicks++;
      if (style === 'tap') {
        c.set(mode, k === 0 ? next : null);
        if (k > 0 && mode !== 'touch') c.pad({ x: 0.12, y: -0.14 });
      } else if (style === 'diagonal') {
        const a = c.axes(next, 0.85, turn, 0.30);
        c.pad({ x: a.x + (rand() - 0.5) * 0.10, y: a.y + (rand() - 0.5) * 0.10 });
      } else if (style === 'wobble') {
        // First sample establishes the intended direction; then the stick wobbles
        // around the diagonal while still mostly pointing toward that direction.
        c.pad(c.axes(next, k === 0 ? 0.85 : 0.70, turn, k === 0 ? 0.30 : (k % 2 ? 0.79 : 0.61)));
      } else if (style === 'combined') {
        if (seed % 2) {
          // D-pad neutral, stick active.
          c.pad(c.axes(next, 0.85, turn, 0.3));
        } else {
          // D-pad active while the stick still points along the current road.
          c.pad({ ...c.axes(turn, 0.9), dpad: [next] });
        }
      } else {
        c.set(mode, next);
      }
    } else {
      c.set(mode, turn);
    }
    const before = car.dir;
    tick();
    elapsed += FIXED_DT;
    if (reversed) return done({ ok: false, reason: 'reversed', dir: car.dir });
    if (car.dir !== before) {
      const ok = car.dir === next && Math.abs(along() - 24) < 0.01 && across() >= -0.01
        && !!st.activeLap && st.brokenLaps === 0;
      return done({
        ok, reason: ok ? '' : 'wrong turn', dir: car.dir,
        along: +along().toFixed(2), across: +across().toFixed(2), broken: st.brokenLaps,
      });
    }
    if (along() < lastAlong - 0.001 || Math.abs(across()) > 0.01 || car.speed < st.cruiseSpeed - 0.001) {
      return done({ ok: false, reason: 'stalled or jittered', dir: car.dir });
    }
    lastAlong = along();
    if (along() > 25) return done({ ok: false, reason: 'missed turn', dir: car.dir });
  }
  return done({ ok: false, reason: 'no turn', dir: car.dir });
}

// Hold a direction for 0.3 to 2 seconds, starting well past the previous intersection.
// This isolates analog noise and persistence from the behavior right after a turn.
function middleTrial({ mode, style, travel, turn, hold, seed }) {
  const c = controls();
  const v = V[travel], w = V[turn];
  const st = makeState(4, 4, travel);
  const car = st.car;
  const distance = 14;
  car.x -= v.x * distance; car.y -= v.y * distance;
  car.prevX = car.x; car.prevY = car.y;
  st.cruiseSpeed = Math.min(st.cruiseSpeed, distance / (hold + 0.03));
  car.speed = st.cruiseSpeed;
  const rand = seeded(seed);
  const arrival = distance / st.cruiseSpeed;
  let elapsed = 0, k = 0;
  let last = -distance;
  const done = (r) => { c.mgr.destroy(); return r; };
  for (let i = 0; i < Math.ceil((arrival + 0.3) / FIXED_DT); i++) {
    if (elapsed + 1e-9 >= arrival - hold) {
      if (style === 'diagonal') {
        const a = c.axes(turn, 0.85, travel, 0.30);
        c.pad({ x: a.x + (rand() - 0.5) * 0.10, y: a.y + (rand() - 0.5) * 0.10 });
      } else if (style === 'wobble') {
        c.pad(c.axes(turn, k === 0 ? 0.85 : 0.70, travel, k === 0 ? 0.30 : (k % 2 ? 0.79 : 0.61)));
      } else if (style === 'combined') {
        if (seed % 2) c.pad(c.axes(turn, 0.85, travel, 0.3));
        else c.pad({ ...c.axes(travel, 0.9), dpad: [turn] });
      } else c.set(mode, turn);
      k++;
    } else c.set(mode, travel);
    c.mgr.sample();
    stepChallenge(st, c.mgr.poll(), FIXED_DT);
    elapsed += FIXED_DT;
    const along = (car.x - R(4)) * v.x + (car.y - R(4)) * v.y;
    const across = (car.x - R(4)) * w.x + (car.y - R(4)) * w.y;
    if (st.events.some(e => e.type === 'reverse')) return done({ ok:false, reason:'reversed' });
    if (car.dir !== travel) {
      const ok = car.dir === turn && Math.abs(along) < 0.01 && across >= -0.01;
      return done({ ok, dir:car.dir, along, across });
    }
    if (Math.abs(across) > 0.01 || along < last - 0.01 || car.speed < st.cruiseSpeed - 0.001)
      return done({ ok:false, reason:'stalled or jittered' });
    last = along;
  }
  return done({ ok:false, reason:'missed turn', dir:car.dir });
}

const groups = [
  ['Stick, straight hold', 'stick', 'straight'],
  ['Stick, noisy slight diagonal', 'stick', 'diagonal'],
  ['Stick, wobbling near 45 degrees', 'stick', 'wobble'],
  ['D-pad hold', 'dpad', 'straight'],
  ['D-pad and stick together', 'dpad', 'combined'],
  ['Touch hold', 'touch', 'straight'],
];
const report = [];
let seed = 1;
function add(name, cases) {
  let ok = 0;
  const fails = [];
  for (const cs of cases) {
    const r = lapTrial({ ...cs, seed: seed++ });
    if (r.ok) ok++; else fails.push({ ...cs, result: r });
  }
  report.push({ name, ok, total: cases.length, fails });
}
const expand = (base, variants) => PAIRS.flatMap((p) => variants.map((v) => ({ ...base, ...p, ...v })));
const holds = [0.3, 0.6, 1, 2].map((hold) => ({ hold }));

for (const [name, mode, style] of groups) {
  let ok = 0;
  const cases = expand({ mode, style }, holds);
  const fails = [];
  for (const cs of cases) {
    const r = middleTrial({ ...cs, seed: seed++ });
    if (r.ok) ok++; else fails.push({ ...cs, result: r });
  }
  report.push({ name: name + ', 0.3-2 s early', ok, total: cases.length, fails });
}
for (const mode of ['stick', 'dpad', 'touch']) {
  const style = mode === 'stick' ? 'diagonal' : 'straight';
  add(mode + ', queue immediately after turning (0-0.15 s)',
    expand({ mode, style }, [0, 0.05, 0.1, 0.15].map((after) => ({ after }))));
}
for (const mode of ['stick', 'dpad', 'touch']) {
  add(mode + ', brief tap immediately after turning', expand({ mode, style: 'tap' }, [{ after: 0 }, { after: 0.05 }]));
}

let total = 0, ok = 0;
for (const r of report) {
  console.log(r.name + ': ' + r.ok + '/' + r.total + ' (' + (100 * r.ok / r.total).toFixed(1) + '%)');
  if (r.fails.length && process.env.FAILS) console.log('  ' + JSON.stringify(r.fails.slice(0, 3)));
  total += r.total; ok += r.ok;
}
console.log('TOTAL: ' + ok + '/' + total + ' (' + (100 * ok / total).toFixed(1) + '%)');

if (!process.env.REPORT) {
  for (const r of report) assert.equal(r.ok, r.total, r.name + ': ' + JSON.stringify(r.fails.slice(0, 3)));
  // Drift inside the radial dead zone is ignored, even on both axes together.
  {
    const c = controls();
    const { GAMEPAD_STICK_DEADZONE } = await load('engine/sim/config.js');
    for (const [x, y] of [[0, 0], [0.1, 0], [0, -0.2], [0.15, 0.15], [-0.18, -0.18]]) {
      c.pad({ x, y });
      assert.equal(direction(c.mgr.poll()), null, 'ignore drift ' + x + ',' + y);
    }
    c.pad({ x: -(GAMEPAD_STICK_DEADZONE + 0.03), y: 0 });
    assert.equal(direction(c.mgr.poll()), 'left');
    c.pad({ x: GAMEPAD_STICK_DEADZONE + 0.1, y: 0 });
    assert.equal(direction(c.mgr.poll()), null, 'opposite stick direction is held back briefly');

    // D-pad wins while held; releasing it returns to the stick, and releasing both is neutral.
    c.pad({ x: -0.85, y: -0.3, dpad: ['down'] });
    assert.equal(direction(c.mgr.poll()), 'down');
    c.pad({ x: -0.85, y: -0.3 });
    assert.equal(direction(c.mgr.poll()), 'left');
    c.pad();
    assert.equal(direction(c.mgr.poll()), null);

    // An earlier idle controller does not block the active one.
    c.pad({ dpad: ['up'] });
    pads = [{ connected: true, buttons: [], axes: [0, 0] }, pads[1]];
    assert.equal(direction(c.mgr.poll()), 'up');
    pads = [];
    assert.equal(direction(c.mgr.poll()), null);
    c.mgr.destroy();
  }

  // Small wobble across a diagonal must not change the queued stick direction.
  {
    const c = controls();
    for (const { travel, turn } of PAIRS) {
      c.pad(); c.mgr.poll();
      c.pad(c.axes(turn, 0.85, travel, 0.30));
      // A stick reversal is accepted only after a short deliberate hold.
      for (let k = 0; k < 8 && direction(c.mgr.poll()) !== turn; k++) await new Promise(r => setTimeout(r, 20));
      assert.equal(direction(c.mgr.poll()), turn);
      for (let i = 0; i < 20; i++) {
        c.pad(c.axes(turn, 0.60, travel, i % 2 ? 0.76 : 0.50));
        c.mgr.sample();
        assert.equal(direction(c.mgr.poll()), turn);
      }
      c.pad(c.axes(travel, 0.95, turn, 0.20));
      for (let k = 0; k < 8 && direction(c.mgr.poll()) !== travel; k++) await new Promise(r => setTimeout(r, 20));
      assert.equal(direction(c.mgr.poll()), travel, 'a deliberate axis change is accepted');
    }
    c.mgr.destroy();
  }

  // Held turns persist even with the released-turn buffer disabled.
  // Reversing remains immediate.
  for (const mode of ['stick', 'dpad', 'touch']) {
    for (const { travel, turn } of PAIRS) {
      const c = controls();
      const st = makeState(4, 4, travel, [], { turnBufferMs: 0 });
      const car = st.car, v = V[travel];
      car.x -= v.x * 12; car.y -= v.y * 12;
      st.cruiseSpeed = 6;
      c.set(mode, turn);
      for (let i = 0; i < 90; i++) {
        stepChallenge(st, c.mgr.poll(), FIXED_DT);
        assert.equal(car.dir, travel);
        assert.equal(car.speed, st.cruiseSpeed);
        assert.equal(car.wantDir, turn);
      }
      for (let i = 0; i < 40 && car.dir === travel; i++) stepChallenge(st, c.mgr.poll(), FIXED_DT);
      assert.equal(car.dir, turn);
      c.set(mode, OPP[turn]);
      stepChallenge(st, c.mgr.poll(), FIXED_DT);
      if (mode === 'stick') {
        // Stick reversals must be held briefly; D-pad and touch stay immediate.
        for (let k = 0; k < 12 && car.dir !== OPP[turn]; k++) {
          await new Promise(r => setTimeout(r, 20));
          stepChallenge(st, c.mgr.poll(), FIXED_DT);
        }
      }
      assert.equal(car.dir, OPP[turn]);
      assert.ok(st.events.some(e => e.type === 'reverse'));
      c.mgr.destroy();
    }
  }

  // Outer-edge behavior for every mode: continue past blocked turns,
  // automatically follow the only path at an outer corner, or stop at an outer T.
  for (const mode of ['stick', 'dpad', 'touch']) {
    {
      const c = controls();
      const st = makeState(6, 0, 'right');
      c.set(mode, 'up');
      for (let i = 0; i < 100 && st.car.dir === 'right'; i++) {
        stepChallenge(st, c.mgr.poll(), FIXED_DT);
        if (st.car.dir === 'right') {
          assert.equal(st.car.y, R(0));
          assert.equal(st.car.speed, st.cruiseSpeed);
        }
      }
      assert.equal(st.car.x, R(8));
      assert.equal(st.car.dir, 'down', 'outer corner automatically turns along the only path');
      c.mgr.destroy();
    }
    {
      const c = controls();
      const st = makeState(4, 1, 'up');
      c.set(mode, 'up');
      for (let i = 0; i < 60; i++) stepChallenge(st, c.mgr.poll(), FIXED_DT);
      assert.equal(st.car.y, R(0));
      assert.equal(st.car.dir, 'up');
      assert.equal(st.car.speed, 0, 'outer T stops when driving straight into the wall');
      c.set(mode, 'left');
      stepChallenge(st, c.mgr.poll(), FIXED_DT);
      assert.equal(st.car.dir, 'left', 'a new direction leaves the stopped outer T');
      c.mgr.destroy();
    }
    {
      const c = controls();
      const st = makeState(4, 1, 'up');
      c.set(mode, 'left');
      for (let i = 0; i < 60 && st.car.dir === 'up'; i++) stepChallenge(st, c.mgr.poll(), FIXED_DT);
      assert.equal(st.car.dir, 'left', 'preselected turn is taken at the outer T without stopping');
      c.mgr.destroy();
    }
  }

  // Crossing an intersection after turning restores late forgiveness for that later intersection.
  {
    const c = controls();
    const st = makeState(4, 4, 'right');
    const car = st.car;
    car.x -= 0.2;
    c.set('dpad', 'up');
    stepChallenge(st, c.mgr.poll(), FIXED_DT);
    assert.equal(car.dir, 'up');
    while (car.y > R(3) - 1) stepChallenge(st, c.mgr.poll(), FIXED_DT);
    assert.equal(car.dir, 'up');
    c.set('dpad', 'left');
    stepChallenge(st, c.mgr.poll(), FIXED_DT);
    assert.equal(car.dir, 'left');
    assert.equal(car.y, R(3));
    c.mgr.destroy();
  }

  // The active wrong-answer sound is included in the offline cache.
  {
    const fs = await import('node:fs');
    const synth = fs.readFileSync(new URL('engine/audio/synth.js', root), 'utf8');
    const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');
    assert.ok(synth.includes('./sounds/wrong_gentler.mp3'));
    assert.ok(!synth.includes('./sounds/wrong.mp3'));
    assert.ok(sw.includes('./sounds/wrong_gentler.mp3'));
    assert.ok(fs.existsSync(new URL('sounds/wrong_gentler.mp3', root)));
    assert.ok(fs.existsSync(new URL('sounds/wrong.mp3', root)));
  }
  console.log('ALL PRE-TURN TESTS PASSED');
}
