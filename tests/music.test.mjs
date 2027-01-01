// Movement-music data and sequencer tests. Run with: node tests/music.test.mjs
import assert from 'node:assert/strict';
import {
  MOVE_TUNES, createMoveMusic, noteFrequency, resolveTuneId, buildSequence,
} from '../engine/audio/move-music.js';
import {
  MOVE_MUSIC_ON, MOVE_MUSIC_VOLUME, MOVE_MUSIC_FAST_ON, MOVE_MUSIC_TUNE, MOVE_MUSIC_STOP_HOLD_MS, MOVE_MUSIC_TUBA_FROM_START,
} from '../engine/sim/config.js';
import fs from 'node:fs';

assert.equal(MOVE_MUSIC_ON, true);
assert.ok(MOVE_MUSIC_VOLUME > 0 && MOVE_MUSIC_VOLUME <= 1);
assert.equal(MOVE_MUSIC_FAST_ON, false);
assert.equal(MOVE_MUSIC_TUNE, 'A');
assert.ok(MOVE_MUSIC_STOP_HOLD_MS >= 250 && MOVE_MUSIC_STOP_HOLD_MS <= 400);
assert.equal(resolveTuneId('b'), 'B');
assert.equal(resolveTuneId('nope'), 'A');
assert.equal(resolveTuneId('a1'), 'A1');
assert.equal(resolveTuneId('a2'), 'A3');
assert.equal(MOVE_TUNES.A1.bars, 8);

for (const id of ['A', 'B', 'C']) {
  const tune = MOVE_TUNES[id];
  assert.equal(tune.bars, id === 'A' ? 4 : 8, id);
  assert.ok(tune.tempo >= 132 && tune.tempo <= 152, id + ' tempo');
  for (const voice of tune.voices) {
    assert.equal(voice.bars.length, tune.bars, id + ' ' + voice.name);
    for (const [b, bar] of voice.bars.entries()) {
      let end = 0;
      for (const [step, note, length] of bar) {
        assert.ok(Number.isInteger(step) && step >= end, id + ' ' + voice.name + ' bar ' + (b + 1));
        assert.ok(length > 0 && step + length <= tune.stepsPerBar);
        assert.ok(noteFrequency(note) > 0);
        end = step + length;
      }
    }
  }
  const bass = tune.voices.find(v => v.name === 'bass');
  for (const bar of bass.bars) {
    assert.deepEqual(bar.map(n => n[0]), [0, 2, 4, 6, 8, 10, 12, 14], id + ' bass eighths');
  }
  const seq = buildSequence(tune);
  assert.equal(seq.length, tune.bars * 16);
}
assert.equal(noteFrequency('A4'), 440);
assert.notDeepEqual(MOVE_TUNES.A.voices[0].bars, MOVE_TUNES.B.voices[0].bars);
assert.notDeepEqual(MOVE_TUNES.A.voices[0].bars, MOVE_TUNES.C.voices[0].bars);

class Param {
  constructor(value = 1) { this.value = value; this.events = []; }
  setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['ramp', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(['expramp', v, t]); }
  cancelScheduledValues(t) { this.events.push(['cancel', t]); }
}
class Node {
  constructor(ctx) { this.ctx = ctx; this.gain = new Param(); this.frequency = new Param(); this.detune = new Param(); this.delayTime = new Param(); this.Q = new Param(); }
  connect() {}
  disconnect() {}
  setPeriodicWave() {}
  start(t) { this.started = t; this.ctx.starts.push(this); }
  stop(t) { this.stopped = t; }
}
const context = () => ({
  currentTime: 0, starts: [], destination: {},
  createGain() { return new Node(this); },
  createBiquadFilter() { return new Node(this); },
  createOscillator() { return new Node(this); },
  createPeriodicWave() { return {}; },
  createDelay() { return new Node(this); },
});

const ctx = context();
const music = createMoveMusic(ctx, { tempo: 148, tune: 'A', useTimer: false });
const step = 60 / 148 / 4;
assert.equal(music.getState().playing, false);
music.start();
assert.ok(ctx.starts.length > 0, 'starts immediately');
assert.ok(ctx.starts.every(o => o.started < 0.12), 'only schedules a short lookahead');

const advanceTo = (t) => {
  while (ctx.currentTime + 0.025 < t) {
    ctx.currentTime += 0.025;
    music.pump();
  }
  ctx.currentTime = t;
  music.pump();
};
advanceTo(step * 3.25);
const saved = music.getState().step;
music.stop();
assert.equal(music.getState().playing, false);
assert.ok(Math.abs(music.getState().step - saved) < 1e-8);
assert.ok(ctx.starts.every(o => o.stopped <= ctx.currentTime + 0.03), 'all queued voices end within a short fade');

const count = ctx.starts.length;
ctx.currentTime += 5;
music.pump();
assert.equal(ctx.starts.length, count, 'silence while stopped');
assert.equal(music.getState().step, saved);

music.start();
assert.equal(music.getState().playing, true);
assert.ok(Math.abs(music.getState().step - saved) < 1e-6, 'resumes from the saved position');
advanceTo(ctx.currentTime + 14);
assert.ok(ctx.starts.every(o => Number.isFinite(o.started)));

music.stop({ reset: true });
assert.equal(music.getState().step, 0);
const before = ctx.starts.length;
music.start();
advanceTo(ctx.currentTime + 64 * step + 0.01);
const first = ctx.starts[before].frequency.value;
const loopStart = ctx.starts[before].started + 64 * step;
assert.ok(ctx.starts.slice(before).some(o => Math.abs(o.started - loopStart) < 1e-6 && o.frequency.value === first));
music.duck(0.6, 0.12);
music.stop();

for (const id of ['A1', 'B', 'C']) {
  const c = context();
  const m = createMoveMusic(c, { tune: id, useTimer: false });
  m.start();
  assert.equal(m.getState().tune, id);
  assert.ok(c.starts.length > 0);
  m.stop();
}

assert.equal(MOVE_MUSIC_TUBA_FROM_START, false);
{
  const tuba = MOVE_TUNES.A.voices.find(v => v.name === 'tuba');
  assert.deepEqual(tuba.bars[0], []);
  assert.equal(tuba.bars[1].length, 1, 'pickup before the lifted half');
  const collect = (sequence) => sequence.flatMap((events, i) => events.filter(e => e.voice === 'tuba').map(e => ({ ...e, i })));
  for (const fromStart of [false, true]) {
    const c = context();
    const m = createMoveMusic(c, { tempo: 148, tune: 'A', useTimer: false, tubaFromStart: fromStart });
    m.start();
    for (let t = 0; t < 64 * step - 0.13; t += 0.05) { c.currentTime = t; m.pump(); }
    const c2 = noteFrequency('C2');
    // Only the tuba uses C2 in tune A.
    const low = c.starts.filter(o => Math.abs(o.frequency.value - c2) < 1e-6);
    assert.ok(low.length > 0);
    for (const o of low) {
      assert.equal(o.frequency.events.length, 1, 'tuba has no pitch burst');
      const total = o.stopped - o.started - 0.01;
      const eighth = 60 / 148 / 2;
      assert.ok(total >= eighth * 0.999 && total <= eighth * 1.15, 'tuba lasts a full eighth: ' + total);
    }
    const firstLow = low[0].started;
    if (fromStart) assert.ok(Math.abs(firstLow) < 1e-6, 'tuba from bar 1');
    else assert.ok(Math.abs(firstLow - 32 * step) < 1e-6, 'first low tuba at bar 3');
    m.stop();
  }
  const defaultEvents = collect(buildSequence(MOVE_TUNES.A));
  assert.deepEqual(defaultEvents.map(e => e.i), [30, 32, 36, 40, 44, 48, 52, 56, 60]);
  assert.deepEqual(defaultEvents.map(e => e.note), ['G2','C2','G2','C2','G2','C2','G2','C2','G2']);
  for (const e of defaultEvents) assert.ok(Math.abs(e.length - 2.2) < 1e-9);
}

const disabledCtx = context();
const disabled = createMoveMusic(disabledCtx, { enabled: false, useTimer: false });
disabled.start();
disabled.pump();
assert.equal(disabledCtx.starts.length, 0);

const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
assert.ok(sw.includes("'./engine/audio/move-music.js'"));
assert.ok(sw.includes('sb-challenge-v10'));
const main = fs.readFileSync(new URL('../engine/main.js', import.meta.url), 'utf8');
assert.ok(main.includes("sp.get('tune')"));
assert.ok(main.includes("sp.get('tuba')"));
console.log('ALL MUSIC TESTS PASSED');
