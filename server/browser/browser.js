// Framity website browser: opens public websites and takes pictures of them, for the Website panel in
// the Studio and for AI assistants. Only the API asks for it (POST, JSON):
//
//   /open     { owner, url, size }              opens a page: a view of it (below)
//   /do       { owner, action, x, y, size }     click | back | forward | reload | size -> a view
//   /capture  { owner, what, y, area }          screen | page | area -> { image, type, width, height }
//   /read     { owner, url, size, what, most }  for assistants: opens, reads and pictures in one go, then closes
//   /close    { owner }
//   GET /health
//
// A view: { url, title, status, width, height, screen, image }, the whole page as one JPEG; width and
// height are the page's own pixels.
//
// Anybody may name a website here, so nothing in it is trusted:
//   - every visit gets its own Chromium with an empty profile that is deleted afterwards
//   - its only way out is the proxy below: the public internet, ports 80 and 443, with a limit on how
//     much. The proxy looks the name up and connects to exactly that address, so no website can lead
//     into the private network (nor "localhost", nor the cloud's own addresses)
//   - no typing, no uploads, no downloads, no permissions, one window: it looks and clicks, so nobody
//     can sign in to anything with it
//   - it is steered through a pipe, not a port, so a page can't reach the controls
//   - in Docker: no secrets, no root, no capabilities, a read-only disk, a network of its own
//
// No packages needed: Node and a Chromium.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { isPublicAddress, lookupPublic } from '../shared/src/publicAddress.js';
import { jumpTo, onNewPage, readPage, tidy, wakeUp } from './page.js';

const env = process.env;
const PORT = env.BROWSER_PORT === undefined ? 8788 : Number(env.BROWSER_PORT);
const HOST = env.BROWSER_HOST || '127.0.0.1';
const MAX_VISITS = Math.max(1, Number(env.BROWSER_SESSIONS) || 2);
const IDLE_MS = 90_000;
const MAX_LIFE_MS = 15 * 60_000;
const MAX_BYTES = 250 * 1024 * 1024; // of one visit
const MAX_CONNECTIONS = 120;
const LOAD_MS = 20_000;
const CALL_MS = 25_000;
const MAX_HEIGHT = 12_000; // of a page; what is below is left out
const MAX_PIXELS_HIGH = 16_000;
// only for the check script: names and ports that are let through although they are private
const TEST_HOST = env.NODE_ENV !== 'production' && env.BROWSER_TEST_HOST ? env.BROWSER_TEST_HOST : '';

const SIZES = {
  computer: { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
};

const chromium = env.CHROMIUM_PATH || [
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].find((f) => fs.existsSync(f));
if (!chromium) {
  console.error('No Chromium found. Install Chromium or Chrome, or set CHROMIUM_PATH.');
  process.exit(1);
}

/** A problem to tell the user: `code` is one of the words the API has a sentence for. */
class Problem extends Error {
  constructor(code, status = 422) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const now = () => Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const visits = new Map(); // owner -> visit
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'framity-browser-')); // the profiles of this service

// ---- the only way out --------------------------------------------------------------------------

const NOT_PUBLIC = new Error('not public'), lookup = lookupPublic(() => NOT_PUBLIC);
/** Connect to a public address, or call back with null (visit.why: the reason). */
function reach(host, port, visit, done) {
  const name = host.replace(/^\[|\]$/g, '');
  const test = TEST_HOST === `${name}:${port}`;
  if (!test && (![80, 443].includes(port) || (net.isIP(name) && !isPublicAddress(name)))) { visit.why = 'refused'; return done(null); }
  if (visit.open.size >= MAX_CONNECTIONS || visit.bytes > MAX_BYTES) return done(null);
  let answered = false;
  const answer = (s) => { if (!answered) { answered = true; done(s); } };
  const up = net.connect({ host: name, port, ...(test || net.isIP(name) ? {} : { lookup }) });
  visit.open.add(up);
  up.setTimeout(30_000, () => up.destroy());
  up.on('data', (part) => { visit.bytes += part.length; if (visit.bytes > MAX_BYTES) up.destroy(); });
  up.once('connect', () => answer(up));
  up.on('error', (err) => { if (!answered) visit.why = err === NOT_PUBLIC ? 'refused' : /ENOTFOUND|EAI_AGAIN|ENODATA/.test(err.code) ? 'noname' : 'down'; answer(null); });
  up.once('close', () => { visit.open.delete(up); answer(null); });
}

function makeProxy(visit) {
  const proxy = http.createServer((req, res) => {
    let url;
    try { url = new URL(req.url); } catch { return res.writeHead(400).end(); }
    if (url.protocol !== 'http:') return res.writeHead(403).end();
    reach(url.hostname, Number(url.port) || 80, visit, (up) => {
      if (!up) return res.writeHead(403).end();
      const headers = { ...req.headers, host: url.host, connection: 'close' };
      delete headers['proxy-connection'];
      delete headers['proxy-authorization'];
      const out = http.request({ createConnection: () => up, method: req.method, path: url.pathname + url.search, headers }, (answer) => {
        res.writeHead(answer.statusCode, answer.headers);
        answer.pipe(res);
        answer.on('error', () => res.destroy());
      });
      out.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
      res.on('close', () => out.destroy());
      req.pipe(out);
    });
  });
  proxy.on('connect', (req, socket, head) => {
    socket.on('error', () => {});
    const m = /^(.+):(\d+)$/.exec(req.url);
    if (!m) return socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    reach(m[1], Number(m[2]), visit, (up) => {
      if (!up) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      if (socket.destroyed) return up.destroy();
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      up.write(head);
      up.pipe(socket).pipe(up);
      socket.on('close', () => up.destroy());
    });
  });
  proxy.on('upgrade', (_req, socket) => socket.destroy());
  proxy.on('clientError', (_err, socket) => socket.destroy());
  return new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(0, '127.0.0.1', () => resolve(proxy));
  });
}

// ---- a browser, steered through a pipe -----------------------------------------------------------

const FLAGS = [
  '--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--window-size=1440,900',
  '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--disable-default-apps', '--disable-breakpad', '--metrics-recording-only',
  '--disable-features=Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider,WebUSB,WebBluetooth,FileSystemAccessAPI',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--disable-dev-shm-usage', '--password-store=basic', '--use-mock-keychain', '--disable-notifications', '--deny-permission-prompts', '--disable-quic',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
  // WebRTC and its own name look-ups would go around the proxy
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
];

/** Chrome's own protocol over file descriptors 3 and 4: messages of JSON that end with a zero byte. */
function steer(child) {
  const [, , , write, read] = child.stdio, waiting = new Map(), listeners = new Set();
  let id = 0, parts = [];
  const fail = () => { for (const w of waiting.values()) w.reject(new Problem('gone', 410)); waiting.clear(); };
  read.on('data', (chunk) => {
    let from = 0, at;
    while ((at = chunk.indexOf(0, from)) >= 0) {
      parts.push(chunk.subarray(from, at));
      from = at + 1;
      const m = JSON.parse(Buffer.concat(parts).toString('utf8'));
      parts = [];
      const w = m.id && waiting.get(m.id);
      if (w) {
        waiting.delete(m.id);
        if (m.error) w.reject(new Error(`${w.method}: ${m.error.message}`)); else w.resolve(m.result);
      } else if (m.method) for (const l of listeners) l(m);
    }
    if (from < chunk.length) parts.push(chunk.subarray(from));
  });
  for (const s of [write, read]) s.on('error', () => {});
  child.once('exit', fail);
  return {
    listen: (l) => listeners.add(l),
    send: (method, params = {}, sessionId, ms = CALL_MS) => new Promise((resolve, reject) => {
      if (child.exitCode !== null || child.signalCode !== null || write.destroyed) return reject(new Problem('gone', 410));
      const n = ++id, timer = setTimeout(() => { waiting.delete(n); reject(new Problem('slow', 504)); }, ms);
      const end = (f) => (v) => { clearTimeout(timer); f(v); };
      waiting.set(n, { method, resolve: end(resolve), reject: end(reject) });
      write.write(`${JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
    }),
  };
}

const webOnly = (url) => /^https?:\/\//i.test(url);

function start(owner) {
  const v = { owner, born: now(), usedAt: now(), busy: 0, bytes: 0, open: new Set(), size: 'computer', status: 0, line: Promise.resolve() };
  visits.set(owner, v); // (its place is taken from now on)
  return (v.ready = launch(v));
}
async function launch(v) {
  try {
    v.profile = fs.mkdtempSync(path.join(ROOT, 'v-'));
    v.proxy = await makeProxy(v);
    v.child = spawn(chromium, [
      ...FLAGS, ...(env.BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
      `--user-data-dir=${v.profile}`, `--proxy-server=http://127.0.0.1:${v.proxy.address().port}`, '--proxy-bypass-list=<-loopback>', 'about:blank',
    ], { stdio: ['ignore', env.BROWSER_DEBUG === '1' ? 'inherit' : 'ignore', env.BROWSER_DEBUG === '1' ? 'inherit' : 'ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', env: { PATH: env.PATH, HOME: v.profile, TMPDIR: v.profile, SystemRoot: env.SystemRoot, TEMP: v.profile, TMP: v.profile, LANG: 'en_US.UTF-8' } });
    v.child.once('error', (err) => { console.error('could not start Chromium:', err.message); close(v); });
    v.child.once('exit', () => close(v));
    v.cdp = steer(v.child);
    const { targetInfos } = await v.cdp.send('Target.getTargets');
    const target = targetInfos.find((t) => t.type === 'page');
    if (!target) throw new Error('no page');
    const { sessionId } = await v.cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
    v.page = (method, params, ms) => v.cdp.send(method, params, sessionId, ms);
    v.cdp.listen((m) => heard(v, m, target.targetId, sessionId));
    await v.cdp.send('Browser.setDownloadBehavior', { behavior: 'deny' });
    await v.cdp.send('Target.setDiscoverTargets', { discover: true });
    const { userAgent } = await v.cdp.send('Browser.getVersion');
    v.agent = `${userAgent.replace('HeadlessChrome', 'Chrome')} ${env.BROWSER_AGENT || 'Framity/1.0'}`; // (websites may know who comes)
    await Promise.all([v.page('Page.enable'), v.page('Network.enable', { maxTotalBufferSize: 0, maxResourceBufferSize: 0 }), v.page('Page.setLifecycleEventsEnabled', { enabled: true })]);
    await v.page('Page.addScriptToEvaluateOnNewDocument', { source: `(${onNewPage})()` });
    return v;
  } catch (err) {
    close(v);
    throw err;
  }
}

function heard(v, m, targetId, sessionId) {
  if (m.method === 'Target.targetCreated' || m.method === 'Target.targetInfoChanged') {
    const t = m.params.targetInfo; // one window: a second one is closed
    if (t.type === 'page' && t.targetId !== targetId) v.cdp.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    return;
  }
  if (m.sessionId !== sessionId) return;
  const p = m.params;
  if (m.method === 'Page.javascriptDialogOpening') v.page('Page.handleJavaScriptDialog', { accept: p.type === 'beforeunload' }).catch(() => {});
  else if (m.method === 'Page.frameNavigated' && !p.frame.parentId) Object.assign(v, { frame: p.frame.id, url: p.frame.url, loaded: false, quiet: false, moves: (v.moves || 0) + 1 });
  else if (m.method === 'Page.loadEventFired') v.loaded = true;
  else if (m.method === 'Page.lifecycleEvent' && p.name === 'networkAlmostIdle' && p.frameId === v.frame) v.quiet = true;
  else if (m.method === 'Network.responseReceived' && p.type === 'Document' && (!v.frame || p.frameId === v.frame)) v.status = p.response.status;
}

function close(v) {
  if (visits.get(v.owner) === v) visits.delete(v.owner);
  if (v.closed) return;
  v.closed = true;
  for (const s of v.open) s.destroy();
  v.proxy?.close();
  const c = v.child;
  // killed, not asked to stop: while it shuts down by itself it writes its profile again after it was deleted
  if (c?.pid && c.exitCode === null && c.signalCode === null) {
    c.once('exit', () => removeProfile(v.profile));
    killAll(c);
  } else {
    if (c?.pid) killAll(c); // (helpers it left behind)
    if (v.profile) removeProfile(v.profile);
  }
}
function killAll(c) {
  try {
    if (process.platform === 'win32') c.kill('SIGKILL'); else process.kill(-c.pid, 'SIGKILL'); // the whole group, helpers too
  } catch {}
}
/** What is not deleted now (its helpers may hold or write files a moment longer) goes with the next sweep. */
const removeProfile = (dir) => fs.rm(dir, { recursive: true, force: true }, () => {});
function sweep() {
  const used = new Set([...visits.values()].map((v) => v.profile));
  fs.readdir(ROOT, (_err, names = []) => { for (const n of names) if (!used.has(path.join(ROOT, n))) removeProfile(path.join(ROOT, n)); });
}
setInterval(() => {
  for (const v of visits.values()) if (!v.busy && (now() - v.usedAt > IDLE_MS || now() - v.born > MAX_LIFE_MS)) close(v);
  sweep();
}, 5000).unref();

/** A visit for this owner: theirs, or a new one. The one that has been idle longest makes room. */
async function visitOf(owner) {
  const old = visits.get(owner);
  if (old && now() - old.born < MAX_LIFE_MS) return old.ready;
  if (old) close(old);
  if (visits.size >= MAX_VISITS) {
    const idle = [...visits.values()].filter((v) => !v.busy && now() - v.usedAt > 15_000).sort((a, b) => a.usedAt - b.usedAt)[0];
    if (!idle) throw new Problem('full', 503);
    close(idle);
  }
  return start(owner);
}
/** One thing after the other in a visit. */
function inLine(v, work) {
  v.busy++;
  const run = v.line.then(() => { if (v.closed) throw new Problem('gone', 410); return work(); }).finally(() => { v.busy--; v.usedAt = now(); });
  v.line = run.catch(() => {});
  return run;
}

// ---- looking at a page ---------------------------------------------------------------------------

/** Run one of page.js in the page, in a world of its own that the page's code can't touch. */
async function inPage(v, fn, ...args) {
  const { executionContextId } = await v.page('Page.createIsolatedWorld', { frameId: v.frame, worldName: 'framity' });
  const r = await v.page('Runtime.callFunctionOn', { functionDeclaration: String(fn), executionContextId, arguments: args.map((value) => ({ value })), returnByValue: true, awaitPromise: true }, 12_000);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 200) || 'page script failed');
  return r.result.value;
}

async function setSize(v, size) {
  v.size = SIZES[size] ? size : 'computer';
  const s = SIZES[v.size];
  await v.page('Emulation.setDeviceMetricsOverride', { ...s, screenWidth: s.width, screenHeight: s.height });
  await v.page('Emulation.setTouchEmulationEnabled', { enabled: s.mobile });
  await v.page('Emulation.setUserAgentOverride', { userAgent: s.mobile ? v.agent.replace(/\([^)]*\)/, '(Linux; Android 10; K)').replace(' Safari/', ' Mobile Safari/') : v.agent });
}

async function settled(v, ms = LOAD_MS) {
  const until = now() + ms;
  while (!v.loaded && now() < until) await sleep(60);
  // a slow advert is not worth waiting for: what is there by now is the page
  const calm = Math.min(until, now() + 4000);
  while (!v.quiet && now() < calm) await sleep(60);
  if (!webOnly(v.url || '')) throw new Problem('away');
  await inPage(v, wakeUp, MAX_HEIGHT).catch((err) => { if (err instanceof Problem && err.code === 'gone') throw err; });
}

const WHY = [
  [/BLOCKED|ACCESS_DENIED|UNSAFE_PORT/, 'refused'], [/CERT|SSL/, 'cert'], [/ABORTED/, 'file'], [/TIMED_OUT/, 'slow'],
];
async function go(v, url) {
  Object.assign(v, { loaded: false, quiet: false, status: 0, why: '' });
  const r = await v.page('Page.navigate', { url });
  if (r.errorText) throw new Problem(WHY.find(([re]) => re.test(r.errorText))?.[1] || v.why || 'down');
  v.frame ||= r.frameId;
  await settled(v);
}

/** Taller pages with fewer pixels to each of the page's own: a picture has its limits. */
async function heightOf(v) {
  const m = await v.page('Page.getLayoutMetrics');
  return Math.max(SIZES[v.size].height, Math.min(MAX_HEIGHT, Math.ceil(m.cssContentSize.height)));
}
async function picture(v, clip, { width = 0, format = 'jpeg', quality = 90, beyond = false } = {}) {
  const { deviceScaleFactor: dense } = SIZES[v.size];
  const most = Math.min(dense, MAX_PIXELS_HIGH / clip.height), per = width ? Math.min(most, width / clip.width) : most;
  const r = await v.page('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality } : {}), clip: { ...clip, scale: per / dense }, captureBeyondViewport: beyond, optimizeForSpeed: true }, 30_000);
  return { image: r.data, type: `image/${format}`, width: Math.round(clip.width * per), height: Math.round(clip.height * per) };
}

async function view(v) {
  const { width, height: screen } = SIZES[v.size], height = await heightOf(v);
  await inPage(v, jumpTo, 0).catch(() => {});
  const { image } = await picture(v, { x: 0, y: 0, width, height }, { width: v.size === 'phone' ? 780 : 1200, quality: 72, beyond: true });
  const { targetInfos } = await v.cdp.send('Target.getTargets').catch(() => ({ targetInfos: [] }));
  const title = targetInfos.find((t) => t.type === 'page')?.title || '';
  return { url: String(v.url).slice(0, 2000), title: String(title).slice(0, 200), status: v.status, size: v.size, width, height, screen, image };
}

const within = (n, low, high) => Math.min(high, Math.max(low, Number(n) || 0));

async function screenAt(v, y, options) {
  const { width, height } = SIZES[v.size];
  await inPage(v, jumpTo, Math.max(0, y));
  await sleep(350); // what comes in while scrolling
  const { cssVisualViewport: at } = await v.page('Page.getLayoutMetrics');
  return { ...(await picture(v, { x: 0, y: at.pageY, width, height }, { format: 'png', ...options })), y: Math.round(at.pageY) };
}

const DO = {
  async click(v, a) {
    const { width, height } = SIZES[v.size], y = within(a.y, 0, MAX_HEIGHT), x = within(a.x, 0, width - 1), was = v.moves;
    const top = await inPage(v, jumpTo, Math.max(0, y < height ? 0 : y - height / 2));
    const at = { x, y: within(y - top, 0, height - 1), button: 'left', clickCount: 1 };
    await sleep(150);
    await v.page('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    await v.page('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
    await v.page('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
    await sleep(900);
    if (v.moves !== was) await settled(v);
  },
  async history(v, by) {
    const { currentIndex, entries } = await v.page('Page.getNavigationHistory'), to = entries[currentIndex + by];
    if (!to || !webOnly(to.url)) return;
    Object.assign(v, { loaded: false, quiet: false });
    await v.page('Page.navigateToHistoryEntry', { entryId: to.id });
    await sleep(200);
    await settled(v, 8000); // (a page that is kept comes back without loading)
  },
  back: (v) => DO.history(v, -1),
  forward: (v) => DO.history(v, 1),
  async reload(v) { await go(v, v.url); },
  async size(v, a) { await setSize(v, a.size); await go(v, v.url); }, // (many sites send phones another page)
};

/** The places worth a picture: the top, then headings with at least most of a screen between them. */
function stopsOf(headings, height, screen, most) {
  const stops = [{ y: 0, title: headings[0]?.title || '', text: headings[0]?.text || '' }];
  for (const h of headings.filter((x) => x.level < 3).concat(headings.filter((x) => x.level > 2)).slice(0, 60)) {
    const y = within(h.y - screen * 0.14, 0, Math.max(0, height - screen));
    if (stops.length < most && stops.every((s) => Math.abs(s.y - y) > screen * 0.72)) stops.push({ y, title: h.title, text: h.text });
  }
  return stops.sort((a, b) => a.y - b.y);
}

// ---- what the API calls --------------------------------------------------------------------------

const CALLS = {
  async '/open'(b) {
    const v = await visitOf(b.owner);
    return inLine(v, async () => { await setSize(v, b.size); await go(v, b.url); return view(v); });
  },
  async '/do'(b) {
    const v = await visits.get(b.owner)?.ready;
    if (!v) throw new Problem('gone', 410);
    if (!['click', 'back', 'forward', 'reload', 'size'].includes(b.action)) throw new Problem('bad', 400);
    return inLine(v, async () => { await DO[b.action](v, b); return view(v); });
  },
  async '/capture'(b) {
    const v = await visits.get(b.owner)?.ready;
    if (!v) throw new Problem('gone', 410);
    return inLine(v, async () => {
      const { width } = SIZES[v.size];
      if (b.what === 'screen') return screenAt(v, within(b.y, 0, MAX_HEIGHT));
      const height = await heightOf(v);
      await inPage(v, jumpTo, 0);
      if (b.what === 'page') return picture(v, { x: 0, y: 0, width, height }, { quality: 92, beyond: true });
      const x = within(b.area?.x, 0, width - 8), y = within(b.area?.y, 0, height - 8);
      const area = { x, y, width: within(b.area?.width, 8, width - x), height: within(b.area?.height, 8, height - y) };
      return picture(v, area, area.height > 2000 ? { quality: 92, beyond: true } : { format: 'png', beyond: true });
    });
  },
  async '/read'(b) {
    const v = await visitOf(b.owner);
    try {
      return await inLine(v, async () => {
        await setSize(v, b.size);
        await go(v, b.url);
        await inPage(v, tidy).catch(() => {});
        const { width, height: screen } = SIZES[v.size], height = await heightOf(v), said = await inPage(v, readPage), out = [];
        if (b.what === 'page') out.push({ ...(await picture(v, { x: 0, y: 0, width, height }, { quality: 92, beyond: true })), y: 0, title: 'The whole page', text: '' });
        else if (b.what !== 'none') {
          for (const s of b.what === 'screen' ? [{ y: within(b.y, 0, MAX_HEIGHT), title: '', text: '' }] : stopsOf(said.headings, height, screen, within(b.most, 1, 8))) {
            // JPEG: eight PNGs of a busy page are too much for one answer
            out.push({ ...s, ...(await screenAt(v, s.y, { format: 'jpeg', quality: 93 })) });
          }
        }
        return { url: String(v.url).slice(0, 2000), status: v.status, size: v.size, width, height, screen, said, pictures: out };
      });
    } finally {
      close(v);
    }
  },
  async '/close'(b) { const v = visits.get(b.owner); if (v) close(v); return {}; },
};

const json = (res, status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return json(res, 200, { status: 'ok', open: visits.size, max: MAX_VISITS });
  const call = req.method === 'POST' && Object.hasOwn(CALLS, req.url) ? CALLS[req.url] : null;
  if (!call) return json(res, 404, {});
  let text = '';
  req.setEncoding('utf8');
  req.on('data', (part) => { text += part; if (text.length > 10_000) req.destroy(); });
  req.on('end', async () => {
    try {
      let body;
      try { body = JSON.parse(text); } catch {}
      if (!/^[\w:-]{1,80}$/.test(body?.owner) || (['/open', '/read'].includes(req.url) && !(webOnly(String(body.url)) && String(body.url).length <= 2000))) throw new Problem('bad', 400);
      json(res, 200, await call(body));
    } catch (err) {
      if (!(err instanceof Problem)) console.error('browser:', err.message);
      json(res, err.status || 500, { code: err.code || 'failed' });
    }
  });
});
server.listen(PORT, HOST, () => console.log(`Framity website browser on http://${HOST}:${server.address().port}, up to ${MAX_VISITS} at once, ${path.basename(chromium)}`));

function shutdown() {
  for (const v of visits.values()) close(v);
  setTimeout(() => {
    try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch {}
    process.exit(0);
  }, 1500);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
