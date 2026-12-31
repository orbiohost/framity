'use client';

/*
 * Thumbnails for the effects library: each effect, filter and overlay is rendered by the real
 * engine (the same shader and 2D passes the preview and export use) on a small copy of the
 * current preview frame, or on a sample scene when the timeline is empty.
 *
 * Tiles ask with requestThumb(): one thumbnail is drawn per idle moment, cached by item and base
 * frame. A hovered tile animates by calling renderThumb() itself.
 */
import { createFx, effectiveColor, getFx } from '../engine/gl';
import { createGfxEngine, gfxEngine } from '../engine/gfx/engine';
import { GFX_BY_TYPE, isPictureFx, makeEffect } from '../engine/gfx/effects';
import { drawLensFlare, drawOverlay } from '../engine/draw';
import { getPlayer } from '../engine/player';
import { perfProfile } from '../engine/perf';
import { useStudio } from '../store';
import { effectLookOf } from '@framity/shared/studio/effectLooks';
import { applyLook } from '../advanced/presets';
import { DEFAULT_COLOR, makeClip, valueAt } from '../model';
import { GL_EFFECTS, effectDefaults } from '../engine/catalog';

export const THUMB_W = 160;
export const THUMB_H = 90;

// a WebGL context of its own, so thumbnails never disturb the preview's. Phones share the preview's:
// another context costs memory, and every shader would have to be built twice
let thumbFx;
const phone = () => perfProfile().mobile;
const fx = () => phone() ? getFx() : (thumbFx === undefined ? (thumbFx = createFx()) : thumbFx);

const NEUTRAL = effectiveColor(DEFAULT_COLOR);

function sampleScene() {
  const c = document.createElement('canvas');
  c.width = THUMB_W;
  c.height = THUMB_H;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, THUMB_H * 0.7);
  sky.addColorStop(0, '#3a6fd8');
  sky.addColorStop(0.6, '#f4a259');
  sky.addColorStop(1, '#f6d186');
  g.fillStyle = sky;
  g.fillRect(0, 0, THUMB_W, THUMB_H);
  // sun
  const sun = g.createRadialGradient(THUMB_W * 0.68, THUMB_H * 0.52, 2, THUMB_W * 0.68, THUMB_H * 0.52, 26);
  sun.addColorStop(0, '#fffbe6');
  sun.addColorStop(0.35, '#ffd36b');
  sun.addColorStop(1, 'rgba(255, 180, 80, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, THUMB_W, THUMB_H);
  // hills
  const hill = (y, amp, color, phase) => {
    g.beginPath();
    g.moveTo(0, THUMB_H);
    for (let x = 0; x <= THUMB_W; x += 4) g.lineTo(x, y + Math.sin(x / 26 + phase) * amp + Math.sin(x / 9 + phase) * amp * 0.25);
    g.lineTo(THUMB_W, THUMB_H);
    g.fillStyle = color;
    g.fill();
  };
  hill(THUMB_H * 0.66, 7, '#5b4a7a', 0.5);
  hill(THUMB_H * 0.76, 6, '#2f6b4f', 2.1);
  hill(THUMB_H * 0.88, 4, '#1d3d2c', 4);
  return c;
}

let base = null;
let baseIsSample = true;
const listeners = new Set();

/** Grab the current preview frame (cover-cropped to 16:9), or the sample scene if it's blank. */
export function captureBase() {
  const c = document.createElement('canvas');
  c.width = THUMB_W;
  c.height = THUMB_H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const src = getPlayer()?.canvas;
  let ok = false;
  if (src?.width && src.height) {
    const k = Math.max(THUMB_W / src.width, THUMB_H / src.height);
    const w = src.width * k, h = src.height * k;
    try {
      g.drawImage(src, (THUMB_W - w) / 2, (THUMB_H - h) / 2, w, h);
      // an empty timeline draws a black frame: use the sample scene then
      const px = g.getImageData(0, 0, THUMB_W, THUMB_H).data;
      let lit = 0;
      for (let i = 0; i < px.length; i += 4 * 37) if (px[i] + px[i + 1] + px[i + 2] > 60) lit++;
      ok = lit > 20;
    } catch {
      ok = false;
    }
  }
  base = ok ? c : sampleScene();
  baseIsSample = !ok;
  // every cached thumbnail showed the old frame
  cache.clear();
  queue.length = 0;
  listeners.forEach((fn) => fn());
  return baseIsSample;
}

export const usingSample = () => baseIsSample;
export function onBaseChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Draw one preview: kind is 'effect' | 'gfx' | 'look' | 'filter' | 'overlay'; t is the animation time.
 * Returns false when the effect's shaders are still being built (phones): ask again in a moment.
 */
export function renderThumb(ctx, kind, id, t) {
  if (!base) captureBase();
  const W = THUMB_W, H = THUMB_H;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  let done = true;
  const p = fx();
  if (kind === 'filter') {
    if (p) ctx.drawImage(p.process(base, W, H, { color: effectiveColor({ ...DEFAULT_COLOR, filter: id, filterIntensity: 1 }), effects: {}, time: t }), 0, 0);
    else ctx.drawImage(base, 0, 0);
  } else if (kind === 'gfx') {
    done = drawGfx(ctx, id, t) !== false;
  } else if (kind === 'look') {
    done = drawLook(ctx, id, t) !== false;
  } else if (kind === 'overlay') {
    ctx.drawImage(base, 0, 0);
    drawOverlay(ctx, id, t, W, H);
  } else if (GL_EFFECTS.has(id)) {
    const { params, intensity } = effectDefaults(id);
    if (p) ctx.drawImage(p.process(base, W, H, { color: NEUTRAL, effects: { [id]: { intensity: id === 'vignette' ? 0.9 : Math.max(0.75, intensity), params, gl: true } }, time: t }), 0, 0);
    else ctx.drawImage(base, 0, 0);
  } else if (id === 'blur') {
    ctx.filter = 'blur(3px)';
    ctx.drawImage(base, -6, -4, W + 12, H + 8);
  } else if (id === 'shake') {
    const dx = Math.sin(t * 38) * 4 + Math.sin(t * 17) * 2;
    const dy = Math.cos(t * 31) * 3;
    ctx.drawImage(base, -10 + dx, -6 + dy, W + 20, H + 12);
  } else if (id === 'glow') {
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 3);
    ctx.filter = 'blur(6px) brightness(1.25)';
    ctx.drawImage(base, 0, 0);
  } else if (id === 'lensFlare') {
    ctx.drawImage(base, 0, 0);
    drawLensFlare(ctx, W * (0.3 + 0.08 * Math.sin(t * 1.4)), H * 0.3, W, H, 0.9, t);
  } else {
    ctx.drawImage(base, 0, 0);
  }
  ctx.restore();
  return done;
}

// Advanced effects run on an engine of their own (the preview's keeps its frame size)
let thumbGfx;
function drawGfx(ctx, type, t) {
  const def = GFX_BY_TYPE[type];
  if (!phone()) thumbGfx ||= createGfxEngine();
  // (Echo and Posterize Time look at other moments: nothing to show on one picture)
  const engine = isPictureFx(def) && (phone() ? gfxEngine() : thumbGfx());
  if (!engine) return ctx.drawImage(base, 0, 0);
  try {
    if (def.draw) {
      ctx.drawImage(base, 0, 0);
      def.draw(ctx, { ...makeEffect(type).params }, { time: t, unit: THUMB_H / 1080, depth: 8 });
      return;
    }
    if (phone() && !engine.ready(def)) return false;
    const out = engine.run(base, [{ def, values: { ...makeEffect(type).params } }], { time: t, unit: THUMB_H / 1080, depth: 8 });
    ctx.drawImage(out, 0, 0, THUMB_W, THUMB_H);
  } catch {
    ctx.drawImage(base, 0, 0);
  }
}

// looks made for cut-out things (words, stickers, shapes) are shown on a word
const ON_WORDS = new Set(['Text fills', 'Outline & shadow']);
let word;
function wordPicture() {
  if (word) return word;
  word = document.createElement('canvas');
  word.width = THUMB_W;
  word.height = THUMB_H;
  const g = word.getContext('2d');
  g.font = '900 54px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ff9d5c';
  g.fillText('Abc', THUMB_W / 2, THUMB_H / 2 + 3);
  return word;
}

// a look as a clip, so its expressions are worked out as on the timeline
const lookClips = new Map();
function lookClip(id) {
  if (!lookClips.has(id)) {
    const clip = makeClip('image', { start: 0, duration: 600 });
    applyLook({ clips: [clip] }, [clip.id], effectLookOf(id), { width: 1920, height: 1080 });
    lookClips.set(id, clip);
  }
  return lookClips.get(id);
}

function drawLook(ctx, id, t) {
  const look = effectLookOf(id), words = look && ON_WORDS.has(look.cat);
  if (words) {
    ctx.fillStyle = '#4a5263';
    ctx.fillRect(0, 0, THUMB_W, THUMB_H);
  }
  const still = words ? wordPicture() : base;
  if (!phone()) thumbGfx ||= createGfxEngine();
  const engine = look && (phone() ? gfxEngine() : thumbGfx());
  if (!engine) return ctx.drawImage(still, 0, 0);
  const clip = lookClip(id), info = { time: t, unit: THUMB_H / 1080, depth: 8 };
  // effects that look at other moments (echo, stop motion) have nothing to show on one picture
  const stack = (clip.gfx || []).map((e) => ({ e, def: GFX_BY_TYPE[e.type] })).filter(({ def }) => def && (def.draw || def.passes || def.mesh) && !def.time && !def.near);
  if (phone() && stack.some(({ def }) => !def.draw && !engine.ready(def))) return false;
  let cur = still;
  try {
    for (const { e, def } of stack) {
      const values = Object.fromEntries(Object.entries(e.params).map(([k, v]) => [k, typeof v === 'number' ? valueAt(clip, `gfx.${e.id}.${k}`, t) : v]));
      const next = document.createElement('canvas');
      next.width = THUMB_W;
      next.height = THUMB_H;
      const g = next.getContext('2d');
      g.drawImage(def.draw ? cur : engine.run(cur, [{ def, values }], info), 0, 0, THUMB_W, THUMB_H);
      if (def.draw) def.draw(g, values, info);
      cur = next;
    }
    ctx.drawImage(cur, 0, 0);
  } catch {
    ctx.drawImage(still, 0, 0);
  }
  return true;
}

/* ---- one thumbnail per idle moment -------------------------------------------------------- */

const cache = new Map(); // `${kind}:${id}` -> canvas, for the current base frame
const queue = [];
let scheduled = false;
const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 30));

// phones: the preview goes first (playing, or a heavy frame still on the GPU)
const previewBusy = () => phone() && (useStudio.getState().playing || getPlayer()?.guard.busy);

function pump() {
  scheduled = false;
  if (previewBusy()) return schedule(250);
  let job;
  while ((job = queue.shift()) && job.cancelled);
  if (!job) return;
  const key = `${job.kind}:${job.id}`;
  let img = cache.get(key);
  if (!img) {
    img = document.createElement('canvas');
    img.width = THUMB_W;
    img.height = THUMB_H;
    if (renderThumb(img.getContext('2d'), job.kind, job.id, 0.6) === false) {
      queue.unshift(job);
      return schedule(80);
    }
    cache.set(key, img);
  }
  job.done(img);
  if (queue.length) schedule();
}
function schedule(wait = 0) {
  if (scheduled) return;
  scheduled = true;
  if (wait) setTimeout(pump, wait);
  else idle(pump);
}

/** The still thumbnail of an item: `done(canvas)` now if cached, else when drawn. Returns cancel(). */
export function requestThumb(kind, id, done) {
  const hit = cache.get(`${kind}:${id}`);
  if (hit) {
    done(hit);
    return () => {};
  }
  const job = { kind, id, done, cancelled: false };
  queue.push(job);
  schedule();
  return () => (job.cancelled = true);
}
