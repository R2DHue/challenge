// Unified input manager for StarBuggy Challenge Screens:
// - On-screen 4-way joystick ported faithfully from the main StarBuggy game (no emergency brake on double-tap)
// - Playfield swipe gestures
// - Keyboard (Arrow keys / WASD)
// - Xbox / standard Gamepad API

import { GAMEPAD_STICK_DEADZONE, GAMEPAD_STICK_HYSTERESIS } from '../sim/config.js';

const SWIPE_THRESHOLD_PX = 18;

const KEY_TO_DIR = {
  ArrowUp: 'up',    KeyW: 'up',    w: 'up',    W: 'up',
  ArrowDown: 'down', KeyS: 'down', s: 'down',  S: 'down',
  ArrowLeft: 'left', KeyA: 'left', a: 'left',  A: 'left',
  ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right',
};

// Strict 4-way dominant-axis direction with hysteresis (touch: 1.15x, as in main StarBuggy)
function dir4(x, y, old, hysteresis = 1.15) {
  const horiz = old === 'left' || old === 'right';
  let ax;
  if (old) {
    ax = horiz
      ? (Math.abs(y) > Math.abs(x) * hysteresis ? 'y' : 'x')
      : (Math.abs(x) > Math.abs(y) * hysteresis ? 'x' : 'y');
  } else {
    ax = Math.abs(x) >= Math.abs(y) ? 'x' : 'y';
  }
  return ax === 'x' ? (x >= 0 ? 'right' : 'left') : (y >= 0 ? 'down' : 'up');
}

export function createInputManager({ swipeElement, dpadElement, onAction }) {
  const keyStack = [];
  let padDir = null;
  let swipeDir = null;
  let swipeExpireAt = 0;

  // Remember a direction even if it is pressed and released between two simulation steps.
  let pendingDir = null;
  let prevGamepadDir = null;
  const gamepadStates = new Map();

  let pendingPause = false;
  let prevGpPause = false;
  let prevGpAction = false;

  // Main-game joystick elements (#padZone, #stick, #knob, #dup/#ddown/#dleft/#dright)
  const pad = dpadElement ? dpadElement.querySelector('#padZone') : null;
  const stickEl = dpadElement ? dpadElement.querySelector('#stick') : null;
  const knobEl = dpadElement ? dpadElement.querySelector('#knob') : null;
  const arrowEls = dpadElement ? {
    up: dpadElement.querySelector('#dup'),
    down: dpadElement.querySelector('#ddown'),
    left: dpadElement.querySelector('#dleft'),
    right: dpadElement.querySelector('#dright'),
  } : null;

  let pid = null;
  let padTouch = false;

  function updateStickVisual(dir) {
    if (!stickEl || !knobEl || !arrowEls) return;
    for (const k of ['up', 'down', 'left', 'right']) {
      if (arrowEls[k]) arrowEls[k].classList.toggle('on', dir === k);
    }
    const w = stickEl.getBoundingClientRect().width * 0.182;
    const v = dir ? { left: [-w, 0], right: [w, 0], up: [0, -w], down: [0, w] }[dir] : null;
    knobEl.style.transform = v ? `translate(${v[0].toFixed(1)}px,${v[1].toFixed(1)}px)` : '';
  }

  function currentCombinedDir() {
    return padDir || (keyStack.length ? keyStack[keyStack.length - 1] : null);
  }

  function syncVisual() {
    updateStickVisual(currentCombinedDir());
  }

  function onKeyDown(e) {
    const dir = KEY_TO_DIR[e.code] || KEY_TO_DIR[e.key];
    if (dir) {
      e.preventDefault();
      if (!keyStack.includes(dir)) {
        keyStack.push(dir);
        if (!padDir) pendingDir = dir;
      }
      syncVisual();
      if (onAction) onAction('dir', dir);
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (onAction) onAction('confirm');
      return;
    }
    if ((e.code === 'KeyP' || e.key === 'p' || e.key === 'P') && !e.repeat) {
      pendingPause = true;
      return;
    }
    if ((e.code === 'KeyR' || e.key === 'r' || e.key === 'R') && !e.repeat) {
      if (onAction) onAction('restart');
      return;
    }
    if ((e.code === 'KeyM' || e.key === 'm' || e.key === 'M') && !e.repeat) {
      if (onAction) onAction('mute');
    }
  }

  function onKeyUp(e) {
    const dir = KEY_TO_DIR[e.code] || KEY_TO_DIR[e.key];
    if (dir) {
      const idx = keyStack.indexOf(dir);
      if (idx !== -1) keyStack.splice(idx, 1);
      syncVisual();
    }
  }

  function padRel(e) {
    if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
    pid = null;
    padTouch = false;
    padDir = null;
    syncVisual();
  }

  function onBlur() {
    pendingDir = null;
    keyStack.length = 0;
    if (pid !== null) padRel();
    padDir = null;
    swipeDir = null;
    syncVisual();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (pid !== null) padRel();
    }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Main-game 4-way joystick: #padZone has an invisible 26px outer ring; direction is measured
  // relative to #stick's fixed center with a 6.5% neutral spot and 1.15x axis hysteresis.
  // Double-tapping the ball intentionally does nothing (no emergency brake on Challenge screens).
  if (pad && stickEl) {
    function padPos(e) {
      const r = stickEl.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const prev = padDir;
      padDir = Math.hypot(dx, dy) < r.width * 0.065 ? null : dir4(dx, dy, padDir);
      syncVisual();
      if (padDir && padDir !== prev) {
        pendingDir = padDir;
        if (onAction) onAction('dir', padDir);
      }
    }

    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // A new touch always takes over the stick (prevents stuck sticks on iPadOS)
      if (pid !== null && pid !== e.pointerId) {
        try { pad.releasePointerCapture(pid); } catch (_) {}
      }
      pid = e.pointerId;
      padTouch = e.pointerType === 'touch';
      padDir = null;
      try { pad.setPointerCapture(pid); } catch (_) {}
      padPos(e);
    }, { passive: false });

    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === pid) {
        e.preventDefault();
        padPos(e);
      }
    }, { passive: false });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => {
      pad.addEventListener(t, padRel);
    });

    // Safety net for lifts iPadOS failed to report as pointer events
    const touchSweep = (e) => {
      const live = [...e.touches].map((t) => t.target);
      if (pid !== null && padTouch && !live.some((t) => t === pad || pad.contains(t))) {
        padRel();
      }
    };
    ['touchend', 'touchcancel'].forEach((t) => {
      document.addEventListener(t, touchSweep, { capture: true, passive: true });
    });

    // Prevent iPadOS Safari long-press loupe / text selection on the joystick
    for (const el of [pad, dpadElement]) {
      el.addEventListener('touchstart', (e) => {
        if (e.cancelable) e.preventDefault();
      }, { passive: false });
    }
  }

  // Safari: block pinch/double-tap zoom and long-press menus that hijack game touches
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart'].forEach((t) => {
    document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  });

  // Playfield swipe gestures (optional convenience on the board itself)
  if (swipeElement) {
    let swipeId = null;
    let sx = 0, sy = 0;

    swipeElement.addEventListener('pointerdown', (e) => {
      swipeId = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
    });

    swipeElement.addEventListener('pointermove', (e) => {
      if (e.pointerId !== swipeId) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) >= SWIPE_THRESHOLD_PX) {
        const dir = Math.abs(dx) >= Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');
        swipeDir = dir;
        swipeExpireAt = performance.now() + 180;
        if (!padDir) pendingDir = dir;
        sx = e.clientX;
        sy = e.clientY;
        if (onAction) onAction('dir', dir);
      }
    });

    function endSwipe(e) {
      if (e.pointerId === swipeId) swipeId = null;
    }
    swipeElement.addEventListener('pointerup', endSwipe);
    swipeElement.addEventListener('pointercancel', endSwipe);
  }

  function pollGamepad() {
    // Safari returns snapshots: fetch a fresh list on every display frame and simulation step.
    const pads = (navigator.getGamepads ? navigator.getGamepads() : []) || [];
    let dir = null;
    let gpPause = false;
    let gpAction = false;
    const seen = new Set();

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      seen.add(i);
      let gs = gamepadStates.get(i);
      if (!gs || gs.id !== gp.id) {
        gs = { id: gp.id, dpadOrder: [], stickDir: null };
        gamepadStates.set(i, gs);
      }
      const b = gp.buttons || [];
      // If D-pad directions overlap while rolling from one to another, the newest press wins.
      const dpad = [['up', 12], ['down', 13], ['left', 14], ['right', 15]];
      const pressed = dpad.filter(([, index]) => b[index]?.pressed).map(([d]) => d);
      gs.dpadOrder = gs.dpadOrder.filter((d) => pressed.includes(d));
      for (const d of pressed) {
        if (!gs.dpadOrder.includes(d)) gs.dpadOrder.push(d);
      }

      if (gp.axes && gp.axes.length >= 2) {
        const ax = Number.isFinite(gp.axes[0]) ? gp.axes[0] : 0;
        const ay = Number.isFinite(gp.axes[1]) ? gp.axes[1] : 0;
        gs.stickDir = Math.hypot(ax, ay) > GAMEPAD_STICK_DEADZONE
          ? dir4(ax, ay, gs.stickDir, GAMEPAD_STICK_HYSTERESIS)
          : null;
      } else {
        gs.stickDir = null;
      }

      // An active D-pad takes priority; otherwise use the stick. Neutral never overrides an active control.
      const padDirection = gs.dpadOrder.length
        ? gs.dpadOrder[gs.dpadOrder.length - 1]
        : gs.stickDir;
      // An idle connected controller must not hide another controller that is being used.
      if (!dir && padDirection) dir = padDirection;
      if (b[0]?.pressed) gpAction = true; // A button
      if (b[9]?.pressed) gpPause = true;  // Start button
    }
    for (const i of gamepadStates.keys()) {
      if (!seen.has(i)) gamepadStates.delete(i);
    }

    if (gpPause && !prevGpPause) pendingPause = true;
    if (gpAction && !prevGpAction && onAction) onAction('confirm');
    prevGpPause = gpPause;
    prevGpAction = gpAction;

    if (dir && dir !== prevGamepadDir) {
      const other = padDir || swipeDir || (keyStack.length ? keyStack[keyStack.length - 1] : null);
      if (!other) pendingDir = dir;
    }
    prevGamepadDir = dir;
    return dir;
  }

  function poll() {
    const gpDir = pollGamepad();
    if (swipeDir && performance.now() > swipeExpireAt) {
      swipeDir = null;
    }
    const currentDir = padDir || swipeDir || (keyStack.length ? keyStack[keyStack.length - 1] : null) || gpDir;
    // If the control was released before this step, still deliver its brief press once.
    // A control that is still held continues to send its direction on every step.
    const activeDir = pendingDir || currentDir;
    pendingDir = null;
    const pausePressed = pendingPause;
    pendingPause = false;

    return {
      up: activeDir === 'up',
      down: activeDir === 'down',
      left: activeDir === 'left',
      right: activeDir === 'right',
      pausePressed,
    };
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  function clearPending() {
    pendingDir = null;
  }

  return { poll, sample: pollGamepad, clearPending, destroy };
}
