
// Recorded-style Xbox stick traces: spring-back overshoot, up-left diagonals, jitter.
// Run: node realistic.test.mjs   (CHALLENGE_ROOT selects the checkout)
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

let clock = 0;
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
let pads = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads.map(p => p && ({ ...p, axes: [...p.axes], buttons: p.buttons.map(b => ({ ...b })) })) }, configurable: true });

function manager() {
  const el = () => Object.assign(new EventTarget(), { classList: { toggle() {} }, style: {}, contains() { return true }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }), setPointerCapture() {}, releasePointerCapture() {} });
  const els = {};
  for (const id of ['padZone', 'stick', 'knob', 'dup', 'ddown', 'dleft', 'dright']) els[id] = el();
  const zone = el();
  zone.querySelector = (s) => els[s.slice(1)];
  return createInputManager({ swipeElement: null, dpadElement: zone });
}
function setPad({ x = 0, y = 0, rx = 0, ry = 0, dpad = [], index = 0, mapping = 'standard', timestamp = clock } = {}) {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const B = { up: 12, down: 13, left: 14, right: 15 };
  for (const d of dpad) buttons[B[d]] = { pressed: true, value: 1 };
  const gp = { connected: true, id: 'Xbox Wireless Controller', index, mapping, axes: [x, y, rx, ry], buttons, timestamp };
  pads = [];
  pads[index] = gp;
}
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

// Drive a trace. trace(t) returns pad state. Returns events and reversals.
function run(trace, { seconds = 3, startDir = 'right', travel } = {}) {
  clock = 0;
  const mgr = manager();
  const st = createChallengeState(0);
  st.phase = 'playing';
  // Place car on a road heading startDir, away from edges.
  const car = st.car;
  car.dir = startDir;
  const events = [];
  let reversals = 0, turns = 0;
  const dirs = [];
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    clock = i * FIXED_DT * 1000;
    setPad(trace(clock / 1000));
    mgr.sample(car.dir);
    const inp = mgr.poll(car.dir);
    const before = car.dir;
    stepChallenge(st, inp, FIXED_DT);
    for (const e of st.events) {
      if (e.type === 'reverse') reversals++;
      if (e.type === 'turnSnap') turns++;
    }
    dirs.push(car.dir);
  }
  return { reversals, turns, dirs, st, mgr };
}

const results = {};

// 1. Spring-back: hold left 400 ms, release, stick overshoots to the right for 25 ms at 0.7, then settles.
// Car is driving left, so the overshoot is "forward" not reverse... Use car driving right? 
// Rebound opposite of the held direction. If player held left and car is driving left, opposite is right = reverse.
{
  const trace = (t) => {
    if (t < 0.4) return { x: -1, y: 0.05 };
    if (t < 0.42) return { x: -0.4, y: 0 };
    if (t < 0.445) return { x: 0.72, y: 0.02 }; // 25 ms overshoot
    if (t < 0.47) return { x: 0.25, y: 0 };
    return { x: 0.02, y: -0.01 };
  };
  results.springBack = run(trace, { seconds: 1.2, startDir: 'left' });
}

// 2. Repeated releases with overshoot while driving the held direction.
{
  const trace = (t) => {
    const cycle = t % 0.7;
    if (cycle < 0.35) return { x: -0.95, y: 0.08 };
    if (cycle < 0.37) return { x: -0.3, y: 0 };
    if (cycle < 0.40) return { x: 0.68, y: 0 }; // 30 ms rebound
    return { x: 0, y: 0 };
  };
  results.repeatedRebound = run(trace, { seconds: 4.2, startDir: 'left' });
}

// 3. Up-left diagonal while travelling up, intending left. Previously held up.
{
  const trace = (t) => {
    if (t < 0.3) return { x: 0.05, y: -0.95 }; // holding up
    return { x: -0.62, y: -0.78 }; // up-left, vertical a bit stronger
  };
  const r = run(trace, { seconds: 2.5, startDir: 'up' });
  results.upLeft = r;
}

// 4. Diagonal that includes the opposite direction plus a turn: down-left while travelling up.
{
  const trace = (t) => {
    if (t < 0.3) return { x: 0, y: -0.9 };
    return { x: -0.55, y: 0.7 };
  };
  results.downLeft = run(trace, { seconds: 1.5, startDir: 'up' });
}

// 5. Deliberate reverse: push opposite firmly for 250 ms.
{
  const trace = (t) => {
    if (t < 0.4) return { x: -0.95, y: 0 };
    if (t < 0.5) return { x: 0, y: 0 };
    return { x: 0.95, y: 0 };
  };
  results.deliberateReverse = run(trace, { seconds: 1.2, startDir: 'left' });
}

// 6. Jitter around center after release should not steer.
{
  const trace = (t) => {
    if (t < 0.3) return { x: 0.9, y: 0 };
    return { x: 0.12 * Math.sin(t * 80), y: 0.1 * Math.cos(t * 60) };
  };
  results.jitter = run(trace, { seconds: 1.5, startDir: 'right' });
}

// 7. Right stick pushed left must be ignored.
{
  const trace = () => ({ x: 0, y: 0, rx: -1, ry: 0 });
  results.rightStick = run(trace, { seconds: 0.6, startDir: 'right' });
}

for (const [k, v] of Object.entries(results)) {
  const unique = [...new Set(v.dirs)];
  console.log(k, 'reversals', v.reversals, 'turns', v.turns, 'dirs', unique.join(','), 'end', v.dirs[v.dirs.length - 1], 'want', v.st.car.wantDir);
}
