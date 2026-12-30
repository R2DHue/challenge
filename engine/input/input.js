// Unified input manager: Touch (on-screen thumb D-pad + playfield swipes),
// Keyboard (Arrows / WASD), and Xbox / standard Gamepad API.

const STICK_DEADZONE = 0.35;
const SWIPE_THRESHOLD_PX = 18;

const KEY_TO_DIR = {
  ArrowUp: 'up',    KeyW: 'up',    w: 'up',    W: 'up',
  ArrowDown: 'down', KeyS: 'down', s: 'down',  S: 'down',
  ArrowLeft: 'left', KeyA: 'left', a: 'left',  A: 'left',
  ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right',
};

export function createInputManager({ swipeElement, dpadElement, onAction }) {
  const keyStack = [];
  let touchDir = null;
  let swipeDir = null;
  let swipeExpireAt = 0;

  let pendingPause = false;
  let prevGpPause = false;
  let prevGpAction = false;

  function onKeyDown(e) {
    const dir = KEY_TO_DIR[e.code] || KEY_TO_DIR[e.key];
    if (dir) {
      e.preventDefault();
      if (!keyStack.includes(dir)) keyStack.push(dir);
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
    }
  }

  function onBlur() {
    keyStack.length = 0;
    touchDir = null;
    swipeDir = null;
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // On-screen thumb D-pad: supports sliding finger smoothly between all 4 directions
  if (dpadElement) {
    let activePointerId = null;

    function dirFromDpadPoint(clientX, clientY) {
      const rect = dpadElement.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;
      if (Math.hypot(dx, dy) < rect.width * 0.11) return null;
      return Math.abs(dx) >= Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
    }

    function updateDpadVisual(dir) {
      dpadElement.dataset.dir = dir || '';
    }

    dpadElement.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      try { dpadElement.setPointerCapture(e.pointerId); } catch {}
      touchDir = dirFromDpadPoint(e.clientX, e.clientY);
      updateDpadVisual(touchDir);
      if (touchDir && onAction) onAction('dir', touchDir);
    }, { passive: false });

    dpadElement.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId) return;
      e.preventDefault();
      const next = dirFromDpadPoint(e.clientX, e.clientY);
      if (next) {
        touchDir = next;
        updateDpadVisual(touchDir);
        if (onAction) onAction('dir', touchDir);
      }
    }, { passive: false });

    function endDpad(e) {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      touchDir = null;
      updateDpadVisual(null);
    }

    dpadElement.addEventListener('pointerup', endDpad);
    dpadElement.addEventListener('pointercancel', endDpad);
  }

  // Playfield swipe gestures (works anywhere on the board without needing the D-pad)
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
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let dir = null;
    let gpPause = false;
    let gpAction = false;

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const b = gp.buttons || [];
      if (b[12]?.pressed) dir = 'up';
      else if (b[13]?.pressed) dir = 'down';
      else if (b[14]?.pressed) dir = 'left';
      else if (b[15]?.pressed) dir = 'right';
      else if (gp.axes && gp.axes.length >= 2) {
        const ax = gp.axes[0], ay = gp.axes[1];
        if (Math.hypot(ax, ay) > STICK_DEADZONE) {
          dir = Math.abs(ax) >= Math.abs(ay)
            ? (ax > 0 ? 'right' : 'left')
            : (ay > 0 ? 'down' : 'up');
        }
      }
      if (b[0]?.pressed) gpAction = true; // A button
      if (b[9]?.pressed) gpPause = true;  // Start button
      break;
    }

    if (gpPause && !prevGpPause) pendingPause = true;
    if (gpAction && !prevGpAction && onAction) onAction('confirm');
    prevGpPause = gpPause;
    prevGpAction = gpAction;

    return dir;
  }

  function poll() {
    const gpDir = pollGamepad();
    if (swipeDir && performance.now() > swipeExpireAt) {
      swipeDir = null;
    }
    const activeDir = touchDir || swipeDir || (keyStack.length ? keyStack[keyStack.length - 1] : null) || gpDir;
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
  }

  return { poll, destroy };
}
