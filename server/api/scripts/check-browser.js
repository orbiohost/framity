// The website browser (server/browser): it opens, clicks and takes pictures, and nothing a website
// does gets it into the private network. Needs Chrome or Chromium; uses only pages of its own here.
//   npm run check:browser
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { isPublicAddress, lookupPublic } from '@framity/shared/publicAddress';

const listen = (handler) => new Promise((resolve) => { const s = http.createServer(handler); s.listen(0, '127.0.0.1', () => resolve(s)); });
const reached = [];
// what a website must not get at: another server in the private network
const secret = await listen((req, res) => { reached.push(req.url); res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/html' }).end('<h1>secret</h1>'); });
secret.on('upgrade', (req, socket) => { reached.push(`upgrade ${req.url}`); socket.destroy(); });
const inside = `127.0.0.1:${secret.address().port}`;
const PAGES = {
  '/': `<title>Test shop</title><meta name="description" content="Shoes for all"><meta property="og:site_name" content="Shop"><style>body{margin:0;background:#fff;font-family:Arial}section{height:1000px;overflow:hidden}button{background:#ff5500;color:#fff}</style>
    <section style="background:#0a0"><h1>Shoes that last</h1><p>Made in Pune.</p><a id=go href="/two" target="_blank" style="position:absolute;left:0;top:300px;width:200px;height:60px;display:block">Second page</a><button>Buy</button></section>
    <section style="background:#00a"><h2>How it works</h2><p>Three steps.</p></section><section style="background:#a00"><h2>Prices</h2><p>From 799.</p></section><div id="onetrust-consent-sdk" style="position:fixed;inset:0;background:#000">cookies</div>`,
  '/two': '<title>Two</title><body style="background:#ff0;height:400px"><h1>Second</h1>',
  '/evil': `<title>Evil</title><h1>Evil</h1><img src="http://${inside}/img"><iframe src="http://${inside}/frame"></iframe><iframe src="file:///etc/passwd"></iframe><script>
    fetch('http://${inside}/fetch').catch(()=>{});fetch('http://localhost:${secret.address().port}/name').catch(()=>{});fetch('http://169.254.169.254/latest').catch(()=>{});
    try{new WebSocket('ws://${inside}/ws')}catch{} navigator.sendBeacon('http://${inside}/beacon');
    alert('stay');window.open('http://${inside}/window');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['x']));a.download='bad.exe';document.body.append(a);a.click();</script>`,
  '/file': `<title>File</title><h1>File</h1><script>setTimeout(()=>{location.href='file:///C:/Windows/win.ini'},50)</script>`,
  '/bye': `<title>Bye</title><h1>Bye</h1><script>setTimeout(()=>{location.href='http://${inside}/moved'},30)</script>`,
  '/none': null,
};
const site = await listen((req, res) => {
  if (req.url === '/leads-in') return res.writeHead(302, { Location: `http://${inside}/redirect` }).end();
  if (req.url === '/pack.zip') return res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename=pack.zip' }).end('PK');
  const page = PAGES[req.url];
  res.writeHead(page ? 200 : 404, { 'Content-Type': 'text/html' }).end(page || '<title>Nothing</title><h1>Nothing here</h1>');
});
const ours = `127.0.0.1:${site.address().port}`, at = (p) => `http://${ours}${p}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-browser-'));

const child = spawn(process.execPath, [fileURLToPath(new URL('../../browser/browser.js', import.meta.url))], {
  env: { ...process.env, NODE_ENV: 'test', BROWSER_PORT: '0', BROWSER_TEST_HOST: ours, BROWSER_SESSIONS: '2', TMPDIR: tmp, TEMP: tmp, TMP: tmp, BROWSER_NO_SANDBOX: process.env.CI ? '1' : '' }, stdio: ['ignore', 'pipe', 'inherit'],
});
const base = await new Promise((resolve, reject) => { child.stdout.on('data', (d) => { const m = /(http:\/\/\S+?),/.exec(d); if (m) resolve(m[1]); }); child.once('exit', () => reject(new Error('it did not start'))); });
const call = async (what, body) => { const r = await fetch(base + what, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
const pic = (r) => sharp(Buffer.from(r.image, 'base64'));
const colourAt = async (r, x, y) => { const { data } = await pic(r).extract({ left: Math.round(x), top: Math.round(y), width: 1, height: 1 }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return [...data]; };
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 30);

let failed = 0;
const check = async (name, fn) => {
  try { await fn(); console.log(`ok    ${name}`); } catch (err) { failed++; console.log(`FAIL  ${name}\n      ${err.message}`); }
};

await check('addresses: private ones are never public, and names that lead there are refused', async () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '172.20.0.5', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '64:ff9b::a00:1', '2002:a00:1::']) assert.equal(isPublicAddress(a), false, a);
  assert.ok(isPublicAddress('1.1.1.1') && isPublicAddress('2606:4700:4700::1111'));
  assert.ok((await dns.lookup('localhost')).address);
  await assert.rejects(new Promise((resolve, reject) => { lookupPublic(() => new Error('refused'))('localhost', {}, (e, a) => (e ? reject(e) : resolve(a))); }), /refused/);
});
// (the first page after Chrome starts can take longer than the time limit on a busy machine)
await call('/open', { owner: 'a', url: at('/two'), size: 'computer' });
await check('a page opens: one picture of all of it, without the cookie box', async () => {
  const v = await call('/open', { owner: 'a', url: at('/'), size: 'computer' });
  assert.deepEqual([v.status, v.title, v.width, v.height, v.screen], [200, 'Test shop', 1440, 3000, 900]);
  const { width, height } = await pic(v).metadata();
  assert.deepEqual([width, height], [1200, 2500]);
  for (const [y, c] of [[500, [0, 170, 0]], [1250, [0, 0, 170]], [2200, [170, 0, 0]]]) assert.ok(near(await colourAt(v, 900, y), c), `colour at ${y}`);
});
await check('pictures: what is on screen, the whole page, an area', async () => {
  const s = await call('/capture', { owner: 'a', what: 'screen', y: 1050 }), p = await call('/capture', { owner: 'a', what: 'page' }), a = await call('/capture', { owner: 'a', what: 'area', area: { x: 100, y: 1900, width: 300, height: 200 } });
  assert.deepEqual([s, p, a].map((x) => [x.width, x.height]), [[2880, 1800], [2880, 6000], [600, 400]]);
  for (const x of [s, p, a]) { const m = await pic(x).metadata(); assert.deepEqual([m.width, m.height], [x.width, x.height]); }
  assert.ok(near(await colourAt(s, 1400, 900), [0, 0, 170]) && near(await colourAt(p, 1400, 4500), [170, 0, 0]));
  assert.ok(near(await colourAt(a, 300, 100), [0, 0, 170]) && near(await colourAt(a, 300, 300), [170, 0, 0]), 'the area is the right one');
});
await check('a click on a link for a new window stays here; back; phone size', async () => {
  const two = await call('/do', { owner: 'a', action: 'click', x: 50, y: 330 });
  assert.equal(two.title, 'Two');
  assert.equal((await call('/do', { owner: 'a', action: 'back' })).title, 'Test shop');
  const phone = await call('/do', { owner: 'a', action: 'size', size: 'phone' });
  assert.deepEqual([phone.size, phone.width, phone.screen], ['phone', 390, 844]);
});
await check('for assistants: what the page says, and a picture of each part', async () => {
  const r = await call('/read', { owner: 'b', url: at('/'), size: 'computer', what: 'sections', most: 6 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.said.headings.map((h) => h.title), ['Shoes that last', 'How it works', 'Prices']);
  assert.deepEqual([r.said.site, r.said.description, r.said.headings[1].text, r.said.look.buttons[0]], ['Shop', 'Shoes for all', 'Three steps.', '#ff5500']);
  assert.deepEqual(r.pictures.map((p) => p.title), ['Shoes that last', 'How it works', 'Prices']);
  assert.ok(near(await colourAt(r.pictures[1], 1400, 900), [0, 0, 170]));
  assert.equal((await call('/do', { owner: 'b', action: 'reload' })).status, 410, 'it is closed afterwards');
});
await check('nothing a page does reaches the private network, a file or a second window', async () => {
  const v = await call('/open', { owner: 'a', url: at('/evil'), size: 'computer' });
  assert.ok(v.image || v.code, JSON.stringify(v).slice(0, 100));
  await call('/open', { owner: 'a', url: at('/evil'), size: 'phone' });
  for (const p of ['/bye', '/file']) await call('/open', { owner: 'a', url: at(p), size: 'computer' });
  await new Promise((r) => setTimeout(r, 1500));
  assert.deepEqual(reached, []);
});
await check('an address inside is refused, also through a redirect or written another way', async () => {
  const port = secret.address().port;
  for (const url of [`http://${inside}/`, `http://localhost:${port}/`, 'http://localhost/', 'https://localhost/', 'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://10.0.0.1/', 'https://169.254.169.254/', at('/leads-in')]) {
    const r = await call('/open', { owner: 'a', url, size: 'computer' });
    // (over http the proxy's own "403" is an empty page)
    assert.ok(r.code === 'refused' || r.status === 403, `${url}: ${r.status} ${r.code}`);
  }
  assert.deepEqual(reached, []);
  for (const url of ['file:///etc/passwd', 'chrome://version', 'javascript:1', 'data:text/html,x', '']) assert.equal((await call('/open', { owner: 'a', url })).code, 'bad', url);
});
await check('a download is not a page; a missing page says so', async () => {
  assert.equal((await call('/open', { owner: 'a', url: at('/pack.zip'), size: 'computer' })).code, 'file');
  const none = await fetch(`${base}/open`, { method: 'POST', body: JSON.stringify({ owner: 'a', url: at('/none'), size: 'computer' }) }).then((r) => r.json());
  assert.equal(none.status, 404);
  assert.equal((await call('/open', { owner: 'a', url: 'https://no-such-shop.invalid/', size: 'computer' })).code, 'noname');
});
await check('not more at once than there is room for, and nothing is left behind', async () => {
  const [x, y] = await Promise.all(['a', 'b'].map((owner) => call('/open', { owner, url: at('/two'), size: 'computer' })));
  assert.ok(x.image && y.image);
  assert.equal((await call('/open', { owner: 'c', url: at('/two') })).code, 'full');
  await call('/close', { owner: 'a' });
  await call('/close', { owner: 'b' });
  assert.equal((await (await fetch(`${base}/health`)).json()).open, 0);
  // also what a browser writes after it was closed
  const [root] = fs.readdirSync(tmp).filter((f) => f.startsWith('framity-browser-')), left = () => fs.readdirSync(path.join(tmp, root));
  fs.mkdirSync(path.join(tmp, root, 'v-late', 'Default'), { recursive: true });
  const until = Date.now() + 16_000;
  while (left().length && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(left(), []);
});

child.kill();
site.close();
secret.close();
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
console.log(failed ? `\n${failed} failed` : '\nAll good');
process.exit(failed ? 1 : 0);
