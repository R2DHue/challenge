// Web Audio synthesizer + preloaded sound effect buffer for StarBuggy Challenge Screens.
// Zero third-party libraries.

import {
  MOVE_MUSIC_ON,
  MOVE_MUSIC_STOP_HOLD_MS,
  MOVE_MUSIC_TEMPO_BPM,
  MOVE_MUSIC_TUBA_FROM_START,
  MOVE_MUSIC_TUNE,
  MOVE_MUSIC_VOLUME,
} from '../sim/config.js';
import { resolveTuneId, getMoveTune, tuneTempo } from './move-music.js';
import { createMoveMusic } from './move-music.js';

// Gentle WRONG effect. The recording begins with about 50 ms of silence.
const WRONG_SOUND = { url: './sounds/wrong_gentler.mp3', offset: 0.05, gain: 0.85 };

// Bright major-pentatonic arcade scale climbing across letters 1..10
const CLAIM_NOTES_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

export function createAudioSynth(initialMuted = false, { musicEnabled = MOVE_MUSIC_ON, tune = MOVE_MUSIC_TUNE, tubaFromStart = MOVE_MUSIC_TUBA_FROM_START } = {}) {
  let ctx = null;
  let muted = !!initialMuted;
  let music = null;
  let moving = false;
  let holdTimer = null;
  const tuneId = resolveTuneId(tune);

  function clearHold() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function syncMusic() {
    if (moving && !muted && musicEnabled && ctx && ctx.state === 'running') {
      if (!music) {
        music = createMoveMusic(ctx, {
          volume: MOVE_MUSIC_VOLUME,
          tempo: tuneTempo(getMoveTune(tuneId)),
          enabled: musicEnabled,
          tune: tuneId,
          tubaFromStart,
        });
      }
      music.start();
      music.pump();
    } else if (music) {
      music.stop();
    }
  }

  function updateMusic(isMoving, { immediate = false } = {}) {
    if (isMoving) {
      clearHold();
      moving = true;
      syncMusic();
      return;
    }
    if (immediate || MOVE_MUSIC_STOP_HOLD_MS <= 0) {
      clearHold();
      moving = false;
      syncMusic();
      return;
    }
    // Brief stops keep the music running; only a stop longer than the hold gates it off.
    if (!moving || holdTimer !== null) return;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      moving = false;
      syncMusic();
    }, MOVE_MUSIC_STOP_HOLD_MS);
  }

  function resetMusic() {
    clearHold();
    moving = false;
    if (music) music.stop({ reset: true });
  }

  function getMusicState() {
    return music ? music.getState() : { playing: false, step: 0, bar: 1, tempo: null, voices: 0 };
  }

  // Preload the WRONG sound as raw bytes right away; decode into AudioBuffer once unlocked
  let wrongRawPromise = fetch(WRONG_SOUND.url)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
  let wrongBuffer = null;
  let wrongDecoding = false;

  function ensureWrongDecoded() {
    if (!ctx || wrongBuffer || wrongDecoding || !wrongRawPromise) return;
    wrongDecoding = true;
    wrongRawPromise
      .then((buf) => {
        if (!buf || !ctx) { wrongDecoding = false; return; }
        return ctx.decodeAudioData(buf.slice(0));
      })
      .then((decoded) => {
        if (decoded) wrongBuffer = decoded;
        wrongDecoding = false;
      })
      .catch(() => {
        wrongDecoding = false;
      });
  }

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      ctx.addEventListener('statechange', syncMusic);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    ensureWrongDecoded();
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
    if (!muted && music) music.duck(0.38, 0.22);
    const idx = Math.max(0, Math.min(CLAIM_NOTES_HZ.length - 1, (count || 1) - 1));
    const root = CLAIM_NOTES_HZ[idx];
    // Louder than before so the letter-complete chime stays clear over the movement music.
    tone({ freq: root, type: 'triangle', gain: 0.30, duration: 0.20 });
    tone({ freq: root * 1.5, type: 'sine', gain: 0.18, duration: 0.26, delay: 0.05 });
    tone({ freq: root * 2, type: 'triangle', gain: 0.08, duration: 0.16, delay: 0.02 });
  }

  function playLapBroken() {
    if (!muted && music) music.duck(0.22, 0.4);
    tone({ freq: 280, endFreq: 135, type: 'sine', gain: 0.09, duration: 0.18 });
  }

  function playWrong() {
    if (muted || !ctx || ctx.state !== 'running') return;
    if (music) music.duck(wrongBuffer ? wrongBuffer.duration - WRONG_SOUND.offset : 0.3, 0.12);
    if (wrongBuffer) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = WRONG_SOUND.gain;
      src.buffer = wrongBuffer;
      src.connect(g);
      g.connect(ctx.destination);
      src.start(0, Math.min(WRONG_SOUND.offset, wrongBuffer.duration));
      return;
    }
    // Trigger decode if not ready yet, and play a brief fallback buzzer tone
    ensureWrongDecoded();
    tone({ freq: 155, endFreq: 110, type: 'sawtooth', gain: 0.16, duration: 0.28 });
    tone({ freq: 146, endFreq: 102, type: 'square', gain: 0.10, duration: 0.28 });
  }

  function playComplete(perfect) {
    updateMusic(false);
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
    updateMusic(false);
    tone({ freq: 330, endFreq: 165, type: 'sawtooth', gain: 0.10, duration: 0.35 });
  }

  function setMuted(m) {
    muted = !!m;
    if (muted) clearHold();
    syncMusic();
  }

  function isMuted() {
    return muted;
  }

  function hasWrongBuffer() {
    return !!wrongBuffer;
  }

  return {
    unlock,
    playLetterClaimed,
    playLapBroken,
    playWrong,
    playComplete,
    playTimerTick,
    playTimeout,
    setMuted,
    isMuted,
    hasWrongBuffer,
    updateMusic,
    resetMusic,
    getMusicState,
  };
}
