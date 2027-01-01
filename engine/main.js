// Bootloader and fixed-timestep main loop for StarBuggy Challenge Screens.
// Zero third-party libraries.

import {
  DEFAULT_PAINT_COLOR,
  DEFAULT_TIME_LIMIT_S,
  DEFAULT_TURN_BUFFER_MS,
  FIXED_DT,
  MOVE_MUSIC_ON,
  REQUIRE_ORDER,
  TIMER_ON,
  PAD_DEBUG_ON,
} from './sim/config.js';
import { createChallengeState } from './sim/state.js';
import { stepChallenge } from './sim/step.js';
import { createCanvas2DRenderer } from './render/canvas2d.js';
import { createInputManager } from './input/input.js';
import { createAudioSynth } from './audio/synth.js';

const MAX_FRAME_DT = 0.1; // Cap catch-up to 6 sim steps (100 ms)
const STORAGE_KEY = 'starbuggy-challenge-records-v1';
const MAX_STORED_RUNS = 25;

function parseParams(data) {
  const sp = new URLSearchParams(location.search);
  const screens = data.screens || [];

  let levelIndex = 0;
  const levelRaw = parseInt(sp.get('level') || '', 10);
  const screenId = sp.get('screen');
  if (Number.isFinite(levelRaw) && levelRaw >= 1) {
    levelIndex = Math.max(0, Math.min(screens.length - 1, levelRaw - 1));
  } else if (screenId) {
    const idx = screens.findIndex((s) => s.id === screenId.toLowerCase());
    if (idx !== -1) levelIndex = idx;
  }

  const timerRaw = sp.get('timer');
  const timerOn = timerRaw !== null ? (timerRaw === '1' || timerRaw === 'true') : TIMER_ON;

  const limitRaw = parseFloat(sp.get('timelimit') || '');
  const timeLimitOverride = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : null;

  const tbRaw = sp.get('turnbuffer');
  const turnBufferMs = tbRaw !== null && Number.isFinite(parseFloat(tbRaw))
    ? Math.max(0, parseFloat(tbRaw))
    : DEFAULT_TURN_BUFFER_MS;

  const speedRaw = parseFloat(sp.get('speed') || '');
  const speedFactor = Number.isFinite(speedRaw) && speedRaw > 0
    ? Math.max(0.25, Math.min(3.0, speedRaw))
    : 1.0;

  // Optional absolute percentage override: ?speedpercent=88.875
  const speedPercentRaw = Number(sp.get('speedpercent'));
  const speedPercent = sp.has('speedpercent') && Number.isFinite(speedPercentRaw) && speedPercentRaw > 0
    ? speedPercentRaw
    : undefined;

  const orderRaw = sp.get('order');
  const requireOrder = orderRaw !== null ? (orderRaw === '1' || orderRaw === 'true') : REQUIRE_ORDER;

  const hintsRaw = sp.get('hints');
  const hintsOverride = hintsRaw !== null ? (hintsRaw === '1' || hintsRaw === 'true') : null;

  const lookOverride = sp.get('look') || null;

  const paintRaw = sp.get('paint');
  let paintOverride = null;
  if (paintRaw) {
    const preset = data.paintPresets && data.paintPresets[paintRaw.toLowerCase()];
    if (preset) paintOverride = preset;
    else if (/^#?[0-9a-f]{6}$/i.test(paintRaw)) paintOverride = paintRaw.startsWith('#') ? paintRaw : '#' + paintRaw;
  }

  const muted = sp.get('muted') === '1';
  const musicParam = sp.get('music');
  const musicEnabled = musicParam === '0' ? false : musicParam === '1' ? true : MOVE_MUSIC_ON;
  const tuneParam = (sp.get('tune') || '').toUpperCase();
  const musicTune = ['A', 'A1', 'A2', 'A3', 'B', 'C'].includes(tuneParam) ? tuneParam : undefined;
  const tubaParam = (sp.get('tuba') || '').toLowerCase();
  const tubaFromStart = tubaParam === 'start' ? true : undefined;

  return {
    levelIndex,
    overrides: {
      timerOn,
      timeLimitOverride,
      turnBufferMs,
      rememberTurnUntilNext: tbRaw === null || turnBufferMs === DEFAULT_TURN_BUFFER_MS,
      speedFactor,
      speedPercent,
      requireOrder,
      hintsOverride,
      lookOverride,
      paintOverride,
    },
    muted,
    musicEnabled,
    musicTune,
    tubaFromStart,
  };
}

function buildOptionsForScreen(screen, overrides) {
  return {
    timerOn: overrides.timerOn,
    timeLimitSec: overrides.timeLimitOverride ?? screen.parTimeSec ?? DEFAULT_TIME_LIMIT_S,
    turnBufferMs: overrides.turnBufferMs,
    rememberTurnUntilNext: overrides.rememberTurnUntilNext,
    speedFactor: overrides.speedFactor,
    speedPercent: overrides.speedPercent,
    requireOrder: overrides.requireOrder,
    hints: overrides.hintsOverride !== null ? overrides.hintsOverride : (screen.hints !== false),
    look: overrides.lookOverride || screen.look || 'blue',
    paintColor: overrides.paintOverride || screen.paintColor || DEFAULT_PAINT_COLOR,
  };
}

function loadRecords(screenId) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTime: null, bestPerfectTime: null, runs: [] };
    const all = JSON.parse(raw);
    return all[screenId] || { bestTime: null, bestPerfectTime: null, runs: [] };
  } catch {
    return { bestTime: null, bestPerfectTime: null, runs: [] };
  }
}

function saveRunRecord(screenId, elapsedTime, perfect, brokenLaps, wrongLoops) {
  const rounded = Math.round(elapsedTime * 100) / 100;
  let all = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) all = JSON.parse(raw);
  } catch {
    all = {};
  }
  const rec = all[screenId] || { bestTime: null, bestPerfectTime: null, runs: [] };
  const isNewBest = rec.bestTime === null || rounded < rec.bestTime;
  if (isNewBest) rec.bestTime = rounded;
  if (perfect && (rec.bestPerfectTime === null || rounded < rec.bestPerfectTime)) {
    rec.bestPerfectTime = rounded;
  }
  rec.runs.unshift({
    time: rounded,
    perfect: !!perfect,
    brokenLaps,
    wrongLoops,
    at: new Date().toISOString(),
  });
  if (rec.runs.length > MAX_STORED_RUNS) rec.runs.length = MAX_STORED_RUNS;
  all[screenId] = rec;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors in private browsing
  }
  return { rec, isNewBest };
}

function formatSec(s) {
  if (s === null || s === undefined || !Number.isFinite(s)) return '--';
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  if (mins > 0) return mins + ':' + rem.toFixed(2).padStart(5, '0');
  return rem.toFixed(2) + 's';
}

async function boot() {
  const [screensResp, carResp] = await Promise.all([
    fetch('./data/screens.json'),
    fetch('./assets/car_shapes.json'),
  ]);
  if (!screensResp.ok) throw new Error('Failed to load data/screens.json');
  if (!carResp.ok) throw new Error('Failed to load assets/car_shapes.json');

  const screensData = await screensResp.json();
  const carShapes = await carResp.json();
  const screens = screensData.screens || [];
  const { levelIndex: initialLevelIndex, overrides, muted, musicEnabled, musicTune, tubaFromStart } = parseParams(screensData);

  const canvas = document.getElementById('stage');
  const dpad = document.getElementById('dpad');
  const startOverlay = document.getElementById('start-overlay');
  const resultOverlay = document.getElementById('result-overlay');
  const startLevel = document.getElementById('start-level');
  const startTitle = document.getElementById('start-title');
  const startBest = document.getElementById('start-best');
  const resultLevel = document.getElementById('result-level');
  const resultHeading = document.getElementById('result-heading');
  const resultTime = document.getElementById('result-time');
  const resultBest = document.getElementById('result-best');
  const resultBadge = document.getElementById('result-badge');
  const resultHistory = document.getElementById('result-history');
  const btnNext = document.getElementById('btn-next');
  const btnReplay = document.getElementById('btn-replay');
  const btnRestart = document.getElementById('btn-restart');
  const btnMute = document.getElementById('btn-mute');

  let currentLevelIdx = initialLevelIndex;
  let currentScreen = screens[currentLevelIdx];
  let currentOptions = buildOptionsForScreen(currentScreen, overrides);
  let state = createChallengeState(currentScreen, currentOptions);

  const renderer = createCanvas2DRenderer(canvas, carShapes);
  const audio = createAudioSynth(muted, { musicEnabled, tune: musicTune, ...(tubaFromStart === undefined ? {} : { tubaFromStart }) });

  function applyLevelTheme() {
    document.documentElement.style.setProperty('--paint', currentOptions.paintColor);
    document.title = `StarBuggy Challenge — Level ${state.level}: ${state.title}`;
  }
  applyLevelTheme();

  function updateMuteButton() {
    btnMute.textContent = audio.isMuted() ? 'SOUND OFF' : 'SOUND ON';
    btnMute.setAttribute('aria-pressed', String(audio.isMuted()));
  }
  updateMuteButton();

  function refreshStartOverlay() {
    startLevel.textContent = `LEVEL ${state.level} OF ${screens.length}`;
    startTitle.textContent = state.title;
    const rec = loadRecords(state.screenId);
    if (rec.bestTime !== null) {
      startBest.textContent = 'BEST TIME: ' + formatSec(rec.bestTime) +
        (rec.runs.length ? '  (' + rec.runs.length + ' run' + (rec.runs.length === 1 ? '' : 's') + ')' : '');
      startBest.style.display = 'block';
    } else {
      startBest.style.display = 'none';
    }
  }
  refreshStartOverlay();

  function hasNextLevel() {
    return currentLevelIdx + 1 < screens.length;
  }

  function showResultOverlay(isTimeout) {
    if (isTimeout) {
      resultLevel.textContent = `LEVEL ${state.level} — TIME UP`;
      resultHeading.textContent = state.title;
      resultTime.textContent = state.claimedCount + ' / ' + state.letters.length + ' LETTERS';
      const rec = loadRecords(state.screenId);
      resultBest.textContent = rec.bestTime !== null ? 'BEST: ' + formatSec(rec.bestTime) : 'BEST: --';
      resultBadge.textContent = '';
      resultBadge.className = 'badge hidden';
      resultHistory.innerHTML = '';
      btnNext.classList.add('hidden');
      btnReplay.className = 'cta';
      btnReplay.textContent = 'Try Again';
    } else {
      const { rec, isNewBest } = saveRunRecord(
        state.screenId,
        state.elapsedTime,
        state.perfect,
        state.brokenLaps,
        state.wrongLoops
      );
      resultLevel.textContent = `LEVEL ${state.level} OF ${screens.length} COMPLETE`;
      resultHeading.textContent = state.title;
      resultTime.textContent = formatSec(state.elapsedTime);
      resultBest.textContent = (isNewBest ? 'NEW BEST! ' : 'BEST: ') + formatSec(rec.bestTime);

      if (state.perfect) {
        resultBadge.textContent = 'PERFECT — FLAWLESS RUN';
        resultBadge.className = 'badge perfect';
      } else {
        const parts = [];
        if (state.brokenLaps > 0) parts.push(state.brokenLaps + ' BROKEN LAP' + (state.brokenLaps === 1 ? '' : 'S'));
        if (state.wrongLoops > 0) parts.push(state.wrongLoops + ' WRONG LOOP' + (state.wrongLoops === 1 ? '' : 'S'));
        resultBadge.textContent = parts.join(' · ') || 'COMPLETED';
        resultBadge.className = 'badge neutral';
      }

      const recent = rec.runs.slice(0, 5);
      resultHistory.innerHTML = recent.length > 1
        ? '<div class="hist-label">RECENT TIMES</div><div class="hist-list">' +
          recent.map(r => `<span>${formatSec(r.time)}${r.perfect ? ' ★' : ''}</span>`).join('') +
          '</div>'
        : '';

      if (hasNextLevel()) {
        btnNext.classList.remove('hidden');
        btnNext.textContent = `Next: Level ${currentLevelIdx + 2}`;
        btnReplay.className = 'cta secondary';
        btnReplay.textContent = 'Replay';
      } else {
        btnNext.classList.remove('hidden');
        btnNext.textContent = 'Level 1';
        btnReplay.className = 'cta secondary';
        btnReplay.textContent = 'Replay';
      }
    }
    resultOverlay.classList.remove('hidden');
  }

  function loadLevel(index, autoStart = false) {
    audio.resetMusic();
    audio.unlock();
    currentLevelIdx = Math.max(0, Math.min(screens.length - 1, index));
    currentScreen = screens[currentLevelIdx];
    currentOptions = buildOptionsForScreen(currentScreen, overrides);
    state = createChallengeState(currentScreen, currentOptions);
    applyLevelTheme();
    resultOverlay.classList.add('hidden');
    if (autoStart) {
      state.phase = 'playing';
      startOverlay.classList.add('hidden');
    } else {
      refreshStartOverlay();
      startOverlay.classList.remove('hidden');
    }
    layout();
  }

  function advanceLevel() {
    if (hasNextLevel()) {
      loadLevel(currentLevelIdx + 1, false);
    } else {
      loadLevel(0, false);
    }
  }

  function startPlay(initialDir = null) {
    audio.unlock();
    if (state.phase === 'start') {
      state.phase = 'playing';
      if (initialDir) state.car.wantDir = initialDir;
      startOverlay.classList.add('hidden');
      resultOverlay.classList.add('hidden');
    } else if (state.phase === 'complete') {
      advanceLevel();
    } else if (state.phase === 'timeout') {
      resetRun(true);
    }
  }

  function resetRun(autoStart = true) {
    loadLevel(currentLevelIdx, autoStart);
  }

  const inputMgr = createInputManager({
    swipeElement: canvas,
    dpadElement: dpad,
    onAction(kind, value) {
      audio.unlock();
      if (kind === 'confirm') {
        if (state.phase === 'start' || state.phase === 'complete' || state.phase === 'timeout') {
          startPlay();
        }
      } else if (kind === 'dir') {
        if (state.phase === 'start') {
          startPlay(value);
        }
      } else if (kind === 'restart') {
        resetRun(true);
      } else if (kind === 'mute') {
        audio.setMuted(!audio.isMuted());
        updateMuteButton();
      }
    },
  });

  startOverlay.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startPlay();
  });
  btnNext.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    advanceLevel();
  });
  btnReplay.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    resetRun(true);
  });
  resultOverlay.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state.phase === 'complete') advanceLevel();
    else resetRun(true);
  });
  btnRestart.addEventListener('click', () => resetRun(true));
  btnMute.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    updateMuteButton();
  });

  // Responsive layout for iPad landscape, desktop, and iPhone portrait
  function layout() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const portrait = vh > vw;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('landscape', !portrait);

    const aspect = state.maze.worldWidth / state.maze.worldHeight;
    let availW, availH;
    if (portrait) {
      const stickSize = Math.min(vw * 0.4, 260);
      availW = vw - 16;
      availH = Math.max(180, vh - stickSize - 86); // Clear space below board for bottom-right joystick
    } else {
      const stickSize = Math.min(vw * 0.2, 200);
      const sideSpace = Math.max(150, stickSize + 24);
      availW = Math.max(200, vw - sideSpace * 2);
      availH = vh - 20;
    }

    let cssW = availH * aspect;
    let cssH = availH;
    if (cssW > availW) {
      cssW = availW;
      cssH = availW / aspect;
    }
    cssW = Math.max(160, Math.floor(cssW));
    cssH = Math.max(160, Math.floor(cssH));
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    renderer.resize(cssW, cssH, state.maze.worldWidth, state.maze.worldHeight);
  }

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 80));
  layout();

  // Fixed-timestep simulation + interpolated render loop
  let accumulator = 0;
  let lastTs = performance.now();
  let animTimeSec = 0;
  const frameTimes = [];

  // Optional input override for automated testing
  let scriptedInput = null;
  let manualStepping = false;

  function updateMovementMusic() {
    const active = state.phase === 'playing' && !state.paused && !document.hidden;
    if (!active) {
      audio.updateMusic(false, { immediate: true });
      return;
    }
    const moved = Math.hypot(state.car.x - state.car.prevX, state.car.y - state.car.prevY) > 1e-5;
    audio.updateMusic(state.car.speed > 0 && moved);
  }

  function consumeEvents() {
    for (let i = 0; i < state.events.length; i++) {
      const ev = state.events[i];
      if (padDebug && ev.type === 'turnSnap') inputMgr.noteEvent('turn taken', ev.dir);
      if (padDebug && ev.type === 'reverse') inputMgr.noteEvent('car reversed', ev.dir);
      if (ev.type === 'letterClaimed') {
        audio.playLetterClaimed(ev.count);
      } else if (ev.type === 'lapBroken') {
        audio.playLapBroken();
      } else if (ev.type === 'wrongLetter') {
        audio.playWrong();
      } else if (ev.type === 'challengeComplete') {
        audio.playComplete(ev.perfect);
        showResultOverlay(false);
      } else if (ev.type === 'timerTick') {
        audio.playTimerTick();
      } else if (ev.type === 'timeout') {
        audio.playTimeout();
        showResultOverlay(true);
      }
    }
  }

  function frame(now) {
    const rawDt = Math.max(0, (now - lastTs) / 1000);
    lastTs = now;
    if (rawDt > 0 && rawDt < 0.25) {
      frameTimes.push(rawDt * 1000);
      if (frameTimes.length > 180) frameTimes.shift();
    }
    const clampedDt = Math.min(rawDt, MAX_FRAME_DT);
    if (!manualStepping) {
      accumulator += clampedDt;
      animTimeSec += clampedDt;
    }

    // Sample the controller on every display refresh, even 120 Hz frames with no simulation step.
    if (!manualStepping && !scriptedInput) inputMgr.sample(state.car.dir);

    while (!manualStepping && accumulator >= FIXED_DT) {
      const inp = scriptedInput ? scriptedInput(state) : inputMgr.poll(state.car.dir);
      stepChallenge(state, inp, FIXED_DT);
      consumeEvents();
      updateMovementMusic();
      accumulator -= FIXED_DT;
    }

    if (state.phase !== 'playing' || state.paused || document.hidden) audio.updateMusic(false, { immediate: true });
    const alpha = manualStepping ? 0 : Math.min(1, accumulator / FIXED_DT);
    renderer.render(state, alpha, animTimeSec);
    if (padDebug) drawPadDebug();
    requestAnimationFrame(frame);
  }


  // Controller debug overlay: off unless ?paddebug=1 or PAD_DEBUG_ON.
  const padDebugParam = new URLSearchParams(location.search).get('paddebug');
  const padDebug = padDebugParam === '1' ? true : padDebugParam === '0' ? false : PAD_DEBUG_ON;
  let padDebugEl = null;
  if (padDebug) {
    padDebugEl = document.createElement('div');
    padDebugEl.id = 'pad-debug';
    padDebugEl.style.cssText = 'position:fixed;left:6px;top:6px;z-index:9999;pointer-events:none;'
      + 'font:11px/1.35 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,0.72);'
      + 'padding:6px 8px;border-radius:6px;white-space:pre;max-width:70vw;';
    document.body.appendChild(padDebugEl);
  }
  function drawPadDebug() {
    const d = inputMgr.getDebug();
    const raw = d.snapshot && d.snapshot.raw;
    const f = (v) => (Number.isFinite(v) ? v.toFixed(2) : '-');
    const lines = [
      'PAD DEBUG  controller: ' + (raw ? raw.id + ' #' + raw.index + ' ' + (raw.mapping || 'no mapping') : 'none'),
      'axes x ' + (raw ? f(raw.x) : '-') + '  y ' + (raw ? f(raw.y) : '-') + '   right stick ' + (raw ? f(raw.rx) + ',' + f(raw.ry) : '-'),
      'd-pad: ' + (raw && raw.dpad.length ? raw.dpad.join('+') : '-'),
      'interpreted: ' + ((d.snapshot && d.snapshot.interpreted) || '-') + '   queued turn: ' + (state.car.wantDir || '-'),
      'car direction: ' + state.car.dir,
    ];
    for (const e of d.log) lines.push(String(e.t).padStart(7) + ' ms  ' + e.kind + ': ' + e.detail);
    padDebugEl.textContent = lines.join('\n');
  }

  // A controller can move keyboard focus onto a button; then a later press could
  // activate it. Keep buttons from holding focus.
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (el && el.tagName === 'BUTTON') el.blur();
  });

  // Lightweight inspection & test hook (no impact on normal play)
  window.__challenge = {
    getState: () => state,
    getScreens: () => screens,
    start: () => startPlay(),
    reset: (autoStart = true) => resetRun(autoStart),
    loadLevel: (levelNum, autoStart = true) => loadLevel(levelNum - 1, autoStart),
    setScriptedInput: (fn) => { scriptedInput = fn; },
    setManualStepping: (v) => { manualStepping = !!v; accumulator = 0; },
    stepTicks: (n, inpFn) => {
      for (let i = 0; i < n; i++) {
        const inp = typeof inpFn === 'function' ? inpFn(state, i) : (inpFn || {});
        stepChallenge(state, inp, FIXED_DT);
        consumeEvents();
        updateMovementMusic();
      }
      renderer.render(state, 0, state.time);
      return state;
    },
    getFrameStats: () => {
      if (!frameTimes.length) return { count: 0, avgMs: 0, p95Ms: 0, maxMs: 0 };
      const sorted = [...frameTimes].sort((a, b) => a - b);
      const sum = sorted.reduce((a, b) => a + b, 0);
      return {
        count: sorted.length,
        avgMs: +(sum / sorted.length).toFixed(2),
        p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
        maxMs: +sorted[sorted.length - 1].toFixed(2),
      };
    },
  };

  window.__challenge.getMusicState = () => audio.getMusicState();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.updateMusic(false, { immediate: true });
  });

  // Register PWA service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:600 18px/1.5 -apple-system,sans-serif;padding:24px;text-align:center;';
  el.textContent = 'StarBuggy Challenge failed to load: ' + err.message;
  document.body.appendChild(el);
});
