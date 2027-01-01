// Original movement music for StarBuggy Challenge Screens.
// Tunes selected by MOVE_MUSIC_TUNE in engine/sim/config.js or ?tune=A|A3|A1|B|C.
// A is the default short loop (repeat lifted a whole step to D major).
// A3 is the previous default (repeat lifted a fourth to F major); A1 is the earlier 8-bar A.
// Each note is [sixteenth-step within the bar, note name, length in sixteenth-steps].
// Accompaniment is continuous eighth notes. Lead notes are nearly legato.

import {
  MOVE_MUSIC_FAST_MULTIPLIER,
  MOVE_MUSIC_FAST_ON,
  MOVE_MUSIC_TEMPO_BPM,
  MOVE_MUSIC_TUBA_FROM_START,
  MOVE_MUSIC_TUNE,
} from '../sim/config.js';

const eighths = (notes) => notes.map((note, i) => [i * 2, note, 2]);

// ---------------------------------------------------------------------------
// Tune A1 — the earlier 8-bar tune A, kept selectable. C major, 148 BPM. I–V–vi–IV, AABA.
// Hook: rising C–E–G, then a stepwise answer. Question ends on G; answer ends on C.
// ---------------------------------------------------------------------------
const A1_LEAD = [
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'A4',2],[2,'C5',2],[4,'E5',2],[6,'C5',2],[8,'E5',2],[10,'G5',2],[12,'A5',4]],
  [[0,'F5',2],[2,'E5',2],[4,'D5',2],[6,'C5',2],[8,'A4',2],[10,'C5',2],[12,'D5',2],[14,'E5',2]],
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'A4',2],[2,'C5',2],[4,'D5',2],[6,'C5',2],[8,'C5',2],[10,'B4',2],[12,'C5',4]],
];
const A1_CHORDS = [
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
// Tune A — the default. C major, 148 BPM, 4 bars, about 6.5 s per loop.
// Bars 1-2: the opening stanza in C major (question, ending on G).
// Bars 3-4: the SAME melody, same rhythm, lifted a whole step into D major,
// with the bass and arpeggio lifted by the same whole step, plus a third-below
// harmony, an octave shimmer, and the warm low tuba bounce (C2/G2) with a pickup.
// Chosen by Mike from the fix2 preview. The lifted phrase ends on A, which
// leads back to the opening C.
// ---------------------------------------------------------------------------
const A_LEAD = [
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'D5',2],[2,'F#5',2],[4,'A5',2],[6,'F#5',2],[8,'A5',2],[10,'F#5',2],[12,'E5',2],[14,'D5',2]],
  [[0,'C#5',2],[2,'E5',2],[4,'A5',2],[6,'E5',2],[8,'E5',2],[10,'C#5',2],[12,'B4',2],[14,'A4',2]],
];
const A_HARMONY = [
  [],
  [],
  [[0,'B4',2],[2,'D5',2],[4,'F#5',2],[6,'D5',2],[8,'F#5',2],[10,'D5',2],[12,'C#5',2],[14,'B4',2]],
  [[0,'A4',2],[2,'C#5',2],[4,'F#5',2],[6,'C#5',2],[8,'C#5',2],[10,'A4',2],[12,'G4',2],[14,'F#4',2]],
];
const A_SHIMMER = [
  [],
  [],
  [[0,'D6',2],[2,'F#6',2],[4,'A6',2],[6,'F#6',2],[8,'A6',2],[10,'F#6',2],[12,'E6',2],[14,'D6',2]],
  [[0,'C#6',2],[2,'E6',2],[4,'A6',2],[6,'E6',2],[8,'E6',2],[10,'C#6',2],[12,'B5',2],[14,'A5',2]],
];
// The same low fifth, C2 and G2, fits C major and D major (D major's fourth and seventh).
// One bounce per quarter-note beat, each note lasting a little over an eighth.
const TUBA_BOUNCE = [[0,'C2',2],[4,'G2',2],[8,'C2',2],[12,'G2',2]];
const A_TUBA = [
  [],
  [[14,'G2',2]], // pickup into C2 at the start of the lifted half
  TUBA_BOUNCE,
  TUBA_BOUNCE,
];
const A_TUBA_FROM_START = [TUBA_BOUNCE, TUBA_BOUNCE, TUBA_BOUNCE, TUBA_BOUNCE];
const A_CHORDS = [
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['G2','D3'], arp: ['D4','G4'] },
  { bass: ['D3','A2'], arp: ['F#4','A4'] },
  { bass: ['A2','E3'], arp: ['E4','A4'] },
];

// ---------------------------------------------------------------------------
// Tune A3 — the previous default (7178d75): same opening, lifted a perfect fourth into F major.
const A3_LEAD = [
  [[0,'C5',2],[2,'E5',2],[4,'G5',2],[6,'E5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
  [[0,'B4',2],[2,'D5',2],[4,'G5',2],[6,'D5',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'F5',2],[2,'A5',2],[4,'C6',2],[6,'A5',2],[8,'C6',2],[10,'A5',2],[12,'G5',2],[14,'F5',2]],
  [[0,'E5',2],[2,'G5',2],[4,'C6',2],[6,'G5',2],[8,'G5',2],[10,'E5',2],[12,'D5',2],[14,'C5',2]],
];
const A3_HARMONY = [
  [],
  [],
  [[0,'D5',2],[2,'F5',2],[4,'A5',2],[6,'F5',2],[8,'A5',2],[10,'F5',2],[12,'E5',2],[14,'D5',2]],
  [[0,'C5',2],[2,'E5',2],[4,'A5',2],[6,'E5',2],[8,'E5',2],[10,'C5',2],[12,'Bb4',2],[14,'A4',2]],
];
const A3_SHIMMER = [
  [],
  [],
  [[0,'F6',2],[2,'A6',2],[4,'C7',2],[6,'A6',2],[8,'C7',2],[10,'A6',2],[12,'G6',2],[14,'F6',2]],
  [[0,'E6',2],[2,'G6',2],[4,'C7',2],[6,'G6',2],[8,'G6',2],[10,'E6',2],[12,'D6',2],[14,'C6',2]],
];
// The same low fifth, C2 and G2, fits both C major and F major.
// One bounce per quarter-note beat, each note lasting a little over an eighth.
const A3_TUBA_BOUNCE = [[0,'C2',2],[4,'G2',2],[8,'C2',2],[12,'G2',2]];
const A3_TUBA = [
  [],
  [[14,'G2',2]], // pickup into C2 at the start of the lifted half
  A3_TUBA_BOUNCE,
  A3_TUBA_BOUNCE,
];
const A3_TUBA_FROM_START = [A3_TUBA_BOUNCE, A3_TUBA_BOUNCE, A3_TUBA_BOUNCE, A3_TUBA_BOUNCE];
const A3_CHORDS = [
  { bass: ['C3','G2'], arp: ['E4','G4'] },
  { bass: ['G2','D3'], arp: ['D4','G4'] },
  { bass: ['F2','C3'], arp: ['F4','A4'] },
  { bass: ['C3','G2'], arp: ['E4','G4'] },
];

// ---------------------------------------------------------------------------
// Tune B — sweet and lyrical. F major, 144 BPM. I–vi–IV–V, ABAC, 8 bars.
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
// Straight, even eighth notes throughout, so the pulse never leans.
// Hook repeats, question ends on D, answer resolves to G.
// ---------------------------------------------------------------------------
const C_LEAD = [
  [[0,'G4',2],[2,'B4',2],[4,'D5',2],[6,'B4',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'D5',2],[2,'E5',2],[4,'C5',2],[6,'E5',2],[8,'B4',2],[10,'A4',2],[12,'B4',2],[14,'D5',2]],
  [[0,'G4',2],[2,'B4',2],[4,'D5',2],[6,'B4',2],[8,'D5',2],[10,'B4',2],[12,'A4',2],[14,'G4',2]],
  [[0,'D5',2],[2,'E5',2],[4,'C5',2],[6,'E5',2],[8,'B4',2],[10,'A4',2],[12,'B4',2],[14,'D5',2]],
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

function makeTuneA3() {
  const tune = makeTune({
    id: 'A3', title: 'Bright and bouncy, previous short loop', key: 'C major, lifted to F major', tempo: 148,
    form: 'statement, lifted repeat', chords: A3_CHORDS, lead: A3_LEAD, arpStyle: 'eighths',
  });
  const lead = tune.voices[0];
  lead.wave = 'arcade';
  lead.gain = 0.15;
  lead.legato = 1.0;
  lead.attack = 0.016;
  lead.layers = [{ cents: 7, gain: 0.42 }, { ratio: 2, gain: 0.10 }];
  tune.voices[1].gain = 0.18;
  tune.voices[2].wave = 'arcade';
  tune.voices[2].gain = 0.030;
  tune.voices.push(
    { name: 'harmony', wave: 'arcade', gain: 0.070, legato: 1.0, attack: 0.016, vibrato: true, layers: [{ cents: -6, gain: 0.35 }], bars: A3_HARMONY },
    { name: 'shimmer', wave: 'triangle', gain: 0.022, legato: 0.9, bars: A3_SHIMMER },
    { name: 'tuba', wave: 'tuba', gain: 0.16, legato: 1.10, pluck: true, bars: A3_TUBA },
  );
  tune.echo = { steps: 3, feedback: 0.22, wet: 0.16 };
  tune.tubaFromStartBars = A3_TUBA_FROM_START;
  return tune;
}

function makeTuneA() {
  const tune = makeTune({
    id: 'A', title: 'Bright and bouncy, short loop', key: 'C major, lifted to D major', tempo: 148,
    form: 'statement, lifted repeat', chords: A_CHORDS, lead: A_LEAD, arpStyle: 'eighths',
  });
  const lead = tune.voices[0];
  lead.wave = 'arcade';
  lead.gain = 0.15;
  lead.legato = 1.0;
  lead.attack = 0.016;
  lead.layers = [{ cents: 7, gain: 0.42 }, { ratio: 2, gain: 0.10 }];
  tune.voices[1].gain = 0.18;
  tune.voices[2].wave = 'arcade';
  tune.voices[2].gain = 0.030;
  tune.voices.push(
    { name: 'harmony', wave: 'arcade', gain: 0.070, legato: 1.0, attack: 0.016, vibrato: true, layers: [{ cents: -6, gain: 0.35 }], bars: A_HARMONY },
    { name: 'shimmer', wave: 'triangle', gain: 0.022, legato: 0.9, bars: A_SHIMMER },
    { name: 'tuba', wave: 'tuba', gain: 0.16, legato: 1.10, pluck: true, bars: A_TUBA },
  );
  tune.echo = { steps: 3, feedback: 0.22, wet: 0.16 };
  tune.tubaFromStartBars = A_TUBA_FROM_START;
  return tune;
}

export const MOVE_TUNES = {
  A: makeTuneA(),
  A3: makeTuneA3(),
  A1: makeTune({
    id: 'A1', title: 'Bright and bouncy, earlier 8-bar version', key: 'C major', tempo: 148,
    form: 'AABA', chords: A1_CHORDS, lead: A1_LEAD, leadDuty: 0.25, arpStyle: 'eighths',
  }),
  B: makeTune({
    id: 'B', title: 'Sweet and lyrical', key: 'F major', tempo: 144,
    form: 'ABAC', chords: B_CHORDS, lead: B_LEAD, leadDuty: 0.5, arpStyle: 'offbeat',
  }),
  C: makeTune({
    id: 'C', title: 'Jaunty', key: 'G major', tempo: 140,
    form: 'AABA', chords: C_CHORDS, lead: C_LEAD, swing: 0, leadDuty: 0.25, arpStyle: 'offbeat', bassWalk: true,
  }),
};

export function resolveTuneId(requested) {
  const id = String(requested || MOVE_MUSIC_TUNE || 'A').toUpperCase();
  if (id === 'A2') return 'A3'; // A2 was the working name of the previous default, now A3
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
        attack: voice.attack,
        layers: voice.layers,
        pluck: !!voice.pluck,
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

// Warm arcade lead: a custom harmonic recipe, not a plain square or pulse.
// Strong fundamental, a clear second harmonic for body, then a smooth rolloff,
// with a little presence around the fifth and sixth harmonics.
export const ARCADE_HARMONICS = [0, 1.0, 0.46, 0.30, 0.14, 0.11, 0.09, 0.04, 0.03, 0.02, 0.012];
// Warm low tuba: strong fundamental and a few soft low harmonics, with no buzzy upper harmonics.
export const TUBA_HARMONICS = [0, 1.0, 0.40, 0.18, 0.06, 0.02];

function harmonicWave(ctx, amps) {
  const real = new Float32Array(amps.length);
  const imag = new Float32Array(amps.length);
  for (let k = 1; k < amps.length; k++) imag[k] = amps[k];
  return ctx.createPeriodicWave(real, imag);
}

function stepSecondsFor(bpm) {
  return 60 / bpm / 4;
}

const LOOKAHEAD_S = 0.12;
const GATE_ATTACK_S = 0.008;
const GATE_RELEASE_S = 0.018;

export function createMoveMusic(ctx, {
  volume = 0.45, tempo = null, enabled = true, destination = ctx.destination,
  useTimer = true, tune = MOVE_MUSIC_TUNE, tubaFromStart = MOVE_MUSIC_TUBA_FROM_START,
} = {}) {
  const base = getMoveTune(tune);
  const selected = tubaFromStart && base.tubaFromStartBars
    ? { ...base, voices: base.voices.map((v) => v.name === 'tuba' ? { ...v, bars: base.tubaFromStartBars } : v) }
    : base;
  const sequence = buildSequence(selected);
  const totalSteps = selected.stepsPerBar * selected.bars;
  const bpm = tempo || tuneTempo(selected);
  let stepSeconds = stepSecondsFor(bpm);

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
    if (v.wave === 'pulse' && !waves.has('pulse' + v.duty)) {
      const h = pulseHarmonics(v.duty);
      waves.set('pulse' + v.duty, ctx.createPeriodicWave(h.real, h.imag));
    }
  }
  waves.set('arcade', harmonicWave(ctx, ARCADE_HARMONICS));
  waves.set('tuba', harmonicWave(ctx, TUBA_HARMONICS));

  // Optional subtle echo, timed to the tune (a dotted eighth for tune A).
  let echoIn = filter;
  if (selected.echo) {
    const echoDelay = ctx.createDelay(2);
    echoDelay.delayTime.value = selected.echo.steps * stepSeconds;
    const feedback = ctx.createGain();
    feedback.gain.value = selected.echo.feedback;
    const wet = ctx.createGain();
    wet.gain.value = selected.echo.wet;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    echoIn = ctx.createGain();
    echoIn.connect(filter);
    echoIn.connect(echoDelay);
    echoDelay.connect(tone);
    tone.connect(feedback);
    feedback.connect(echoDelay);
    tone.connect(wet);
    wet.connect(filter);
  }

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
    const layers = [{ ratio: 1, cents: 0, gain: 1 }, ...(event.layers || [])];
    for (const layer of layers) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      if (event.wave === 'pulse') osc.setPeriodicWave(waves.get('pulse' + event.duty));
      else if (event.wave === 'arcade' || event.wave === 'tuba') osc.setPeriodicWave(waves.get(event.wave));
      else osc.type = event.wave;
      const freq = event.frequency * (layer.ratio || 1);
      osc.frequency.setValueAtTime(freq, time);
      if (layer.cents && osc.detune) osc.detune.setValueAtTime(layer.cents, time);
      if (event.vibrato && duration > 0.16 && (layer.ratio || 1) === 1) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.setValueAtTime(5.0, time);
        depth.gain.setValueAtTime(0, time);
        // Delayed vibrato: steady at first, then a gentle wobble.
        depth.gain.setValueAtTime(0, time + 0.11);
        depth.gain.linearRampToValueAtTime(freq * 0.0045, time + 0.24);
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(time);
        lfo.stop(time + duration + 0.03);
      }

      const level = event.gain * layer.gain;
      if (event.pluck) {
        // Rounded attack, a full body with a gentle fall, and a soft release.
        const attack = Math.min(0.010, duration / 4);
        env.gain.setValueAtTime(0, time);
        env.gain.linearRampToValueAtTime(level * 0.5, time + attack * 0.5);
        env.gain.linearRampToValueAtTime(level, time + attack);
        env.gain.linearRampToValueAtTime(level * 0.72, time + duration * 0.75);
        env.gain.linearRampToValueAtTime(level * 0.30, time + duration * 0.90);
        env.gain.linearRampToValueAtTime(0, time + duration);
      } else {
        const attack = Math.min(event.attack || 0.008, duration / 4);
        const release = Math.min(0.03, duration / 3);
        env.gain.setValueAtTime(0, time);
        env.gain.linearRampToValueAtTime(level, time + attack);
        env.gain.setValueAtTime(level, time + Math.max(attack, duration - release));
        env.gain.linearRampToValueAtTime(0, time + duration);
      }
      osc.connect(env);
      env.connect(seg.gate);
      const stopAt = time + duration + 0.01;
      const voice = { osc, env, end: stopAt };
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
    gate.connect(echoIn);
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
