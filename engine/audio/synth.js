// Pure Web Audio synthesizer for StarBuggy Challenge Screens (zero external audio files).

// Bright major-pentatonic arcade scale climbing across letters 1..9
const CLAIM_NOTES_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export function createAudioSynth(initialMuted = false) {
  let ctx = null;
  let muted = !!initialMuted;

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function tone({ freq = 440, endFreq = null, type = 'triangle', gain = 0.14, attack = 0.008, duration = 0.16, delay = 0 }) {
    if (muted || !ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playLetterClaimed(count) {
    const idx = Math.max(0, Math.min(CLAIM_NOTES_HZ.length - 1, (count || 1) - 1));
    const root = CLAIM_NOTES_HZ[idx];
    tone({ freq: root, type: 'triangle', gain: 0.16, duration: 0.18 });
    tone({ freq: root * 1.5, type: 'sine', gain: 0.10, duration: 0.22, delay: 0.05 });
  }

  function playLapBroken() {
    tone({ freq: 280, endFreq: 135, type: 'sine', gain: 0.09, duration: 0.18 });
  }

  function playComplete(perfect) {
    const notes = perfect
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      tone({ freq: f, type: 'triangle', gain: 0.15, duration: 0.24, delay: i * 0.075 });
      tone({ freq: f * 2, type: 'sine', gain: 0.05, duration: 0.20, delay: i * 0.075 + 0.02 });
    });
  }

  function playTimerTick() {
    tone({ freq: 880, type: 'square', gain: 0.04, duration: 0.06 });
  }

  function playTimeout() {
    tone({ freq: 330, endFreq: 165, type: 'sawtooth', gain: 0.10, duration: 0.35 });
  }

  function setMuted(m) {
    muted = !!m;
  }

  function isMuted() {
    return muted;
  }

  return {
    unlock,
    playLetterClaimed,
    playLapBroken,
    playComplete,
    playTimerTick,
    playTimeout,
    setMuted,
    isMuted,
  };
}
