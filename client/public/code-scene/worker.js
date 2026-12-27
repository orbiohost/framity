/* Runs after kit.js in the sandboxed worker: takes the scene's code, draws the moments it is asked for. */
/* eslint-disable */
const SCENE = { W: 1920, H: 1080, k: 1, dur: 5, pics: {}, beats: [], words: [], font: 'Inter', info: null, fails: null, canvas: null };
let made = null, code = '', loose = false, given = '', port = null, seed = 1, main = null;
{ // the same moment must always give the same picture: chance and the clock come from it
  const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; let now = 0;
  Math.random = R; Date.now = () => now; performance.now = () => now; SCENE.start = (t) => { seed = 1 + Math.round(t * 1000) * 48271 % 2147483646; now = t * 1000; };
  for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker', 'BroadcastChannel', 'setInterval', 'requestAnimationFrame']) { try { Object.defineProperty(self, k, { value: undefined }); } catch {} }
}
const clock = Performance.prototype.now.bind(performance);
const lineOf = (err) => { const m = /<anonymous>:(\d+):\d+\)?/.exec(String(err && err.stack || '')); return m ? Math.max(1, Number(m[1]) - 2) : null; };
const failed = (id, err) => port.postMessage({ type: 'fail', id, text: String(err && err.message || err).slice(0, 500), line: lineOf(err) });
function take(code) {
  const own = /(^|[\s;])(async\s+)?function\s+draw\s*\(|(const|let|var)\s+draw\s*=/.test(code);
  const src = own ? `${code}\n;return draw;` : `return function draw(ctx, t, s) { const { W, H, f } = s;\n${code}\n};`;
  // (a body on its own starts one line later)
  return new Function(own ? src : src.replace('{ const { W, H, f } = s;\n', '{ const { W, H, f } = s; '))();
}
/** Many a scene uses s, f, W, H or t outside of draw: there they are the ones of this frame. */
const share = (s, t, ctx) => { for (const [k, v] of Object.entries({ s, f: s.f, W: s.W, H: s.H, dur: s.dur, t, ctx })) self[k] = v; };
async function on(m) {
  if (m.type === 'init') {
    try {
      Object.assign(SCENE, { W: m.W, H: m.H }); SCENE.start(0);
      if (m.three) { (0, eval)(m.three); }
      code = m.code; given = JSON.stringify(m.fields || {});
      loose = /^(const|let|var)\b[^\n]*\b(s\.f|f\.[a-zA-Z])/m.test(code); // (colours read once, outside of draw: read again when they change)
      share({ W: m.W, H: m.H, dur: m.dur || 5, f: { ...m.fields }, media: [], beats: [], words: [] }, 0, null);
      made = take(code);
      if (typeof made !== 'function') throw new Error('The code has no function draw(ctx, t, s)');
      port.postMessage({ type: 'ready' });
    } catch (err) { made = null; failed(0, err); }
  } else if (m.type === 'fonts') {
    await Promise.all(m.fonts.map(async (f) => { try { const face = new FontFace(f.family, f.data, { weight: f.weight || 'normal', style: f.style || 'normal', ...(f.range ? { unicodeRange: f.range } : {}) }); await face.load(); self.fonts.add(face); } catch {} }));
    port.postMessage({ type: 'fonts', id: m.id });
  } else if (m.type === 'pics') {
    for (const [k, v] of Object.entries(m.pics)) { SCENE.pics[k]?.close?.(); SCENE.pics[k] = v; }
  } else if (m.type === 'frame') {
    if (!made) return failed(m.id, new Error('The code did not start'));
    const t0 = clock();
    try {
      if (m.pics) for (const [k, v] of Object.entries(m.pics)) { SCENE.pics[k]?.close?.(); SCENE.pics[k] = v; }
      Object.assign(SCENE, { W: m.W, H: m.H, k: m.w / m.W, dur: m.dur, beats: m.beats || [], words: m.words || [], font: m.font || 'Inter', info: m.info ? [] : null, fails: m.info ? [] : null });
      if (!main || main.width !== m.w || main.height !== m.h) main = new OffscreenCanvas(m.w, m.h);
      const ctx = main.getContext('2d'); SCENE.canvas = main; ctx.reset ? ctx.reset() : (main.width = m.w);
      ctx.setTransform(m.w / m.W, 0, 0, m.h / m.H, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      SCENE.start(m.t);
      const s = { W: m.W, H: m.H, dur: m.dur, f: { ...m.fields }, media: Object.keys(SCENE.pics), beats: SCENE.beats, words: SCENE.words };
      share(s, m.t, ctx);
      if (loose) { const now = JSON.stringify(m.fields || {}); if (now !== given) { made = take(code); given = now; } }
      made(ctx, m.t, s);
      const pic = main.transferToImageBitmap();
      port.postMessage({ type: 'frame', id: m.id, pic, ms: clock() - t0, ...(SCENE.info ? { texts: SCENE.info.slice(0, 60), fails: SCENE.fails.slice(0, 12) } : {}) }, [pic]);
    } catch (err) { failed(m.id, err); }
  }
}
self.onmessage = (e) => { if (e.ports[0]) { port = e.ports[0]; port.onmessage = (x) => on(x.data); port.postMessage({ type: 'here' }); } };
