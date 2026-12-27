/*
 * Tries code scenes out for the AI that wrote them: does the code run, how long does a frame take, is
 * anything cut off, empty or frozen, and what does it look like (a strip of moments)? Drawn by the
 * scene's own sandboxed runtime, nothing is put into the project.
 */
import { cleanScene, sceneFrame } from '@framity/shared/studio/codeScene';
import { Scene } from '../engine/code/host';

const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const N = 32;

/** The picture as 32 x 32 brightness values. */
function lumaOf(pic) {
  const c = makeCanvas(N, N).getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(pic, 0, 0, N, N);
  const { data } = c.getImageData(0, 0, N, N), out = [];
  for (let i = 0; i < data.length; i += 4) out.push(((0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * data[i + 3]) / 255);
  return out;
}
/** How much of the picture has something in it: 0..1 (small squares that differ from their neighbours). */
const detail = (l) => l.filter((v, i) => (i % N && Math.abs(v - l[i - 1]) > 7) || (i >= N && Math.abs(v - l[i - N]) > 7)).length / l.length;
const change = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
const over = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

async function testOne({ code: raw, duration }, doc, size, moments) {
  const code = cleanScene(raw), F = sceneFrame(size.width, size.height), dur = code.len || duration || 5, fps = doc.settings?.fps || 30;
  const scene = new Scene(code, F, doc.media), out = { ok: true, problems: [] };
  const say = (s) => out.problems.length < 8 && !out.problems.includes(s) && out.problems.push(s);
  // the first moments of a scene and its end count too: that is where code goes wrong
  const times = Array.from({ length: moments }, (_, i) => Math.round(dur * [0.1, 0.28, 0.46, 0.64, 0.82, 0.97][Math.round((i * 5) / Math.max(1, moments - 1))] * fps) / fps);
  const up = F.H > F.W, cw = up ? 230 : 400, ch = Math.round((cw * F.H) / F.W), cols = up ? moments : Math.ceil(moments / 2), sheet = makeCanvas(cols * (cw + 6) - 6, Math.ceil(moments / cols) * (ch + 6) - 6), g = sheet.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const fields = Object.fromEntries(code.fields.map((f) => [f.id, f.value])), ask = { w: F.W, h: F.H, dur, fields, font: code.font, words: code.words, beats: code.beats, info: true };
  const ms = [], lumas = [], broken = new Map(); // layers that failed
  try {
    for (const [i, t] of times.entries()) {
      const f = await scene.draw({ ...ask, t });
      g.drawImage(f.pic, (i % cols) * (cw + 6), Math.floor(i / cols) * (ch + 6), cw, ch);
      lumas.push(lumaOf(f.pic));
      f.pic.close();
      if (i) ms.push(f.ms); // (the first one builds its fonts and shaders)
      for (const x of f.fails || []) { broken.set(x.name, x.text); }
      const texts = f.texts || [], at = `at ${t.toFixed(1)} s`;
      for (const x of texts) {
        if (x.x1 < 0 || x.y1 < 0 || x.x0 > F.W || x.y0 > F.H) continue;
        if (x.x0 < -4 || x.y0 < -4 || x.x1 > F.W + 4 || x.y1 > F.H + 4) say(`The words "${x.text}" are cut off by the edge ${at}`);
        else if (x.size < 22) say(`The words "${x.text}" are too small to read ${at}`);
      }
      for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
        const A = texts[a], B = texts[b], small = Math.min((A.x1 - A.x0) * (A.y1 - A.y0), (B.x1 - B.x0) * (B.y1 - B.y0));
        if (A.text !== B.text && small > 0 && over(A, B) > small * 0.3) say(`The words "${A.text}" and "${B.text}" lie on top of each other ${at}`);
      }
    }
    if (broken.size) out.layers = [...broken].map(([name, text]) => ({ name, text }));
    const empty = lumas.filter((l, i) => i && i < lumas.length - 1 && detail(l) < 0.035).length, still = lumas.slice(1).filter((l, i) => change(l, lumas[i]) < 0.35).length;
    if (empty >= 2) say('Much of the scene is nearly empty: there is too little to see');
    if (still >= 2) say('The picture hardly moves for a long time');
    out.ms = Math.round(ms.sort((a, b) => a - b)[Math.floor(ms.length / 2)] || 0);
    if (out.ms > 90) say(`A frame takes ${out.ms} ms to draw: too heavy for the preview. Fewer shadows, particles and gradients`);
    out.detail = Math.round((lumas.reduce((s, l) => s + detail(l), 0) / lumas.length) * 100) / 100;
  } catch (e) {
    Object.assign(out, { ok: false, error: e.message, ...(e.line ? { line: e.line, near: code.src.split('\n')[e.line - 1]?.trim().slice(0, 160) } : {}) });
  } finally {
    scene.close();
  }
  if (out.ok) out.image = sheet.toDataURL('image/jpeg', 0.8).split(',')[1];
  out.times = times;
  return out;
}

/** scenes: [{ code, duration }]; pictures: false leaves the strips out. */
export async function testCode(doc, { scenes, moments = 6, size, pictures = true }) {
  const { frameSize } = await import('../model');
  const frame = size || frameSize(doc.settings), out = [];
  for (const s of (scenes || []).slice(0, 12)) {
    const r = await testOne(s, doc, frame, Math.max(2, Math.min(6, moments)));
    if (!pictures) delete r.image;
    out.push(r);
  }
  return { scenes: out };
}
