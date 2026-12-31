// Movement-music data and sequencer tests. Run with: node tests/music.test.mjs
import assert from 'node:assert/strict';
import {
  MOVE_TUNE, MOVE_TUNE_SEQUENCE, MOVE_TUNE_STEPS, createMoveMusic, noteFrequency,
} from '../engine/audio/move-music.js';
import { MOVE_MUSIC_ON, MOVE_MUSIC_VOLUME, MOVE_MUSIC_TEMPO_BPM, MOVE_MUSIC_FAST_ON } from '../engine/sim/config.js';
import fs from 'node:fs';

assert.equal(MOVE_MUSIC_ON, true);
assert.ok(MOVE_MUSIC_VOLUME > 0 && MOVE_MUSIC_VOLUME <= 1);
assert.equal(MOVE_MUSIC_FAST_ON, false);
assert.ok(MOVE_TUNE.bars >= 4 && MOVE_TUNE.bars <= 8);
for (const voice of MOVE_TUNE.voices) {
  assert.equal(voice.bars.length, MOVE_TUNE.bars, voice.name);
  for (const [b, bar] of voice.bars.entries()) {
    let end = 0;
    for (const [step, note, length] of bar) {
      assert.ok(Number.isInteger(step) && step >= end, voice.name + ' bar ' + (b + 1));
      assert.ok(length > 0 && step + length <= MOVE_TUNE.stepsPerBar);
      assert.ok(noteFrequency(note) > 0);
      end = step + length;
    }
  }
}
assert.equal(noteFrequency('A4'), 440);
assert.notDeepEqual(MOVE_TUNE.voices[0].bars.slice(0, 4), MOVE_TUNE.voices[0].bars.slice(4));

class Param {
  constructor(value = 1) { this.value = value; this.events = []; }
  setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['ramp', v, t]); }
  cancelScheduledValues(t) { this.events.push(['cancel', t]); }
}
class Node {
  constructor(ctx) { this.ctx = ctx; this.gain = new Param(); this.frequency = new Param(); this.Q = new Param(); }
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
});

const ctx = context();
const music = createMoveMusic(ctx, { tempo: 144, useTimer: false });
const step = 60 / 144 / 4;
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
assert.ok(ctx.starts.every(o => o.stopped <= ctx.currentTime + 0.021), 'all queued voices end within a short fade');

const count = ctx.starts.length;
ctx.currentTime += 5;
music.pump();
assert.equal(ctx.starts.length, count, 'silence while stopped');
assert.equal(music.getState().step, saved);

music.start();
const resumed = ctx.starts.slice(count).filter(o => Math.abs(o.started - ctx.currentTime) < 1e-8);
assert.ok(resumed.some(o => Math.abs(o.frequency.value - noteFrequency('D5')) < 1e-8), 'resumes the interrupted note');
advanceTo(ctx.currentTime + 14);
assert.ok(ctx.starts.every(o => Number.isFinite(o.started)));
assert.equal(MOVE_TUNE_SEQUENCE.length, 128);

// The complete loop repeats with the same first note.
music.stop({ reset: true });
assert.equal(music.getState().step, 0);
const before = ctx.starts.length;
music.start();
advanceTo(ctx.currentTime + 128 * step + 0.01);
const firstLead = ctx.starts[before].frequency.value;
const loopStart = ctx.starts[before].started + 128 * step;
assert.ok(ctx.starts.slice(before).some(o => Math.abs(o.started - loopStart) < 1e-7 && o.frequency.value === firstLead));

music.duck(0.6, 0.12);
music.setTempo(216);
assert.ok(Math.abs(music.getState().tempo - 216) < 1e-8);
music.stop();

const disabledCtx = context();
const disabled = createMoveMusic(disabledCtx, { enabled: false, useTimer: false });
disabled.start();
disabled.pump();
assert.equal(disabledCtx.starts.length, 0);

const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
assert.ok(sw.includes("'./engine/audio/move-music.js'"));
console.log('ALL MUSIC TESTS PASSED');
