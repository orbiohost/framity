/*
 * Code scenes on the timeline (clip.kind 'code'): gives the compositor the picture of a clip at a
 * moment, from the scene's own runtime (runtime.js). Drawing happens elsewhere and takes a moment, so
 * the preview shows the last picture until the right one is there; exports wait for it.
 *
 *   clip.code = { src, fields: [{ id, type: 'text' | 'color' | 'number' | 'font', label, value }],
 *                 media: [{ name, id, in }], len, words, beats, font }
 */
import { sceneFonts, sceneFrame } from '@framity/shared/studio/codeScene';
import { getImage } from '../../media';
import { frameSize, sourceTimeAt } from '../../model';
import { fontFiles } from '../fontVariants';
import { NearFrames } from '../nearFrames';
import { perfProfile } from '../perf';
import { Runtime } from './runtime';

const KEEP = 10; // pictures kept per scene
const scenes = new Map(); // clip id -> Scene, the one used longest ago first
const states = new Map(); // clip id -> { error, line, ms }
const listeners = new Set();

/** What went wrong in a scene, or how long a frame takes: { error, line, ms } (for the inspector). */
export const codeState = (id) => states.get(id) || null;
export const onCodeState = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const setState = (id, s) => {
  const old = states.get(id);
  if (old && old.error === s.error && old.line === s.line && s.error) return;
  states.set(id, s);
  if (!old || old.error !== s.error) for (const fn of listeners) fn();
};

const most = () => (perfProfile().mobile ? 2 : 5);
let videos = null;
const near = () => (videos ||= new NearFrames(perfProfile().mobile ? 960 : 1920));

const valuesOf = (code) => Object.fromEntries((code.fields || []).map((f) => [f.id, f.value]));
/** Which files the scene is made with. When it changes, the scene starts over. */
const keyOf = (code, W, H) => JSON.stringify([code.src, W, H, (code.media || []).map((m) => [m.name, m.id])]);

export class Scene {
  constructor(code, size, media) {
    this.code = code;
    this.cache = new Map(); // key -> ImageBitmap
    this.jobs = new Map();
    this.fontText = new Map();
    this.runtime = new Runtime(code.src, { ...size, dur: code.len || 5, fields: valuesOf(code) });
    this.size = size;
    this.films = (code.media || []).filter((m) => media?.find((x) => x.id === m.id)?.type === 'video');
    this.lengths = new Map((media || []).map((m) => [m.id, m.duration]));
    this.ready = this.prepare((code.media || []).filter((m) => !this.films.includes(m)));
    this.ready.catch(() => {});
  }

  async prepare(stills) {
    const [pics] = await Promise.all([
      Promise.all(stills.map(async (m) => {
        const img = await getImage(m.id).catch(() => null);
        return img && [m.name, await createImageBitmap(img)];
      })),
      this.fonts(this.code),
      this.runtime.ready,
    ]);
    const have = pics.filter(Boolean);
    if (have.length) await this.runtime.pics(Object.fromEntries(have));
  }

  /** The fonts the scene writes with, for the letters it shows. */
  async fonts(code) {
    const { families, text } = sceneFonts(code);
    const want = families.filter((f) => ![...text].every((ch) => (this.fontText.get(f) || '').includes(ch)));
    if (!want.length) return;
    for (const f of want) this.fontText.set(f, (this.fontText.get(f) || '') + text);
    const files = (await Promise.all(want.map((f) => fontFiles(f, text).catch(() => [])))).flat();
    await this.runtime.fonts(files);
  }

  /** The frames of the user's videos at t: { name: ImageBitmap } */
  async filmsAt(t) {
    const out = {};
    for (const m of this.films) {
      const len = this.lengths.get(m.id) || 1e9, at = Math.min(len - 0.02, (m.in || 0) + t);
      let got = near().get(m.id, Math.max(0, at));
      if (got.wait) {
        await got.wait;
        got = near().get(m.id, Math.max(0, at));
      }
      if (got.frame) out[m.name] = await createImageBitmap(got.frame);
    }
    return out;
  }

  async draw(frame) {
    await this.ready;
    const pics = this.films.length ? await this.filmsAt(frame.t) : null;
    return this.runtime.draw({ ...frame, ...this.size, ...(pics && Object.keys(pics).length ? { pics } : {}) });
  }

  close() {
    this.closed = true;
    this.runtime.close();
    for (const p of this.cache.values()) p.close();
    this.cache.clear();
  }
}

function sceneOf(clip, doc) {
  const full = frameSize(doc.settings), size = sceneFrame(full.width, full.height), key = keyOf(clip.code, size.W, size.H);
  let s = scenes.get(clip.id);
  if (s && s.key !== key) {
    // (the old picture stays until the new code has drawn one)
    if (s.last) s.last = null;
    s.close();
    scenes.delete(clip.id);
    states.delete(clip.id);
    s = null;
  }
  if (!s) {
    s = new Scene(clip.code, size, doc.media);
    s.key = key;
  }
  scenes.delete(clip.id);
  scenes.set(clip.id, s);
  for (const [id, old] of scenes) {
    if (scenes.size <= most()) break;
    if (id === clip.id || old.jobs.size) continue;
    old.close();
    scenes.delete(id);
  }
  return s;
}

/**
 * The picture of a code clip at clip-local time, or null. live: the preview is playing (nothing waits:
 * the last picture shows until the next is there). What isn't drawn yet goes into `pending`.
 */
export function codeFrame(clip, local, w, h, doc, { pending, live } = {}) {
  const code = clip.code;
  if (!code?.src || typeof document === 'undefined') return null;
  const s = sceneOf(clip, doc), fps = doc.settings?.fps || 30, dur = Math.max(0.1, code.len || clip.duration * (clip.speed || 1));
  if (s.failed) return null;
  const values = valuesOf(code), look = JSON.stringify([w, h, dur, values, code.font, code.words?.length, code.beats?.length]);
  const n = Math.max(0, Math.min(Math.floor(dur * fps), Math.floor(sourceTimeAt(clip, Math.max(0, local)) * fps + 1e-3)));
  const key = (i) => `${i}|${look}`;
  const ask = (i) => {
    const k = key(i);
    if (s.cache.has(k) || s.jobs.has(k)) return s.jobs.get(k);
    const job = s.fonts({ ...code }).then(() => s.draw({ t: i / fps, w, h, dur, fields: values, font: code.font, words: code.words, beats: code.beats })).then((r) => {
      if (s.closed) return r.pic.close();
      s.cache.set(k, r.pic);
      s.last = r.pic;
      setState(clip.id, { error: null, ms: r.ms });
      for (const [old, pic] of s.cache) {
        if (s.cache.size <= KEEP) break;
        if (pic === s.shown || pic === s.last) continue;
        s.cache.delete(old);
        pic.close();
      }
    }).catch((e) => {
      if (s.closed) return;
      s.failed = true;
      setState(clip.id, { error: e.message, line: e.line });
      console.warn(`[studio] code scene "${clip.name || clip.id}":`, e.message, e.line ? `(line ${e.line})` : '');
    }).finally(() => s.jobs.delete(k));
    s.jobs.set(k, job);
    return job;
  };
  const step = Math.max(1, Math.round(clip.speed || 1)) * (clip.reverse ? -1 : 1), end = Math.floor(dur * fps);
  const pic = s.cache.get(key(n));
  if (!pic && !(live && s.jobs.size > 2)) {
    const job = ask(n);
    if (job) pending?.push(job);
  } else if (!pic) pending?.push(...s.jobs.values());
  // the next ones, so they are there in time
  if (live !== false) for (let i = 1; i <= 2 && s.jobs.size < 3; i++) if (n + i * step >= 0 && n + i * step <= end) ask(n + i * step);
  s.shown = pic || (s.last && [...s.cache.values()].includes(s.last) ? s.last : null);
  return s.shown;
}

/** Start a scene over (after a mistake that may have been the device's). */
export const retryCode = (id) => {
  scenes.get(id)?.close();
  scenes.delete(id);
  states.delete(id);
  for (const fn of listeners) fn();
};
