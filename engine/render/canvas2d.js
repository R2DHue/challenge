// Resolution-independent Canvas 2D renderer for StarBuggy Challenge Screens.
// Uses vector masters cached at exact devicePixelRatio ("bitmap strikes") for the
// static board and StarBuggy car frames, while drawing vector letters and fading
// or unwinding tire tracks cleanly every frame at 60-120 Hz.

import {
  CAR_SIZE,
  HINT_FLASH_COUNT,
  LOOKS,
  TRACK_ALPHA,
  TRACK_WIDTH,
} from '../sim/config.js';
import {
  BUILDING_SIZE,
  FRAME_CORNER_RADIUS,
  FRAME_STROKE,
  buildingRect,
} from '../sim/maze.js';
import { getNextLetterIndex } from '../sim/step.js';
import { traceLetterPath } from './letters.js';

// assets/car_shapes.json is authored pointing RIGHT (+X) at angle 0.
export const DIR_ANGLE = {
  right: 0,
  down:  Math.PI * 0.5,
  left:  Math.PI,
  up:    -Math.PI * 0.5,
};

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatTime(sec) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  if (mins > 0) {
    return mins + ':' + rem.toFixed(2).padStart(5, '0');
  }
  return rem.toFixed(2) + 's';
}

// Determine whether a hex color is very bright yellow (close to the yellow building roof)
// so we can automatically give its letter fill a high-contrast dark backing plate.
function isNearYellow(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return r > 200 && g > 200 && b < 110;
}

export function createCanvas2DRenderer(canvas, carShapes) {
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  let cssW = 1;
  let cssH = 1;
  let dpr = 1;
  let scale = 1; // backing pixels per game unit

  // Offscreen static board cache (rebuilt on resize or look/maze change)
  let boardCache = null;
  let boardCacheKey = '';

  // Pre-rasterized car sprites at current DPR ("bitmap strikes" from baked vector triangles)
  let carSprites = [];
  let carSpritePx = 0;

  function buildCarSprites(targetPx) {
    const px = Math.max(24, Math.ceil(targetPx));
    if (px === carSpritePx && carSprites.length === carShapes.carFrames.length) return;
    carSpritePx = px;
    carSprites = carShapes.carFrames.map((arr) => {
      const off = document.createElement('canvas');
      off.width = px;
      off.height = px;
      const octx = off.getContext('2d');
      octx.clearRect(0, 0, px, px);
      // carFrames triangles are [x, y, r, g, b, a] normalized in [-0.5, 0.5], facing +X (right)
      for (let i = 0; i < arr.length; i += 18) {
        const r = Math.round(arr[i + 2] * 255);
        const g = Math.round(arr[i + 3] * 255);
        const b = Math.round(arr[i + 4] * 255);
        const a = arr[i + 5];
        if (a <= 0.01) continue;
        octx.fillStyle = a >= 0.99 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a.toFixed(3)})`;
        octx.beginPath();
        octx.moveTo((arr[i] + 0.5) * px, (arr[i + 1] + 0.5) * px);
        octx.lineTo((arr[i + 6] + 0.5) * px, (arr[i + 7] + 0.5) * px);
        octx.lineTo((arr[i + 12] + 0.5) * px, (arr[i + 13] + 0.5) * px);
        octx.closePath();
        octx.fill();
      }
      return off;
    });
  }

  function ensureBoardCache(state) {
    const maze = state.maze;
    const key = `${canvas.width}x${canvas.height}:${maze.buildingsPerSide}:${state.look}`;
    if (boardCache && boardCacheKey === key) return;

    boardCacheKey = key;
    boardCache = document.createElement('canvas');
    boardCache.width = canvas.width;
    boardCache.height = canvas.height;
    const bctx = boardCache.getContext('2d', { alpha: false });

    const look = LOOKS[state.look] || LOOKS.blue;
    bctx.fillStyle = look.bg;
    bctx.fillRect(0, 0, boardCache.width, boardCache.height);

    bctx.save();
    bctx.scale(scale, scale);

    // Blue playfield road backdrop inside rounded fuchsia border
    const px = maze.playfieldX;
    const py = maze.playfieldY;
    const sz = maze.innerSize;
    drawRoundedRectPath(bctx, px, py, sz, sz, FRAME_CORNER_RADIUS);
    bctx.fillStyle = look.road;
    bctx.fill();

    // Fuchsia rounded-corner playfield frame
    drawRoundedRectPath(
      bctx,
      px - FRAME_STROKE * 0.5,
      py - FRAME_STROKE * 0.5,
      sz + FRAME_STROKE,
      sz + FRAME_STROKE,
      FRAME_CORNER_RADIUS + FRAME_STROKE * 0.5
    );
    bctx.strokeStyle = look.frame;
    bctx.lineWidth = FRAME_STROKE;
    bctx.stroke();

    // Plain solid yellow buildings (N x N) — zero stylized/picture rooftops
    bctx.fillStyle = look.building;
    for (let row = 0; row < maze.buildingsPerSide; row++) {
      for (let col = 0; col < maze.buildingsPerSide; col++) {
        const rect = buildingRect(col, row);
        bctx.fillRect(px + rect.x, py + rect.y, rect.w, rect.h);
      }
    }

    bctx.restore();
  }

  function resize(newCssW, newCssH, worldW, worldH) {
    cssW = Math.max(1, Math.floor(newCssW));
    cssH = Math.max(1, Math.floor(newCssH));
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const bw = Math.max(1, Math.round(cssW * dpr));
    const bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
      boardCacheKey = '';
    }
    scale = Math.min(bw / worldW, bh / worldH);
    buildCarSprites(CAR_SIZE * scale * 1.2);
  }

  function traceStrokePath(c, pts) {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let j = 1; j < pts.length; j++) {
      c.lineTo(pts[j].x, pts[j].y);
    }
  }

  function render(state, alpha, animTimeSec = 0) {
    const maze = state.maze;
    ensureBoardCache(state);

    // 1. Blit cached static board
    ctx.drawImage(boardCache, 0, 0);

    ctx.save();
    ctx.scale(scale, scale);

    const px = maze.playfieldX;
    const py = maze.playfieldY;

    // 2. Top HUD header bar
    drawHeader(ctx, state, maze);

    // 3. Colored tire tracks (ONLY laid around lettered buildings) & black wrong-loop unwinds
    if (state.strokes.length > 0) {
      ctx.save();
      ctx.translate(px, py);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 0; i < state.strokes.length; i++) {
        const s = state.strokes[i];
        if (s.points.length < 2 || s.alpha <= 0.005) continue;

        if (s.state === 'unwind') {
          // Black paint with a thin white outline so it stands out cleanly on the blue road
          traceStrokePath(ctx, s.points);
          ctx.globalAlpha = 0.96;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = TRACK_WIDTH + 1.3;
          ctx.stroke();

          traceStrokePath(ctx, s.points);
          ctx.globalAlpha = 1.0;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = TRACK_WIDTH;
          ctx.stroke();
        } else {
          traceStrokePath(ctx, s.points);
          ctx.globalAlpha = s.alpha * TRACK_ALPHA;
          ctx.strokeStyle = state.paintColor;
          ctx.lineWidth = TRACK_WIDTH;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 4. Lettered building roofs (clean vector outlines -> solid fill reveal, plus white hint flash)
    const nextIdx = getNextLetterIndex(state);
    const pulse = 0.5 + 0.5 * Math.sin(animTimeSec * 5.2);
    const darkBacking = isNearYellow(state.paintColor) && state.look === 'blue';

    let hintFlashIdx = -1;
    let hintFlashOn = false;
    if (state.hintFlash && state.hints) {
      const hf = state.hintFlash;
      const cycle = (hf.elapsed / hf.duration) * HINT_FLASH_COUNT;
      hintFlashIdx = hf.letterIndex;
      hintFlashOn = (cycle % 1) < 0.55;
    }

    ctx.save();
    ctx.translate(px, py);

    for (let i = 0; i < state.letters.length; i++) {
      const l = state.letters[i];
      const rect = buildingRect(l.col, l.row);
      const isNext = !l.claimed && i === nextIdx && state.phase !== 'complete';
      const showGuide = isNext && state.hints;
      const pad = 1.6;
      const lx = rect.x + pad;
      const ly = rect.y + pad;
      const lsize = BUILDING_SIZE - pad * 2;

      // White hint flash on the expected next yellow block after an out-of-order loop
      if (!l.claimed && i === hintFlashIdx && hintFlashOn) {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(rect.x - 0.7, rect.y - 0.7, rect.w + 1.4, rect.h + 1.4);
        ctx.restore();
      } else if (showGuide) {
        // Subtle guide highlight on the next letter in sequence (hinted early levels only)
        ctx.save();
        ctx.strokeStyle = state.paintColor;
        ctx.globalAlpha = 0.55 + 0.45 * pulse;
        ctx.lineWidth = 1.15;
        ctx.strokeRect(rect.x - 0.6, rect.y - 0.6, rect.w + 1.2, rect.h + 1.2);
        ctx.restore();
      }

      if (l.claimed) {
        // Pleasing bottom-to-top fill reveal + subtle pop scale
        const t = l.revealProgress;
        const ease = 1 - Math.pow(1 - t, 3);
        const pop = 1 + Math.sin(Math.min(1, t) * Math.PI) * 0.12;

        if (darkBacking) {
          ctx.save();
          ctx.fillStyle = '#181400';
          ctx.globalAlpha = ease * 0.92;
          ctx.fillRect(rect.x + 0.6, rect.y + 0.6, rect.w - 1.2, rect.h - 1.2);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(rect.cx, rect.cy);
        ctx.scale(pop, pop);
        ctx.translate(-rect.cx, -rect.cy);

        // Clip bottom-to-top during reveal
        ctx.save();
        const clipH = rect.h * ease;
        ctx.beginPath();
        ctx.rect(rect.x - 2, rect.y + rect.h - clipH, rect.w + 4, clipH + 2);
        ctx.clip();

        traceLetterPath(ctx, l.char, lx, ly, lsize);
        ctx.fillStyle = state.paintColor;
        ctx.fill('evenodd');
        ctx.restore();

        // Crisp dark vector outline around the filled letter
        traceLetterPath(ctx, l.char, lx, ly, lsize);
        ctx.strokeStyle = '#160A24';
        ctx.lineWidth = 0.85;
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.restore();
      } else {
        // Unclaimed: crisp outlined vector letter (transparent inside so yellow or flashing white roof shows through)
        traceLetterPath(ctx, l.char, lx, ly, lsize);
        ctx.strokeStyle = (showGuide || (i === hintFlashIdx && hintFlashOn)) ? '#160A24' : 'rgba(22, 10, 36, 0.85)';
        ctx.lineWidth = (showGuide || (i === hintFlashIdx && hintFlashOn)) ? 1.05 : 0.85;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Subtle inner tint stroke using the paint color when it's the active next letter on hinted levels
        if (showGuide && !(i === hintFlashIdx && hintFlashOn)) {
          ctx.save();
          traceLetterPath(ctx, l.char, lx, ly, lsize);
          ctx.strokeStyle = state.paintColor;
          ctx.globalAlpha = 0.35 + 0.35 * pulse;
          ctx.lineWidth = 0.45;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();

    // 5. StarBuggy car (interpolated for silky 60/120 Hz motion, rotated to current heading)
    const car = state.car;
    const ix = car.prevX + (car.x - car.prevX) * alpha;
    const iy = car.prevY + (car.y - car.prevY) * alpha;
    const sprite = carSprites[car.wheelFrame % carSprites.length];
    if (sprite) {
      ctx.save();
      ctx.translate(px + ix, py + iy);
      ctx.rotate(DIR_ANGLE[car.dir] ?? 0);
      ctx.drawImage(sprite, -CAR_SIZE * 0.5, -CAR_SIZE * 0.5, CAR_SIZE, CAR_SIZE);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHeader(ctx, state, maze) {
    const yMid = maze.headerHeight * 0.58;
    const leftX = maze.playfieldX + 1.5;
    const rightX = maze.playfieldX + maze.innerSize - 1.5;
    const centerX = maze.worldWidth * 0.5;

    ctx.save();
    ctx.textBaseline = 'middle';

    // Left: Level badge + word progress letters (claimed letters lit up in paintColor)
    ctx.textAlign = 'left';
    const lvlLabel = `L${state.level}`;
    ctx.font = '700 5.4px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fillText(lvlLabel, leftX, yMid);
    const lvlW = ctx.measureText(lvlLabel).width;

    ctx.font = '700 6.2px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    let curX = leftX + lvlW + 4.0;
    for (let i = 0; i < state.letters.length; i++) {
      const l = state.letters[i];
      ctx.fillStyle = l.claimed ? state.paintColor : 'rgba(255,255,255,0.34)';
      ctx.fillText(l.char, curX, yMid);
      curX += 5.4;
    }

    // Center: Optional Countdown Timer (ONLY when TIMER_ON / ?timer=1)
    if (state.timerOn) {
      const low = state.remainingTime <= 10;
      ctx.font = '700 7.2px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = low ? '#FF3B30' : '#FFFFFF';
      ctx.fillText(formatTime(state.remainingTime), centerX, yMid);
    }

    // Right: Elapsed time & count
    ctx.font = '600 5.8px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const rightText = state.timerOn
      ? `${state.claimedCount}/${state.letters.length}`
      : `${state.claimedCount}/${state.letters.length}  ${formatTime(state.elapsedTime)}`;
    ctx.fillText(rightText, rightX, yMid);

    ctx.restore();
  }

  return { resize, render };
}
