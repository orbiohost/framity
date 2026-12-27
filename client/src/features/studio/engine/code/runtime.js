/*
 * Runs one code scene: an animation written as code by an AI (or a person). The code is a stranger's,
 * so it never touches the page: it runs in a worker inside a sandboxed iframe of its own origin with no
 * network (like advanced/scripting.js), draws on a canvas there, and only finished pictures come back.
 * Code that never ends can't freeze anything: after a while without an answer it is thrown away.
 */
const POLICY = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:";
const START_MS = 12_000, FRAME_MS = 12_000;

let parts = null;
const text = async (name) => {
  const r = await fetch(`/code-scene/${name}.js`);
  if (!r.ok) throw new Error('The drawing kit could not be loaded');
  return r.text();
};
const kit = () => (parts ||= Promise.all([text('kit'), text('worker')]).then((p) => p.join('\n')).catch((e) => { parts = null; throw e; }));
let three = null;
const threeText = () => (three ||= text('three').catch((e) => { three = null; throw e; }));

/** Does the code use the 3D library? (large: only sent when it does) */
export const uses3D = (src) => /\bTHREE\b|\bworld\s*\(/.test(src);

/* eslint-disable no-useless-escape -- the escaped closing script tag is deliberate */
const page = (worker) => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>
const w = new Worker(URL.createObjectURL(new Blob([${JSON.stringify(worker).replace(/</g, '\\u003c')}], { type: 'text/javascript' })));
w.onerror = (e) => parent.postMessage({ type: 'broken', text: e.message || 'The kit did not start' }, '*');
addEventListener('message', (e) => { if (e.source === parent && e.ports[0]) w.postMessage(0, [e.ports[0]]); });
parent.postMessage({ type: 'open' }, '*');
<\/script>`;
/* eslint-enable no-useless-escape */

export class SceneError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line || null;
  }
}

export class Runtime {
  constructor(src, size) {
    this.src = src;
    this.size = size; // { W, H, dur, fields } the frame the code draws in, and what it starts with
    this.jobs = new Map(); // id -> { resolve, reject, timer }
    this.seq = 0;
    this.has = new Set(); // pictures it was given
    this.ready = this.start();
    this.ready.catch(() => {});
  }

  async start() {
    const [worker, lib] = await Promise.all([kit(), uses3D(this.src) ? threeText() : null]);
    if (this.dead) throw new SceneError('Stopped');
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0;visibility:hidden;pointer-events:none';
    frame.srcdoc = page(worker);
    this.frame = frame;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new SceneError('The scene did not start')), START_MS);
      this.stopWaiting = () => { clearTimeout(timer); reject(new SceneError('Stopped')); };
      this.listen = (e) => {
        if (e.source !== frame.contentWindow) return;
        if (e.data?.type === 'broken') { clearTimeout(timer); return reject(new SceneError(e.data.text)); }
        if (e.data?.type !== 'open' || this.port) return;
        const ch = new MessageChannel();
        this.port = ch.port1;
        this.port.onmessage = (m) => {
          const d = m.data;
          if (d.type === 'here') this.port.postMessage({ type: 'init', code: this.src, three: lib, ...this.size });
          else if (d.type === 'ready') { clearTimeout(timer); resolve(); }
          else if (d.type === 'fail' && !d.id) { clearTimeout(timer); reject(new SceneError(d.text, d.line)); }
          else this.answer(d);
        };
        frame.contentWindow.postMessage(0, '*', [ch.port2]);
      };
      window.addEventListener('message', this.listen);
      document.body.appendChild(frame);
    });
  }

  answer(d) {
    const job = this.jobs.get(d.id);
    if (!job) return d.pic?.close();
    this.jobs.delete(d.id);
    clearTimeout(job.timer);
    if (d.type === 'fail') job.reject(new SceneError(d.text, d.line));
    else job.resolve(d);
  }

  ask(message, transfer) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.jobs.delete(id);
        reject(new SceneError('A frame took too long to draw: the code is too heavy or never ends'));
        this.close();
      }, FRAME_MS);
      this.jobs.set(id, { resolve, reject, timer });
      this.port.postMessage({ ...message, id }, transfer || []);
    });
  }

  /** fonts: [{ family, data, weight, style, range }] */
  async fonts(list) {
    await this.ready;
    if (list.length) await this.ask({ type: 'fonts', fonts: list });
  }

  /** Give it pictures: { name: ImageBitmap }, which are then its own. */
  async pics(pics) {
    await this.ready;
    this.port.postMessage({ type: 'pics', pics }, Object.values(pics));
    for (const k of Object.keys(pics)) this.has.add(k);
  }

  /** One moment: { pic: ImageBitmap, ms, texts } */
  async draw({ pics, ...frame }) {
    await this.ready;
    if (this.dead) throw new SceneError('Stopped');
    return this.ask({ type: 'frame', ...frame, ...(pics ? { pics } : {}) }, pics ? Object.values(pics) : []);
  }

  close() {
    if (this.dead) return;
    this.dead = true;
    this.stopWaiting?.();
    window.removeEventListener('message', this.listen);
    this.port?.close();
    this.frame?.remove(); // (the worker goes with it)
    for (const j of this.jobs.values()) { clearTimeout(j.timer); j.reject(new SceneError('Stopped')); }
    this.jobs.clear();
  }
}
