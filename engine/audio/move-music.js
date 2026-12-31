// Original movement music for StarBuggy Challenge Screens.
// Three candidate tunes, selected by MOVE_MUSIC_TUNE in engine/sim/config.js or ?tune=A|B|C.
// Each note is [sixteenth-step within the bar, note name, length in sixteenth-steps].
// Accompaniment is continuous eighth notes. Lead notes are nearly legato.

import {
  MOVE_MUSIC_FAST_MULTIPLIER,
  MOVE_MUSIC_FAST_ON,
  MOVE_MUSIC_TEMPO_BPM,
  MOVE_MUSIC_TUNE,
} from '../sim/config.js';

const eighths = (notes) => notes.map((note, i) => [i * 2, note, 2]);

// ---------------------------------------------------------------------------
// Tune A — bright and bouncy. C major, 148 BPM. I–V–vi–IV, AABA, 8 bars.
// Hook: rising C–E–G, then a stepwise answer. Question ends on G; answer ends on C.
// ---------------------------------------------------------------------------
const A_LEAD = [
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'A4',2],[2,'C5',2],[4,'E5',2],[6,'C5',2],[8,'E5',2],[10,'G5',2],[12,'A5',4]],
  [[0,'F5',2],[2,'E5',2],[4,'D5',2],[6,'C5',2],[8,'A4',2],[10,'C5',2],[12,'D5',2],[14,'E5',2]],
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'A4',2],[2,'C5',2],[4,'D5',2],[6,'C5',2],[8,'C5',2],[10,'B4',2],[12,'C5',4]],
];
const A_CHORDS = [
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['G2','D3'], arp: ['D4','G4'] },
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['G2','D3'], arp: ['D4','G4'] },
  { bass: ['A2','E3'], arp: ['E4','A4'] },
  { bass: ['F2','C3'], arp: ['F4','A4'] },
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['F2','C3'], arp: ['F4','A4'] },
];

// ---------------------------------------------------------------------------
// Tune B — sweet and lyrical. F major, 136 BPM. I–vi–IV–V, ABAC, 8 bars.
// Longer notes, a gentle arch, question ends on G, answer resolves to F.
// ---------------------------------------------------------------------------
const B_LEAD = [
  [[0,'F4',4],[4,'A4',4],[8,'C5',4],[12,'A4',4]],
  [[0,'A4',4],[4,'G4',4],[8,'F4',2],[10,'G4',2],[12,'G4',4]],
  [[0,'Bb4',4],[4,'D5',4],[8,'F5',4],[12,'D5',4]],
  [[0,'C5',4],[4,'Bb4',4],[8,'G4',4],[12,'E4',4]],
  [[0,'F4',4],[4,'A4',4],[8,'C5',4],[12,'A4',4]],
  [[0,'A4',4],[4,'G4',4],[8,'F4',2],[10,'G4',2],[12,'G4',4]],
  [[0,'Bb4',4],[4,'D5',4],[8,'D5',4],[12,'C5',4]],
  [[0,'G4',4],[4,'A4',4],[8,'G4',2],[10,'E4',2],[12,'F4',4]],
];
const B_CHORDS = [
  { bass: ['F2','C3'], arp: ['A4','C5'] },
  { bass: ['D3','A2'], arp: ['F4','A4'] },
  { bass: ['Bb2','F3'], arp: ['D4','F4'] },
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['F2','C3'], arp: ['A4','C5'] },
  { bass: ['D3','A2'], arp: ['F4','A4'] },
  { bass: ['Bb2','F3'], arp: ['D4','F4'] },
  { bass: ['C3','G2'], arp: ['E4','G4'] },
];

// ---------------------------------------------------------------------------
// Tune C — jaunty. G major, 140 BPM. I–IV–I–V, AABA, 8 bars.
// Consistent light swing on the offbeat eighths; bass stays on straight eighths.
// Hook repeats, question ends on D, answer resolves to G.
// ---------------------------------------------------------------------------
const C_LEAD = [
  [[0,'G4',2],[2,'B4',2],[4,'D5',2],[6,'B4',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'E5',2],[2,'C5',2],[4,'E5',2],[6,'C5',2],[8,'G4',2],[10,'A4',2],[12,'B4',2],[14,'D5',2]],
  [[0,'G4',2],[2,'B4',2],[4,'D5',2],[6,'B4',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'E5',2],[2,'C5',2],[4,'E5',2],[6,'C5',2],[8,'G4',2],[10,'A4',2],[12,'B4',2],[14,'D5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'E5',2],[10,'D5',2],[12,'B4',2],[14,'G4',2]],
  [[0,'C5',2],[2,'B4',2],[4,'A4',2],[6,'G4',2],[8,'G4',2],[10,'B4',2],[12,'C5',2],[14,'D5',2]],
  [[0,'G4',2],[2,'B4',2],[4,'D5',2],[6,'B4',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'D5',2],[2,'B4',2],[4,'A4',2],[6,'F#4',2],[8,'A4',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
];
const C_CHORDS = [
  { bass: ['G2','D3'], arp: ['B3','D4'] },
  { bass: ['C3','G2'], arp: ['C4','E4'] },
  { bass: ['G2','D3'], arp: ['B3','D4'] },
  { bass: ['C3','G2'], arp: ['C4','E4'] },
  { bass: ['G2','D3'], arp: ['B3','D4'] },
  { bass: ['C3','G2'], arp: ['C4','E4'] },
  { bass: ['G2','D3'], arp: ['B3','D4'] },
  { bass: ['D3','A2'], arp: ['D4','F#4'] },
];

function bassBar(pair, walk) {
  const [root, fifth] = pair;
  if (!walk) return eighths([root, fifth, root, fifth, root, fifth, root, fifth]);
  return eighths([root, fifth, root, fifth, fifth, root, fifth, root]);
}

function arpBar(pair, style) {
  const [a, b] = pair;
  if (style === 'offbeat') {
    return [[2, a, 1], [6, b, 1], [10, a, 1], [14, b, 1]];
  }
  return eighths([a, b, a, b, a, b, a, b]);
}

function makeTune({ id, title, key, tempo, form, chords, lead, swing = 0, bassWalk = false, arpStyle = 'eighths', leadDuty = 0.25 }) {
  return {
    id, title, key, tempo, form, swing,
    stepsPerBar: 16,
    bars: lead.length,
    voices: [
      { name: 'lead', wave: 'pulse', duty: leadDuty, gain: 0.16, legato: 0.96, vibrato: true, bars: lead },
      { name: 'bass', wave: 'triangle', duty: 0.5, gain: 0.20, legato: 0.92, bars: chords.map((c, i) => bassBar(c.bass, bassWalk && i % 2 === 1)) },
      { name: 'arpeggio', wave: 'pulse', duty: 0.125, gain: 0.038, legato: 0.7, bars: chords.map((c) => arpBar(c.arp, arpStyle)) },
    ],
  };
}

export const MOVE_TUNES = {
  A: makeTune({
    id: 'A', title: 'Bright and bouncy', key: 'C major', tempo: 148,
    form: 'AABA', chords: A_CHORDS, lead: A_LEAD, leadDuty: 0.25, arpStyle: 'eighths',
  }),
  B: makeTune({
    id: 'B', title: 'Sweet and lyrical', key: 'F major', tempo: 136,
    form: 'ABAC', chords: B_CHORDS, lead: B_LEAD, leadDuty: 0.5, arpStyle: 'offbeat',
  }),
  C: makeTune({
    id: 'C', title: 'Jaunty', key: 'G major', tempo: 140,
    form: 'AABA', chords: C_CHORDS, lead: C_LEAD, swing: 0.62, leadDuty: 0.25, arpStyle: 'offbeat', bassWalk: true,
  }),
};

export function resolveTuneId(requested) {
  const id = String(requested || MOVE_MUSIC_TUNE || 'A').toUpperCase();
  return MOVE_TUNES[id] ? id : 'A';
}

export function getMoveTune(requested) {
  return MOVE_TUNES[resolveTuneId(requested)];
}

export function tuneTempo(tune) {
  const base = MOVE_MUSIC_TEMPO_BPM > 0 ? MOVE_MUSIC_TEMPO_BPM : tune.tempo;
  return base * (MOVE_MUSIC_FAST_ON ? MOVE_MUSIC_FAST_MULTIPLIER : 1);
}

export function noteFrequency(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error('Invalid note: ' + name);
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]
    + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semis;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function swingOffset(step, swing) {
  if (!swing) return 0;
  // Delay only the offbeat eighth (steps 2, 6, 10, 14) by a consistent amount.
  return (step % 4 === 2) ? (swing - 0.5) * 4 : 0;
}

export function buildSequence(tune) {
  const steps = tune.stepsPerBar * tune.bars;
  const sequence = Array.from({ length: steps }, () => []);
  for (const voice of tune.voices) {
    const events = [];
    voice.bars.forEach((bar, b) => {
      for (const [step, note, length] of bar) {
        const at = b * tune.stepsPerBar + step + swingOffset(step, voice.name === 'bass' ? 0 : tune.swing);
        events.push({ at, note, length, voice });
      }
    });
    events.sort((a, b) => a.at - b.at);
    events.forEach((ev, i) => {
      const next = events[i + 1] ? events[i + 1].at : steps + (events[0] ? events[0].at : 0);
      const gap = Math.max(0.25, next - ev.at);
      const sounding = Math.min(ev.length, gap) * voice.legato;
      const slot = Math.floor(ev.at + 1e-6) % steps;
      sequence[slot].push({
        voice: voice.name,
        wave: voice.wave,
        duty: voice.duty,
        gain: voice.gain,
        note: ev.note,
        frequency: noteFrequency(ev.note),
        length: sounding,
        offset: ev.at - Math.floor(ev.at + 1e-6),
        vibrato: !!voice.vibrato && ev.length >= 4,
      });
    });
  }
  return sequence;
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

const LOOKAHEAD_S = 0.12;
const GATE_ATTACK_S = 0.008;
const GATE_RELEASE_S = 0.018;

export function createMoveMusic(ctx, {
  volume = 0.45, tempo = null, enabled = true, destination = ctx.destination,
  useTimer = true, tune = MOVE_MUSIC_TUNE,
} = {}) {
  const selected = getMoveTune(tune);
  const sequence = buildSequence(selected);
  const totalSteps = selected.stepsPerBar * selected.bars;
  const bpm = tempo || tuneTempo(selected);

  const output = ctx.createGain();
  output.gain.value = Math.max(0, Math.min(1, volume));
  const duckGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 4200;
  filter.Q.value = 0.5;
  filter.connect(duckGain);
  duckGain.connect(output);
  output.connect(destination);

  const waves = new Map();
  for (const v of selected.voices) {
    if (v.wave === 'pulse' && !waves.has(v.duty)) {
      const h = pulseHarmonics(v.duty);
      waves.set(v.duty, ctx.createPeriodicWave(h.real, h.imag));
    }
  }

  let stepSeconds = 60 / bpm / 4;
  let savedPosition = 0;
  let segment = null;
  let timer = null;
  let duckState = { start: 0, from: 1, level: 1, until: 0 };

  const mod = (n) => ((n % totalSteps) + totalSteps) % totalSteps;

  function position() {
    if (!segment) return savedPosition;
    return segment.position + Math.max(0, ctx.currentTime - segment.start) / stepSeconds;
  }

  function playNote(seg, event, time, offsetSteps = 0) {
    const duration = (event.length - offsetSteps) * stepSeconds;
    if (duration <= 0.006) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    if (event.wave === 'pulse') osc.setPeriodicWave(waves.get(event.duty));
    else osc.type = event.wave;
    osc.frequency.setValueAtTime(event.frequency, time);
    if (event.vibrato && duration > 0.22) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.setValueAtTime(5.2, time);
      depth.gain.setValueAtTime(0, time);
      depth.gain.linearRampToValueAtTime(event.frequency * 0.006, time + 0.12);
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(time);
      lfo.stop(time + duration + 0.02);
    }

    const attack = Math.min(0.008, duration / 5);
    const release = Math.min(0.028, duration / 3);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(event.gain, time + attack);
    env.gain.setValueAtTime(event.gain, time + Math.max(attack, duration - release));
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

  function eventsAt(step) {
    return sequence[mod(step)] || [];
  }

  function pump() {
    if (!segment) return;
    const seg = segment;
    const now = ctx.currentTime;
    const timeOf = (step) => seg.start + (step - seg.position) * stepSeconds;
    let guard = 0;
    while (timeOf(seg.next) < now + LOOKAHEAD_S && guard++ < 512) {
      const step = seg.next++;
      if (timeOf(step) < now - 0.1) continue;
      for (const event of eventsAt(step)) {
        const t = timeOf(step) + (event.offset || 0) * stepSeconds;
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

    if (fractional) {
      for (let s = whole - selected.stepsPerBar; s <= whole; s++) {
        for (const event of eventsAt(s)) {
          const elapsed = p - (s + (event.offset || 0));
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

  function getState() {
    const pos = mod(position());
    return {
      playing: !!segment,
      step: pos,
      bar: Math.floor(pos / selected.stepsPerBar) + 1,
      tempo: 60 / stepSeconds / 4,
      tune: selected.id,
      voices: segment ? segment.voices.size : 0,
    };
  }

  return { start, stop, pump, duck, getState, tune: selected };
}

// Compatibility aliases used by earlier tests.
export const MOVE_TUNE = MOVE_TUNES.A;
