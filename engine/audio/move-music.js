// Original movement music for StarBuggy Challenge Screens: D major, 8 bars of 4/4.
// Each note is [sixteenth-step within the bar, note name, length in sixteenth-steps].
// Bars 1-4 state the tune; bars 5-8 answer with a higher variation.

const LEAD = [
  [[0,'A4',2],[3,'D5',2],[5,'E5',2],[8,'F#5',2],[10,'E5',1],[12,'D5',3]],
  [[0,'B4',2],[3,'D5',2],[5,'G5',2],[8,'F#5',2],[10,'D5',1],[12,'B4',3]],
  [[0,'F#5',2],[3,'F#5',1],[4,'E5',2],[6,'D5',2],[8,'B4',2],[11,'D5',2],[13,'E5',2]],
  [[0,'C#5',3],[3,'E5',2],[6,'A5',2],[9,'G5',2],[11,'E5',2],[14,'C#5',1]],

  [[0,'D5',2],[2,'F#5',1],[3,'A5',3],[7,'F#5',2],[10,'E5',2],[12,'F#5',3]],
  [[0,'G5',2],[2,'F#5',1],[3,'E5',3],[7,'B4',2],[10,'D5',2],[12,'E5',3]],
  [[0,'B4',1],[2,'D5',2],[4,'G5',2],[7,'F#5',2],[9,'E5',2],[12,'D5',2],[14,'B4',2]],
  [[0,'E5',2],[3,'C#5',2],[6,'A4',2],[8,'C#5',2],[10,'E5',3],[14,'A4',1]],
];

// D, G, Bm, A | D, Em, G, A
const CHORDS = [
  { bass: ['D2','A2','D3'], arp: ['D4','F#4','A4'] },
  { bass: ['G2','D3','G3'], arp: ['D4','G4','B4'] },
  { bass: ['B2','F#2','B2'], arp: ['D4','F#4','B4'] },
  { bass: ['A2','E2','A2'], arp: ['C#4','E4','A4'] },
  { bass: ['D2','A2','D3'], arp: ['D4','F#4','A4'] },
  { bass: ['E2','B2','E3'], arp: ['E4','G4','B4'] },
  { bass: ['G2','D3','G3'], arp: ['D4','G4','B4'] },
  { bass: ['A2','E2','A2'], arp: ['C#4','E4','A4'] },
];

const BASS = CHORDS.map(({ bass: b }, i) => i < 4
  ? [[0,b[0],2],[3,b[0],1],[6,b[1],2],[8,b[2],2],[11,b[1],2],[14,b[0],1]]
  : [[0,b[0],2],[4,b[1],2],[6,b[0],1],[8,b[2],2],[10,b[1],2],[12,b[0],2],[15,b[1],1]]);

const ARPEGGIO = CHORDS.map(({ arp: a }, i) => i < 4
  ? [[2,a[0],1],[6,a[1],1],[10,a[2],1],[14,a[1],1]]
  : [[1,a[0],1],[5,a[1],1],[6,a[2],1],[9,a[0],1],[13,a[1],1],[14,a[2],1]]);

export const MOVE_TUNE = {
  key: 'D major',
  stepsPerBar: 16,
  bars: 8,
  voices: [
    { name: 'lead', wave: 'pulse', duty: 0.25, gain: 0.115, bars: LEAD },
    { name: 'bass', wave: 'triangle', duty: 0.5, gain: 0.19, bars: BASS },
    { name: 'arpeggio', wave: 'pulse', duty: 0.125, gain: 0.045, bars: ARPEGGIO },
  ],
};

export const MOVE_TUNE_STEPS = MOVE_TUNE.stepsPerBar * MOVE_TUNE.bars;
const LOOKAHEAD_S = 0.12;
const GATE_ATTACK_S = 0.008;
const GATE_RELEASE_S = 0.015;

export function noteFrequency(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error('Invalid note: ' + name);
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]
    + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semis;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const MOVE_TUNE_SEQUENCE = Array.from({ length: MOVE_TUNE_STEPS }, () => []);
for (const voice of MOVE_TUNE.voices) {
  voice.bars.forEach((bar, b) => {
    for (const [step, note, length] of bar) {
      MOVE_TUNE_SEQUENCE[b * MOVE_TUNE.stepsPerBar + step].push({
        voice: voice.name, wave: voice.wave, duty: voice.duty,
        gain: voice.gain, note, frequency: noteFrequency(note),
        length: length * 0.68, // Bouncy staccato with space between notes
      });
    }
  });
}

export function pulseHarmonics(duty, count = 32) {
  const real = new Float32Array(count);
  const imag = new Float32Array(count);
  for (let k = 1; k < count; k++) {
    real[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k);
    imag[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (Math.PI * k);
  }
  return { real, imag };
}

/**
 * Lookahead sequencer. Timers only refill the queue; every note is timed by Web Audio.
 * Each start/stop segment has its own gate so a fading segment cannot affect the next one.
 */
export function createMoveMusic(ctx, {
  volume = 0.45, tempo = 144, enabled = true, destination = ctx.destination,
  useTimer = true,
} = {}) {
  const output = ctx.createGain();
  output.gain.value = Math.max(0, Math.min(1, volume));
  const duckGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 3000;
  filter.Q.value = 0.5;
  filter.connect(duckGain);
  duckGain.connect(output);
  output.connect(destination);

  const waves = new Map();
  for (const v of MOVE_TUNE.voices) {
    if (v.wave === 'pulse' && !waves.has(v.duty)) {
      const h = pulseHarmonics(v.duty);
      waves.set(v.duty, ctx.createPeriodicWave(h.real, h.imag));
    }
  }

  let stepSeconds = 60 / tempo / 4;
  let savedPosition = 0;
  let segment = null;
  let timer = null;
  let duckState = { start: 0, from: 1, level: 1, until: 0 };

  const mod = (n) => ((n % MOVE_TUNE_STEPS) + MOVE_TUNE_STEPS) % MOVE_TUNE_STEPS;

  function position() {
    if (!segment) return savedPosition;
    return segment.position + Math.max(0, ctx.currentTime - segment.start) / stepSeconds;
  }

  function playNote(seg, event, time, offsetSteps = 0) {
    const duration = (event.length - offsetSteps) * stepSeconds;
    if (duration <= 0.004) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    if (event.wave === 'pulse') osc.setPeriodicWave(waves.get(event.duty));
    else osc.type = event.wave;
    osc.frequency.setValueAtTime(event.frequency, time);

    const attack = Math.min(0.005, duration / 4);
    const release = Math.min(0.012, duration / 3);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(event.gain, time + attack);
    env.gain.linearRampToValueAtTime(event.gain * 0.55, time + duration - release);
    env.gain.linearRampToValueAtTime(0, time + duration);
    osc.connect(env);
    env.connect(seg.gate);
    const voice = { osc, env, end: time + duration + 0.01 };
    seg.voices.add(voice);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      seg.voices.delete(voice);
      if (seg.closed && seg.voices.size === 0) seg.gate.disconnect();
    };
    osc.start(time);
    osc.stop(voice.end);
  }

  function pump() {
    if (!segment) return;
    const seg = segment;
    const now = ctx.currentTime;
    const timeOf = (step) => seg.start + (step - seg.position) * stepSeconds;
    let guard = 0;
    while (timeOf(seg.next) < now + LOOKAHEAD_S && guard++ < 512) {
      const step = seg.next++;
      if (timeOf(step) < now - 0.1) continue; // Skip stale notes after a stalled tab
      for (const event of MOVE_TUNE_SEQUENCE[mod(step)]) {
        const t = timeOf(step);
        if (t >= now) playNote(seg, event, t);
        else playNote(seg, event, now, (now - t) / stepSeconds);
      }
    }
  }

  function start() {
    if (!enabled || segment) return;
    const now = ctx.currentTime;
    const gate = ctx.createGain();
    gate.gain.setValueAtTime(0, now);
    gate.gain.linearRampToValueAtTime(1, now + GATE_ATTACK_S);
    gate.connect(filter);
    const p = savedPosition;
    const whole = Math.floor(p + 1e-7);
    const fractional = p - whole > 1e-7;
    segment = { gate, start: now, position: p, next: fractional ? whole + 1 : whole, voices: new Set(), closed: false };

    // Resume any notes that were sounding when the car stopped.
    if (fractional) {
      for (let s = whole - MOVE_TUNE.stepsPerBar; s <= whole; s++) {
        for (const event of MOVE_TUNE_SEQUENCE[mod(s)]) {
          const elapsed = p - s;
          if (elapsed >= 0 && elapsed < event.length) playNote(segment, event, now, elapsed);
        }
      }
    }
    pump();
    if (useTimer) timer = setInterval(pump, 25);
  }

  function stop({ reset = false } = {}) {
    if (segment) {
      const seg = segment;
      const now = ctx.currentTime;
      savedPosition = mod(position());
      segment = null;
      seg.closed = true;
      if (timer !== null) clearInterval(timer);
      timer = null;
      const current = Math.max(0, Math.min(1, (now - seg.start) / GATE_ATTACK_S));
      seg.gate.gain.cancelScheduledValues(now);
      seg.gate.gain.setValueAtTime(current, now);
      seg.gate.gain.linearRampToValueAtTime(0, now + GATE_RELEASE_S);
      for (const voice of seg.voices) {
        try { voice.osc.stop(now + GATE_RELEASE_S + 0.005); } catch (_) { /* Already stopped */ }
      }
      if (seg.voices.size === 0) seg.gate.disconnect();
    }
    if (reset) savedPosition = 0;
  }

  // Lower the music beneath important sound effects, then bring it back smoothly.
  function duckValue(now) {
    const d = duckState;
    if (now <= d.until) {
      const f = Math.max(0, Math.min(1, (now - d.start) / 0.015));
      return d.from + (d.level - d.from) * f;
    }
    const f = Math.max(0, Math.min(1, (now - d.until) / 0.18));
    return d.level + (1 - d.level) * f;
  }

  function duck(duration = 0.3, level = 0.3) {
    const now = ctx.currentTime;
    const current = duckValue(now);
    if (now < duckState.until) {
      level = Math.min(level, duckState.level);
      duration = Math.max(duration, duckState.until - now);
    }
    duckState = { start: now, from: current, level, until: now + duration };
    const g = duckGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(current, now);
    g.linearRampToValueAtTime(level, now + 0.015);
    g.setValueAtTime(level, now + Math.max(0.015, duration));
    g.linearRampToValueAtTime(1, now + Math.max(0.015, duration) + 0.18);
  }

  function setTempo(bpm) {
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    const next = 60 / bpm / 4;
    if (next === stepSeconds) return;
    const playing = !!segment;
    stop();
    stepSeconds = next;
    if (playing) start();
  }

  function getState() {
    const pos = mod(position());
    return {
      playing: !!segment,
      step: pos,
      bar: Math.floor(pos / MOVE_TUNE.stepsPerBar) + 1,
      tempo: 60 / stepSeconds / 4,
      voices: segment ? segment.voices.size : 0,
    };
  }

  return { start, stop, pump, duck, setTempo, getState };
}
