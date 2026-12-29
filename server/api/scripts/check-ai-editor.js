// Checks the product photos of an AI video without a database, storage or any paid service: which ones
// are cut out, what happens to a bad cutout, that nothing is paid for twice, and what the cards show.
//
//   npm run check:ai-editor
import assert from 'node:assert/strict';
import http from 'node:http';
import { memoryDb } from './memory-db.js';

const away = 'mongodb://127.0.0.1:1/ai-editor-check?serverSelectionTimeoutMS=300&connectTimeoutMS=300';
process.env.DATABASE_URL = away; // never the real database: an address nothing answers on
await import('./load-env.js');
process.env.DATABASE_URL = away;
const { default: sharp } = await import('sharp');

// ---- Cueito, but here: the colour in the middle of a photo says what it answers ---

const W = 1200, H = 900;
const flat = (color, w = W, h = H) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).jpeg().toBuffer();
const clear = (parts) => sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite(parts.map(([left, top, width, height]) => ({ input: { create: { width, height, channels: 4, background: '#c0392b' } }, left, top }))).webp().toBuffer();
const PHOTOS = {
  bottle: ['#ff0000', () => clear([[500, 200, 200, 400]])],
  person: ['#00ff00', () => clear([[400, 100, 400, 800]])], // down to the bottom edge
  empty: ['#0000ff', () => clear([])],
  halved: ['#ffff00', () => clear([[0, 100, 300, 500]])], // cut off at the left
  whole: ['#ff00ff', () => flat('#ff00ff')], // nothing removed
  broken: ['#00ffff', () => null],
};
const jpegs = Object.fromEntries(await Promise.all(Object.entries(PHOTOS).map(async ([k, [color]]) => [k, await flat(color)])));
const sent = [], asked = [], composed = []; // photos, questions to Lune, and music
let refuse = () => 0; // the status Kyoku answers a request with, 0 for a track
const tone = (seconds) => { const b = Buffer.alloc(44 + seconds * 16000); b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40); for (let i = 0; i < seconds * 8000; i++) b.writeInt16LE(Math.round(Math.sin(i / 3) * 9000), 44 + i * 2); return b; };
const cueito = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c)).on('end', async () => {
    if (req.url === '/v1/music/generations') {
      const wish = JSON.parse(Buffer.concat(chunks)), no = refuse(wish);
      composed.push(wish);
      res.statusCode = no || 200;
      return res.end(no ? '{}' : tone(wish.duration));
    }
    if (req.url === '/v1/chat/completions') {
      asked.push(JSON.parse(Buffer.concat(chunks)));
      const scenes = [{ type: 'title', title: 'New cakes', seconds: 3 }, { type: 'contact', title: 'Order now', seconds: 3 }];
      const form = asked.at(-1).response_format?.json_schema.schema.properties || {};
      if (form.things) { // directions for one scene
        const text = JSON.stringify({ place: 'village', time: 'dawn', weather: 'none', camera: 'in', effects: [], things: [{ what: 'raja', at: 'early', x: 'center', y: 'bottom', size: 'large', pose: 'walk', then: '', mood: 'calm', enter: 'rise', does: 'none' }], words: 'top', drawings: [] });
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 3000, completion_tokens: 300, total_tokens: 3300 } }));
      }
      const args = JSON.stringify({ style: 'promo', title: 'Cakes', language: 'en', products: [], questions: [], hooks: ['Look'], scenes, music: 'none', captions: false, cutout: 'auto', post: {} });
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ choices: [{ message: { content: args } }], usage: { prompt_tokens: 5000, completion_tokens: 900, total_tokens: 5900 } }));
    }
    const body = Buffer.concat(chunks), name = Object.keys(jpegs).find((k) => body.includes(jpegs[k]));
    sent.push(name);
    const file = req.url === '/v1/images/background-removal' && (await PHOTOS[name]?.[1]());
    res.statusCode = file ? 200 : 400;
    res.end(file || '{}');
  });
});
await new Promise((r) => cueito.listen(0, '127.0.0.1', r));
Object.assign(process.env, { CUEITO_API_KEY: 'check', CUEITO_BASE_URL: `http://127.0.0.1:${cueito.address().port}/v1`, GEMINI_API_KEY: 'check', GEMINI_BASE_URL: 'http://127.0.0.1:1' });

const { prisma } = await import('../src/db.js');
const { tables, table } = memoryDb();
const defaults = { aiEdit: { status: 'draft', progress: 0, tries: 0, cost: 0, minutes: 0, charged: false, free: false, hidden: false, parentId: null, claimedAt: null, prepStatus: 'done', updatedAt: new Date() } };
for (const name of ['campaign', 'campaignStyle', 'userSkill', 'user', 'plan', 'appSetting', 'setting', 'aiEdit', 'aiSpend', 'aiProfile', 'usageEvent', 'studioProject', 'studioCheckpoint', 'studioMedia', 'storageFile', 'project', 'folder', 'file', 'brandKit', 'brandAsset']) {
  const t = table(name), make = t.create;
  if (defaults[name]) t.create = (q) => make({ data: { ...defaults[name], ...q.data } });
  Object.defineProperty(prisma, name, { value: t, configurable: true });
}
const { r2 } = await import('../src/lib/r2.js');
const bucket = new Map();
r2.send = async (c) => {
  const { Key, Body } = c.input;
  if (c.constructor.name === 'GetObjectCommand') return { Body: { transformToByteArray: async () => bucket.get(Key) } };
  if (c.constructor.name === 'PutObjectCommand') { const all = []; for await (const x of Body) all.push(x); bucket.set(Key, Buffer.concat(all)); }
  return {};
};

const { DEFAULT_PLANS } = await import('@framity/shared');
const { AI_CUTOUTS, AI_DEFAULTS } = await import('@framity/shared/studio/aiEditor');
const { photosToCut, trimCutout } = await import('../src/lib/ai/cutouts.js');
const { cleanPlan, editPlan } = await import('../src/lib/ai/plan.js');
const { cutOutPhoto } = await import('../src/lib/photoCutout.js');
const { readEdit, stopEdit, wake } = await import('../src/lib/ai/runner.js');
const { default: jwt } = await import('jsonwebtoken');
const { config } = await import('../src/config.js');
const { createApp } = await import('../src/app.js');

for (const p of DEFAULT_PLANS) await prisma.plan.create({ data: p });
const user = await prisma.user.create({ data: { id: 'u1', email: 'u1@example.com', name: 'U', status: 'active', sessionVersion: 0, plan: 'pro', role: 'admin', creditsUsed: 0, bonusCredits: 0, topupCredits: 0, usageResetAt: new Date(), trialEndsAt: null } });

const SEEN = { about: 'A thing', words: [], prices: [], phone: '', occasion: '', product: 'Thing', logo: false, plain: false, alone: true, x: 0.5, y: 0.5 };
/** What a plan is made from: photos by name, and Gemini's answer with one card for each and one list. */
function material(names, { options = {}, seen = {}, list = false, style = 'promo', raw = {} } = {}) {
  const files = names.map((n, i) => ({ id: `m_${n}${i}`, name: `${n}.jpg`, kind: 'image', role: 'photo', mime: 'image/jpeg', size: 1000 }));
  const ctx = { files, prep: files.map((f) => ({ id: f.id, kind: 'image', width: W, height: H })), seen: Object.fromEntries(files.map((f) => [f.id, { ...SEEN, ...seen[f.name.split('.')[0]] }])), wish: 'kurta 899', options: { ...AI_DEFAULTS, voice: 'off', ...options }, shop: {}, styles: [] };
  const products = files.map((f, i) => ({ id: `p${i + 1}`, name: `Thing ${i + 1}`, price: 899, was: 0, currency: '₹', line: '', files: [f.id], from: 'typed', other: 0, otherFrom: '' }));
  const scenes = list ? [{ type: 'products', products: products.map((p) => p.id), files: [], seconds: 4 }] : products.map((p) => ({ type: 'product', product: p.id, files: [], seconds: 3 }));
  const plan = cleanPlan({ style, title: 'T', language: 'en', products, scenes, hooks: ['Look'], questions: [], music: 'none', captions: false, cutout: 'auto', post: {}, ...raw }, ctx);
  return { ctx, plan };
}
const cutOf = (...a) => { const { ctx, plan } = material(...a); return photosToCut(plan, ctx).length; };

let failed = 0;
const check = async (name, fn) => {
  try { await fn(); console.log(`ok    ${name}`); } catch (err) { failed++; console.error(`FAIL  ${name}\n      ${String(err.stack).split('\n').slice(0, 14).join('\n      ')}`); }
};

const { warn, error } = console;
const quiet = async (fn) => { console.warn = console.error = () => {}; try { return await fn(); } finally { Object.assign(console, { warn, error }); } };

/** Put a video at the step after the voice, let the runner take it to the finished project, and stop it there. */
async function make(names, how = {}) {
  const { ctx, plan } = material(names, how), n = tables.aiEdit?.length || 0, projectId = `p_check${n}`;
  for (const f of ctx.files) {
    const key = `users/u1/uploads/${projectId}_${f.id}.jpg`;
    bucket.set(key, jpegs[f.name.split('.')[0]]);
    await prisma.studioMedia.create({ data: { userId: 'u1', projectId, mediaId: f.id, key, size: 1000 } });
  }
  const { id } = await prisma.aiEdit.create({ data: { userId: 'u1', projectId, status: 'working', step: 'cutout', title: 'T', language: 'en', input: JSON.stringify({ files: ctx.files, options: ctx.options, wish: ctx.wish, shop: {}, direct: true }), prep: JSON.stringify(ctx.prep), facts: JSON.stringify({ seen: ctx.seen, ...how.facts }), plan: JSON.stringify(plan), result: null } });
  return finish(id);
}
async function finish(id) {
  wake();
  for (const end = Date.now() + 20_000; ; await new Promise((r) => setTimeout(r, 20))) {
    const e = readEdit(tables.aiEdit.find((x) => x.id === id));
    if (e.status === 'failed') throw new Error(e.error);
    if (['check', 'sound', 'preview'].includes(e.step)) {
      stopEdit(id);
      await prisma.aiEdit.update({ where: { id }, data: { status: 'ready' } });
      return { edit: e, doc: JSON.parse(tables.studioProject.find((p) => p.clientId === e.projectId).doc) };
    }
    if (Date.now() > end) throw new Error(`still at ${e.step}`);
  }
}
/** What lies on the cards: the media entries of their photos, in the order of the scenes. */
const onCards = (doc) => doc.clips.filter((c) => c.kind === 'compound').flatMap((c) => c.nested.clips.filter((x) => x.kind === 'image').sort((a, b) => a.name.localeCompare(b.name)).map((x) => doc.media.find((m) => m.id === x.mediaId)));
const used = () => tables.user[0].creditsUsed;

await check('which photos are cut out: product cards only, and only what can stand alone', () => {
  assert.equal(cutOf(['bottle', 'person']), 2);
  assert.equal(cutOf(['bottle', 'person'], { list: true }), 2);
  assert.equal(cutOf(['bottle', 'person'], { seen: { person: { alone: false } } }), 1);
  assert.equal(cutOf(['bottle'], { seen: { bottle: { logo: true } } }), 0);
  // looked at before `alone` was asked: a flyer with prices stays as it is
  assert.equal(cutOf(['bottle', 'person'], { seen: { bottle: { alone: undefined }, person: { alone: undefined, prices: [{ price: 899 }] } } }), 1);
  assert.equal(cutOf(Array(12).fill('bottle')), AI_CUTOUTS);
  const { ctx, plan } = material(['bottle']);
  plan.scenes = [{ ...plan.scenes[0], type: 'clip', files: [ctx.files[0].id] }];
  assert.equal(photosToCut(plan, ctx).length, 0);
});

await check('whether they are cut out: the option, the words of the user, the plan before, the style', () => {
  const wants = (o) => material(['bottle'], o).plan.cutout;
  assert.deepEqual([wants({}), wants({ style: 'place' }), wants({ style: 'place', options: { cutout: 'on' } }), wants({ options: { cutout: 'off' } })], [true, false, true, false]);
  assert.deepEqual([wants({ raw: { cutout: 'no' } }), wants({ style: 'place', raw: { cutout: 'yes' } }), wants({ options: { cutout: undefined } })], [false, true, false]);
  const { ctx, plan } = material(['bottle']);
  assert.equal(editPlan(plan, { cutout: false }, ctx).cutout, false);
  assert.equal(editPlan(plan, { cutout: 'x' }, ctx).cutout, true);
});

await check('a cutout is trimmed to the thing, and a bad one is not used', async () => {
  const trimmed = async (k) => { const t = await trimCutout(await PHOTOS[k][1]()); return t && { ...(({ width, height }) => ({ width, height }))(await sharp(t.file).metadata()), stands: t.stands }; };
  const b = await trimmed('bottle');
  assert.ok(b.width >= 200 && b.width < 230 && b.height >= 400 && b.height < 430 && !b.stands, JSON.stringify(b));
  const p = await trimmed('person');
  assert.ok(p.stands && p.height >= 800 && p.height < 820, JSON.stringify(p));
  for (const k of ['empty', 'halved', 'whole']) assert.equal(await trimmed(k), null, k);
});

let first;
await check('the runner: good cutouts on the cards, the photo where one was no good or failed, no credits taken', async () => {
  sent.length = 0;
  first = await quiet(() => make(['bottle', 'person', 'empty', 'broken', 'halved']));
  const { doc, edit } = first;
  assert.deepEqual(onCards(doc).map((m) => [!!m.trimmed, m.cutoutOf || m.id]), edit.input.files.map((f, i) => [i < 2, f.id]));
  assert.deepEqual([sent.length, used(), Object.keys(edit.facts.cut).length], [5, 0, 4]); // the failed one may be tried again
  assert.equal(doc.media.length, 7); // the photos stay in the project
  const card = doc.clips.find((c) => c.kind === 'compound').nested, frame = card.clips.find((c) => c.kind === 'image').box, m = onCards(doc)[0];
  const k = (doc.settings.aspect === '9:16' ? 9 / 16 : 1);
  assert.ok(Math.abs((frame.w * k) / frame.h - m.width / m.height) < 0.01, 'the cutout fills its box');
  assert.ok(card.clips.some((c) => c.name === 'Shadow'));
});

await check('the runner: a restart does not send or store a photo again', async () => {
  const { edit } = first, media = tables.studioMedia.length;
  sent.length = 0;
  await prisma.aiEdit.update({ where: { id: edit.id }, data: { status: 'working', step: 'cutout', claimedAt: null, result: null } });
  const again = await quiet(() => finish(edit.id));
  assert.deepEqual([sent, tables.studioMedia.length], [['broken'], media]);
  assert.equal(onCards(again.doc).filter((m) => m.trimmed).length, 2);
});

await check('switched off, or a card the check found wrong: the photo as it is', async () => {
  sent.length = 0;
  const off = await make(['bottle'], { options: { cutout: 'off' } });
  assert.deepEqual([sent.length, onCards(off.doc)[0].trimmed, off.doc.media.length], [0, undefined, 1]);
  const { edit } = first, plan = structuredClone(edit.plan);
  plan.scenes[0].original = true;
  await prisma.aiEdit.update({ where: { id: edit.id }, data: { status: 'working', step: 'build', claimedAt: null, plan: JSON.stringify(plan) } });
  assert.deepEqual(onCards((await finish(edit.id)).doc).slice(0, 2).map((m) => !!m.trimmed), [false, true]);
  await prisma.aiEdit.update({ where: { id: edit.id }, data: { plan: JSON.stringify(edit.plan) } });
});

await check('a list keeps every photo with its product', async () => {
  const { doc, edit } = await make(['bottle', 'person'], { list: true });
  assert.deepEqual(onCards(doc).map((m) => m.cutoutOf), edit.input.files.map((f) => f.id));
});

const server = createApp().listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
await check('another version uses the same cutouts, under its own names', async () => {
  sent.length = 0;
  const cookie = `capflow_session=${jwt.sign({ sub: 'u1', v: 0 }, config.sessionSecret, { algorithm: 'HS256', expiresIn: '1h' })}`;
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/ai/edits/${first.edit.id}/version`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: '{"shape":"1:1"}' });
  const { edit, error: why } = await res.json();
  assert.equal(res.status, 200, why);
  const { doc, edit: e } = await quiet(() => finish(edit.id));
  const cards = onCards(doc).slice(0, 2), ids = e.input.files.map((f) => f.id);
  assert.deepEqual([sent, cards.map((m) => m.cutoutOf)], [['broken'], ids.slice(0, 2)]);
  assert.ok(!ids.includes(first.edit.input.files[0].id));
  for (const m of cards) assert.ok(tables.studioMedia.some((r) => r.mediaId === m.id && r.projectId === e.projectId), 'the file belongs to the new project');
});

await check('Lune Lite: prices, phone numbers and mixed-up products it made up are taken out', () => {
  const { ctx } = material(['bottle', 'person']);
  Object.assign(ctx, { wish: 'Diwali offer, 20% off. Bottle 500 rupees, call 98765 43210', strict: true });
  const products = ctx.files.map((f, i) => ({ id: `p${i + 1}`, name: `Thing ${i + 1}`, price: [500, 2999][i], was: [650, 3749][i], currency: '₹', files: [f.id], from: 'typed' }));
  const scenes = [{ type: 'product', product: 'p1', text: '{p1.price}', say: 'Thing 1 for {p1.price}' }, { type: 'product', product: 'p2', text: 'Now {p1.price}' }, { type: 'title', title: '{p1.off} off', text: 'Call 91234 56789' }, { type: 'title', title: 'Call us', text: 'WhatsApp 98765-43210' }].map((s) => ({ files: [], seconds: 3, ...s }));
  const plan = cleanPlan({ style: 'promo', title: 'T', language: 'en', products, scenes, offerPercent: 20, hooks: [], questions: [], music: 'none', post: {} }, ctx);
  assert.deepEqual(plan.facts.products.map((p) => [p.price, p.was, p.check]), [[500, 0, undefined], [0, 0, undefined]]);
  assert.deepEqual(plan.scenes.map((s) => s.text), ['', 'Now {p2.price}', 'Call', 'WhatsApp 98765-43210']);
  assert.equal(plan.scenes[2].title, '20% off');
});

const cookieOf = () => `capflow_session=${jwt.sign({ sub: 'u1', v: 0 }, config.sessionSecret, { algorithm: 'HS256', expiresIn: '1h' })}`;
const ask = async (path, body) => { const res = await fetch(`http://127.0.0.1:${server.address().port}/api/ai${path}`, { method: body ? 'POST' : 'GET', headers: { cookie: cookieOf(), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); return { status: res.status, ...(await res.json()) }; };
await check('the Free plan makes videos with Lune Lite for its price, and not with Lune High', async () => {
  const { saveAiEditor } = await import('../src/lib/settings.js');
  await saveAiEditor({ enabled: true });
  Object.assign(tables.user[0], { role: 'user', plan: 'free', creditsUsed: 0 });
  const { id } = await ask('/edits', { projectId: 'p_lite' });
  await prisma.aiEdit.update({ where: { id }, data: { prepStatus: null } });
  const wish = { wish: 'A video for my bakery' };
  assert.deepEqual((({ status, code }) => [status, code])(await ask(`/edits/${id}/start`, { ...wish, model: 'high' })), [403, 'UPGRADE']);
  const { edit, error: why } = await ask(`/edits/${id}/start`, wish); // no model: what the plan has
  assert.deepEqual([edit?.model, edit?.credits], ['lite', 30], why);
  let now;
  for (const end = Date.now() + 15_000; (now = (await ask(`/edits/${id}`)).edit).status === 'working' && Date.now() < end;) await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual([now.status, now.plan?.title, now.error || ''], ['check', 'Cakes', '']);
  assert.ok(asked[0].response_format.json_schema.schema.properties.numbers, 'skills first, then the idea and the look, then the scenes');
  asked.shift();
  assert.deepEqual([asked.length, asked[0].model, !!asked[0].response_format.json_schema.schema.properties.ideas, !!asked[1].response_format.json_schema.schema.properties.scenes], [2, 'lune', true, true]);
  assert.equal((await ask(`/edits/${id}/make`, {})).status, 200);
  stopEdit(id);
  Object.assign(tables.user[0], { creditsUsed: 25 });
  await prisma.aiEdit.update({ where: { id }, data: { status: 'cancelled' } });
  const next = await ask('/edits', { projectId: 'p_lite2' });
  assert.equal((await ask(`/edits/${next.id}/start`, { ...wish, model: 'lite' })).status, 402);
  Object.assign(tables.user[0], { plan: 'plus', planExpiresAt: new Date(Date.now() + 9e8), creditsUsed: 890 }); // 60 left: too few for High
  const few = await ask(`/edits/${next.id}/start`, { ...wish, model: 'high' });
  assert.ok(few.status === 402 && /Lune Lite makes it for 30/.test(few.error), JSON.stringify(few).slice(0, 400));
  Object.assign(tables.user[0], { creditsUsed: 0 });
  const high = await ask(`/edits/${next.id}/start`, wish);
  assert.deepEqual([high.edit?.model, high.edit?.credits], ['high', 150], high.error); // (Auto is about half a minute)
  stopEdit(next.id);
  await prisma.aiEdit.update({ where: { id: next.id }, data: { status: 'cancelled' } });
});

await check('Lune Lite: the offer the right way round, the user\'s own words and colours, and a product that can be recognised', async () => {
  const { fieldsOf, cleanStage } = await import('../src/lib/ai/scenes.js'), { cleanLook } = await import('../src/lib/ai/plan.js'), scene = (n, x) => ({ id: `s${n}`, type: 'code', shows: 'A room.', shot: 'wide', title: '', text: '', files: [], seconds: 4, ...x });
  const make = (wish, scenes, raw = {}) => { const { ctx } = material([]); Object.assign(ctx, { wish, strict: true, known: undefined }); return cleanPlan({ style: 'promo', title: 'Glow', language: 'en', products: [], scenes, hooks: [], questions: [], music: 'none', post: {}, look: { colors: [] }, ...raw }, ctx); };
  // "1299 was 899", a currency written as a word, the name of a scene, a price that is read twice
  const sale = make('Diwali offer: cotton kurta 899 rupees instead of 1299. Call 98765 43210', [scene(1, { title: 'The Price Reveal', text: 'Diwali' }), scene(2, { title: '1299 was 899', lines: ['899'] }), scene(3), scene(4, { title: 'Call 98765 43210', text: '{phone}' })], { products: [{ id: 'p1', name: 'Cotton kurta', price: 899, was: 1299, currency: 'rupees', line: 'p1.line', files: [], from: 'typed' }], phone: '98765 43210' });
  assert.deepEqual([sale.facts.products[0].currency, sale.facts.products[0].line], ['₹', '']);
  const read = (plan, i) => fieldsOf(plan, plan.scenes[i]).filter((f) => f.type === 'text').map((f) => f.value);
  assert.deepEqual([read(sale, 0), read(sale, 1), read(sale, 3)], [['Diwali'], ['₹899 was ₹1,299'], ['Call 98765 43210']]);
  assert.notEqual(sale.look.colors.join(), '#0d1021,#f5efe6,#ff6b35');
  const { stage } = cleanStage({ setting: 'room', things: [{ what: 'drawing', name: 'cloth' }], drawings: [{ name: 'cloth', code: 'circle(ctx, 0, 0, 50, { fill: f.accent });' }] }, { shows: 'A kurta.', id: 's1', product: 'Cotton kurta' });
  assert.deepEqual([stage.things[0].what, stage.things[0].x], ['kurta', 0.5]);
  // a price in the photo is only shown when the wish is about selling, and never after "no prices"
  const film = (wish) => { const { ctx } = material(['kurta'], { seen: { kurta: { words: ['MRP 1299 899'] } } }); Object.assign(ctx, { wish, strict: true }); return cleanPlan({ style: 'story', title: 'Film', language: 'en', products: [{ id: 'p1', name: 'kurta', price: 899, was: 1299, currency: '₹', line: 'केवल ₹899', files: ctx.files.map((f) => f.id), from: 'picture' }], scenes: [scene(1, { title: 'Cotton | {p1.price} (was {p1.was})', product: 'p1', uses: ['product'] })], hooks: [], questions: [], music: 'none', post: {} }, ctx); };
  for (const wish of ['Show my new kurta like a fashion film', 'A sale film for my shop, no prices', 'My kurta in a 15 second film']) { const p = film(wish); assert.deepEqual([p.facts.products[0].price, p.facts.products[0].line, /899|1.?299|\{/.test(read(p, 0).join())], [0, '', false], wish); }
  assert.equal(film('Diwali sale, show my kurta').facts.products[0].price, 899);
  const real = cleanStage({ setting: 'room', things: [{ what: 'kurta' }] }, { shows: 'A kurta.', id: 's2', product: 'kurta', media: ['photo1'] }).stage.things;
  assert.deepEqual(real.map((o) => o.what), ['photo']);
  const slid = cleanStage({ setting: 'room', words: 'bottom', things: [{ what: 'photo', x: 0.2, toX: 0.9 }] }, { shows: 'A kurta.', id: 's2', product: 'kurta', media: ['photo1'] }).stage;
  assert.deepEqual([slid.things[0].x, slid.things[0].toX, slid.words], [0.5, undefined, 'top']);
  // every uploaded photo is seen, also when the plan forgot it
  { const { ctx } = material(['saree-red', 'kurta-blue', 'mug']); Object.assign(ctx, { wish: 'A film with my things', strict: true, known: undefined });
    const p = cleanPlan({ style: 'story', title: 'Film', language: 'en', products: [], scenes: [scene(1, { shows: 'A red silk from saree-red.jpg floats.', title: 'Red' }), scene(2, { shows: 'The blue one.', title: 'Kurta' }), scene(3, { shows: 'Light.', title: 'End' })], hooks: [], questions: [], music: 'none', post: {} }, ctx);
    assert.deepEqual(p.scenes.map((s) => s.files), [['m_saree-red0'], ['m_kurta-blue1'], ['m_mug2']]); }
  // only letters: the sentences of the user, in their colours
  const type = make('Kinetic typography: Stop scrolling. Start building. Your first video takes one minute. Bold, black and yellow', [1, 2, 3, 4].map((n) => scene(n, { title: 'BUILD VIDEO' })));
  assert.deepEqual([type.scenes.map((s) => s.title), type.look.typography, type.look.colors[0], type.look.colors.at(-1)], [['Stop scrolling.', 'Start building.', 'Your first video takes one minute.'], true, '#0b0b10', '#ffd23f']);
  // a child is small, and nobody has green hair
  const { people } = cleanLook({ colors: ['#102030', '#ffeecc', '#ff6600'], people: [{ name: 'Old man', hair: '#222222', top: '#886644' }, { name: 'little girl', hair: '#00aa00', skin: '#ffffff', top: '#886644' }] }, 'promo', {}, 'en', 'An old farmer and a small girl');
  assert.deepEqual([people[0].old, people[1].child, people[1].hair, people[1].style, people[1].shirt !== people[0].shirt], [true, true, '#1d1410', 'pony', true]);
});

await check('the drawing kit and the program that runs it fit together', async () => {
  const { readFile } = await import('node:fs/promises'), { Script } = await import('node:vm'), read = (n) => readFile(new URL(`../../../client/public/code-scene/${n}.js`, import.meta.url), 'utf8');
  assert.ok(new Script(`${await read('kit')}\n${await read('worker')}`)); // (one name used by both, and every scene stays black)
});

await check('scenes are drawn as code, tried out, and what does not work becomes a plain scene', async () => {
  const { safeScene, writeScene, fieldsOf, headOf } = await import('../src/lib/ai/scenes.js'), { checkCode } = await import('@framity/shared/studio/codeScene');
  const look = { art: 'paper cut-outs', colors: ['#102030', '#ffeecc', '#ff6600', '#22aa88', '#ffcc00'], font: 'Syne', world: 'a village', people: [{ name: 'raja', skin: '#b97a50', hair: '#1d1410', style: 'crown', shirt: '#aa2222', pants: '#222222', accent: '#ffcc00', dress: false, beard: true, old: false }] };
  const scenes = [1, 2, 3].map((n) => ({ id: `s${n}`, type: 'code', shows: 'The king walks through a village at dawn.', shot: 'wide', title: `Scene ${n}`, text: '', say: '', files: [], seconds: 4, cut: '', product: '', products: [] }));
  const plan = { ...material(['bottle']).plan, title: 'King', look, scenes, cutout: false, captions: false, music: 'none' };
  const src = await writeScene(plan, scenes[0], { model: 'lune', job: null }, { shape: '9:16', seconds: 4, media: [], captions: false, cast: '', voice: '' });
  assert.ok(src && !checkCode(`${headOf(plan)}\n${src}`), src?.slice(0, 200));
  assert.equal(checkCode(safeScene(scenes[0], [])), null);
  assert.deepEqual(fieldsOf(plan, scenes[0]).map((f) => f.id), ['title', 'bg', 'c1', 'c2', 'c3', 'accent']);
  const { id } = await prisma.aiEdit.create({ data: { userId: 'u1', projectId: 'p_drawn', status: 'working', step: 'draw', title: 'King', language: 'en', input: JSON.stringify({ model: 'lite', files: [], options: { ...AI_DEFAULTS, voice: 'off' }, wish: 'a story', shop: {}, direct: true }), prep: '[]', facts: JSON.stringify({ seen: {}, voices: {} }), plan: JSON.stringify(plan) } });
  const { doc, edit } = await quiet(() => finish(id)), clips = doc.clips.filter((c) => c.kind === 'code');
  assert.deepEqual([clips.length, clips.map((c) => c.start), clips[1].code.fields[0].value, clips[0].code.font], [3, [0, 4, 8], 'Scene 2', 'Syne']);
  assert.ok(Object.values(edit.facts.codes).every((c) => c.src && c.mark && !c.plain));
  // other words only: nothing is written again
  const before = asked.length; edit.plan.scenes[1].title = 'Other words';
  await prisma.aiEdit.update({ where: { id }, data: { status: 'working', step: 'draw', claimedAt: null, result: null, plan: JSON.stringify(edit.plan) } });
  const again = await quiet(() => finish(id));
  assert.deepEqual([asked.length - before, again.doc.clips.filter((c) => c.kind === 'code')[1].code.fields[0].value], [0, 'Other words']);
});

const MUSIC = 'Warm sitar and tabla, calm, for a bakery';
/** A video of 9 seconds with AI music, from the building to the end. No editor is there, so only the server's part is in it. */
async function withMusic(how = {}) {
  const { ctx, plan } = material(['bottle', 'person', 'halved'], { options: { music: 'ai', cutout: 'off', ...how.options }, raw: { music: 'cinematic', tune: MUSIC, ...how.raw } }), projectId = `p_music${tables.aiEdit.length}`;
  const { id } = await prisma.aiEdit.create({ data: { userId: 'u1', projectId, status: 'working', step: 'build', title: 'T', language: 'en', credits: 34, prep: JSON.stringify(ctx.prep), facts: JSON.stringify({ seen: ctx.seen }), plan: JSON.stringify(plan), result: '{"checked":true}', input: JSON.stringify({ files: ctx.files, options: ctx.options, wish: ctx.wish, shop: {}, direct: true, model: 'lite', musicCredits: 4, ...how.input }) } });
  return track(id);
}
/** Until the sound is in: the free music and the preview need an editor, which this check has not. */
async function track(id) {
  wake();
  for (const end = Date.now() + 20_000; ; await new Promise((r) => setTimeout(r, 20))) {
    const e = readEdit(tables.aiEdit.find((x) => x.id === id)), doc = JSON.parse(tables.studioProject.find((p) => p.clientId === e.projectId)?.doc || 'null');
    if (e.status === 'failed') throw new Error(e.error);
    if (e.result?.tune === 'free' || e.result?.soundDone?.music) { stopEdit(id); await prisma.aiEdit.update({ where: { id }, data: { status: 'ready' } }); return { edit: e, doc, music: doc.clips.filter((c) => c.audio?.role === 'music') }; }
    if (Date.now() > end) throw new Error(`still at ${e.step}`);
  }
}
const { aiMusicCredits } = await import('@framity/shared/studio/aiEditor');
await check('AI music: what it adds to the price, and what the plan says about it', () => {
  assert.deepEqual([aiMusicCredits({ music: 'ai' }), aiMusicCredits({ music: 'ai' }, [], 15), aiMusicCredits({ music: 'ai' }, [], 600), aiMusicCredits({ music: 'auto' }), aiMusicCredits({ music: 'ai' }, [{ role: 'music' }])], [10, 5, 60, 0, 0]);
  const plan = (music, raw) => material(['bottle'], { options: { music }, raw }).plan;
  assert.deepEqual([plan('ai', { music: 'none' }).music, plan('auto', { music: 'none' }).music, plan('off', { music: 'lofi' }).music, plan('ai', { tune: MUSIC }).tune], ['upbeat', 'none', 'none', MUSIC]);
  const { ctx, plan: p } = material(['bottle']);
  assert.deepEqual([editPlan(p, { aiMusic: true, tune: 'Dhol' }, ctx).music, editPlan(p, { aiMusic: true, tune: 'Dhol' }, ctx).tune, editPlan(p, {}, ctx).music], ['upbeat', 'Dhol', 'none']);
});

let scored;
await check('AI music: made once from the words of the plan, laid under the whole video', async () => {
  scored = await quiet(() => withMusic());
  const { edit, doc, music } = scored, [clip] = music;
  assert.equal(composed.length, 1);
  assert.ok(composed[0].prompt.startsWith(MUSIC) && composed[0].model === 'kyoku' && !composed[0].lyrics && composed[0].bpm === 70, JSON.stringify(composed[0]));
  assert.deepEqual([music.length, clip.start, clip.audio.duck, edit.result.tune, edit.credits, edit.input.musicCredits, used()], [1, 0, true, 'ai', 34, 4, 0]);
  assert.ok(Math.abs(clip.duration - edit.result.duration) < 0.1, `${clip.duration} of ${edit.result.duration}`);
  assert.equal(doc.media.find((m) => m.id === clip.mediaId).made.tool, 'aimusic');
  // a restart: the project is built again, with the same track
  await prisma.aiEdit.update({ where: { id: edit.id }, data: { status: 'working', step: 'build', claimedAt: null } });
  const again = await quiet(() => track(edit.id));
  assert.deepEqual([composed.length, again.music.length, again.music[0].mediaId], [1, 1, clip.mediaId]);
});

await check('AI music: words that are refused get a ready style; no track at all takes no credits', async () => {
  composed.length = 0;
  refuse = (w) => (w.prompt ? 400 : 0);
  const ready = await quiet(() => withMusic({ raw: { tune: 'Like a famous singer' } }));
  assert.deepEqual([composed.map((c) => (c.prompt ? 'words' : c.style)), ready.edit.result.tune, ready.edit.credits], [['words', 'cinematic'], 'ai', 34]);
  refuse = () => 401;
  const none = await quiet(() => withMusic({ raw: { tune: 'Something else' } }));
  assert.deepEqual([none.edit.result.tune, none.edit.credits, none.edit.input.musicCredits, none.music.length], ['free', 30, 0, 0]);
  refuse = () => 0;
  composed.length = 0;
  const plain = await prisma.aiEdit.create({ data: { userId: 'u1', title: 'T', language: 'en', credits: 30, projectId: 'p_plain', status: 'working', step: 'build', result: null, prep: JSON.stringify(ready.edit.prep), plan: JSON.stringify(ready.edit.plan), facts: JSON.stringify({ seen: ready.edit.facts.seen }), input: JSON.stringify({ ...ready.edit.input, musicCredits: 0, options: { ...ready.edit.input.options, music: 'auto' } }) } });
  const free = await quiet(() => finish(plain.id));
  assert.equal(free.edit.result.sound.music.style, 'cinematic');
  assert.equal(composed.length, 0);
});

await check('AI music: another shape keeps the track, a new plan pays for a new one', async () => {
  tables.user[0].role = 'admin';
  composed.length = 0;
  const same = await ask(`/edits/${scored.edit.id}/version`, { shape: '1:1' });
  assert.deepEqual([same.edit?.credits, same.error], [20, undefined]);
  // (before the runner takes it: from the building on, as if its scenes were looked at)
  await prisma.aiEdit.update({ where: { id: same.edit.id }, data: { status: 'working', step: 'build', claimedAt: null, result: '{"checked":true}' } });
  const { music, edit, doc } = await quiet(() => track(same.edit.id));
  assert.deepEqual([composed.length, music.length, edit.result.tune], [0, 1, 'ai']);
  assert.ok(tables.studioMedia.some((m) => m.mediaId === music[0].mediaId && m.projectId === edit.projectId) && doc.media.some((m) => m.id === music[0].mediaId) && music[0].mediaId !== scored.music[0].mediaId);
  const other = await ask(`/edits/${scored.edit.id}/version`, { seconds: 30 });
  stopEdit(other.edit.id);
  assert.deepEqual([other.edit.credits, readEdit(tables.aiEdit.find((x) => x.id === other.edit.id)).facts.tune], [30, undefined]);
});

await check('AI music: in the plan it can be chosen, and the price follows', async () => {
  const { ctx, plan } = material(['bottle', 'person', 'halved'], { raw: { music: 'none' } });
  const { id } = await prisma.aiEdit.create({ data: { userId: 'u1', projectId: 'p_tick', status: 'check', title: 'T', language: 'en', credits: 30, prep: JSON.stringify(ctx.prep), facts: JSON.stringify({ seen: ctx.seen }), plan: JSON.stringify(plan), result: null, input: JSON.stringify({ files: ctx.files, options: ctx.options, wish: ctx.wish, shop: {}, model: 'lite' }) } });
  const put = async (body) => (await (await fetch(`http://127.0.0.1:${server.address().port}/api/ai/edits/${id}/plan`, { method: 'PUT', headers: { cookie: cookieOf(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json()).edit;
  const told = (e) => [e.plan.aiMusic, e.credits, e.plan.music];
  assert.deepEqual(told((await ask(`/edits/${id}`)).edit), [{ on: false, credits: 4 }, 30, 'none']);
  assert.deepEqual(told(await put({ aiMusic: true })), [{ on: true, credits: 4 }, 34, 'upbeat']);
  assert.deepEqual(told(await put({ aiMusic: false })), [{ on: false, credits: 4 }, 30, 'upbeat']);
  await put({ aiMusic: true });
  const made = await ask(`/edits/${id}/make`, {});
  stopEdit(id);
  assert.deepEqual([made.edit?.credits, readEdit(tables.aiEdit.find((x) => x.id === id)).input.musicCredits], [34, 4], made.error);
});

await check('a cutout made by hand still takes its credits', async () => {
  tables.user[0].role = 'user';
  const photo = await flat('#ff0000', 640, 480), { bottle } = jpegs;
  jpegs.bottle = photo;
  assert.equal((await cutOutPhoto(user, photo, { included: true })).credits, 0);
  jpegs.bottle = bottle;
  const other = await flat('#ff0000', 320, 240);
  jpegs.bottle = other;
  const before = used();
  assert.deepEqual([before, (await cutOutPhoto(user, other)).credits, used()], [0, 3, 3]);
  jpegs.bottle = bottle;
});

await check('Lune High costs less: half price when there is room, slips put right in place, few scenes, new credit prices', async () => {
  const { writeScene, patched } = await import('../src/lib/ai/scenes.js'), { makePlan } = await import('../src/lib/ai/plan.js'), { getAiEditor } = await import('../src/lib/settings.js'), { setPauseUnit } = await import('../src/lib/ai/gemini.js');
  // changes: found although the spaces differ, "$&" stays as it is, places that are not there are left out
  assert.equal(patched('a(1);\n  b(2);\nc(3);', '<<<<<<<\nb(2);  \n=======\n  b("$&");\n>>>>>>>\n<<<<<<<\nnone\n=======\nx\n>>>>>>>'), 'a(1);\n  b("$&");\nc(3);');
  assert.equal(patched('a(1);\na(1);', '<<<<<<<\na(1);\n=======\nb\n>>>>>>>'), null); // (twice there: which one?)
  const asked = [], was = process.env.GEMINI_BASE_URL;
  let full = 0, answers = [];
  const google = http.createServer(async (q, r) => {
    const parts = []; for await (const x of q) parts.push(x);
    const body = JSON.parse(Buffer.concat(parts)); asked.push(body);
    if (body.service_tier === 'flex' && full-- > 0) return r.writeHead(503).end('{"error":{"message":"at capacity"}}');
    r.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ service_tier: body.service_tier || 'standard', steps: [{ type: 'model_output', content: [{ type: 'text', text: answers.shift() }] }], usage: { total_input_tokens: 0, total_output_tokens: 1e6 } }));
  });
  await new Promise((r) => google.listen(0, '127.0.0.1', r));
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${google.address().port}`; setPauseUnit(1);
  try {
    const plan = { title: 'T', look: { colors: ['#111111', '#ffffff'], font: 'Inter', people: [] }, facts: { products: [], offer: {} }, scenes: [{ id: 's1', type: 'code', shows: 'A boat', title: '', text: '', files: [], seconds: 3 }] };
    const about = { shape: '9:16', seconds: 3, media: [], cast: '' }, code = 'function draw(ctx, t, s) {\n  circle(ctx, 10, 10, 5, { fill: s.f.c1 });\n}';
    const job = { cost: 0 }, who = { model: 'gemini-helium', job, flex: true };
    answers = [code];
    assert.ok((await writeScene(plan, plan.scenes[0], who, about)).includes('circle(ctx, 10'));
    assert.equal(job.cost, 3.75); // a million written, half price
    full = 3; answers = [code];
    await writeScene(plan, plan.scenes[0], who, about);
    assert.deepEqual([asked.slice(1).map((b) => b.service_tier || 'usual'), job.cost], [['flex', 'flex', 'flex', 'usual'], 11.25]);
    asked.length = 0; full = 0;
    answers = [code.replace('5, {', '5, { ('), '<<<<<<<\n  circle(ctx, 10, 10, 5, { ( fill: s.f.c1 });\n=======\n  circle(ctx, 10, 10, 6, { fill: s.f.c1 });\n>>>>>>>'];
    assert.ok((await writeScene(plan, plan.scenes[0], who, about))?.includes('10, 6, {'));
    assert.deepEqual([asked.length, asked[1].generation_config.thinking_level], [2, 'low']);
    // as many scenes as the price of the length covers; the user's own footage sets its own number
    const most = async (seconds, files = []) => { asked.length = 0; answers = ['{}', '{}']; const { ctx } = material([]); await makePlan({ ...ctx, files, wish: 'A story of a boat', options: { ...ctx.options, seconds } }, { model: 'gemini-helium', job: {} }).catch(() => {}); const sent = asked.find((b) => b.response_format?.schema?.properties.scenes), form = sent.response_format.schema.properties.scenes;
      assert.ok(!form.maxItems && (form.minItems || 0) <= 5, 'Google refuses a form with a longer list'); return /(\d+ to \d+|At least \d+) scenes/.exec(JSON.stringify(sent.input))?.[1]; };
    assert.deepEqual([await most(15), await most(30), await most(60), await most(0), await most(30, [{ id: 'm1', name: 'a.mp4', kind: 'video', role: 'auto' }])], ['3 to 4', '6 to 7', '12 to 14', '5 to 7', 'At least 8']);
  } finally {
    process.env.GEMINI_BASE_URL = was; setPauseUnit(1000); google.close();
  }
  // prices saved before: the old ones follow, one the admin chose stays
  const row = await prisma.setting.findUnique({ where: { id: 'aiEditor' } }), prices = async (values) => { await prisma.setting.upsert({ where: { id: 'aiEditor' }, create: { id: 'aiEditor', value: JSON.stringify(values) }, update: { value: JSON.stringify(values) } }); const a = await getAiEditor(); return [a.videoCredits, a.videoCredits30, a.videoCredits60, a.replanCredits]; };
  assert.deepEqual(await prices({ prices: 2, videoCredits: 150, videoCredits30: 200, videoCredits60: 380, replanCredits: 40 }), [75, 200, 280, 15]);
  assert.deepEqual(await prices({ videoCredits: 80 }), [75, 150, 280, 15]);
  assert.deepEqual(await prices({ prices: 3, videoCredits: 150 }), [150, 150, 280, 15]);
  if (row) await prisma.setting.update({ where: { id: 'aiEditor' }, data: { value: row.value } });
  // the smallest paid plan is enough for two
  const { DEFAULT_PLANS, planWorth } = await import('@framity/shared/billing').catch(() => import('@framity/shared'));
  assert.equal(planWorth(DEFAULT_PLANS.find((p) => p.code === 'mini'), { video: 75, liteVideo: 30 }).highVideos, 2);
  // the profit table in Admin -> Costs
  const { highEconomics } = await import('@framity/shared'), left = (code) => { const h = highEconomics(DEFAULT_PLANS.find((p) => p.code === code), {}, 75); return h && [h.videos, h.none, h.half, h.all].map(Math.round); };
  assert.deepEqual([left('free'), left('mini'), left('lite'), left('plus'), left('pro27')].map((x) => x && [x[0], x[3]]), [null, [2, 53], [3, 75], [4, 170], [8, 329]]);
});

await check('Lune High: so many videos a month, longer ones count more, bought credits do not add any', async () => {
  const { highLeft, countHigh } = await import('../src/lib/ai/credits.js'), { highVideoCount } = await import('@framity/shared/studio/aiEditor'), { highLimit, planWorth, sellsYearly, DEFAULT_PLANS } = await import('@framity/shared');
  assert.deepEqual([15, 20, 30, 0, 60].map(highVideoCount), [1, 2, 2, 2, 4]);
  // 0 is no limit, a plan from before has the default of its code, one that is not sold any more has none
  assert.deepEqual([highLimit({ code: 'plus', aiModels: 'all' }), highLimit({ code: 'plus', aiModels: 'all', highVideos: 0 }), highLimit({ code: 'plus', aiModels: 'all', highVideos: 9 }), highLimit({ code: 'creator', aiModels: 'all' }), highLimit({ code: 'free', aiModels: 'lite' })], [4, null, 9, null, 0]);
  assert.deepEqual([planWorth(DEFAULT_PLANS.find((p) => p.code === 'pro27'), { video: 75 }).highVideos, sellsYearly(DEFAULT_PLANS)], [8, false]);
  const me = tables.user[0], before = { ...me };
  tables.aiSpend.length = 0; // (what the check before this one spent)
  Object.assign(me, { role: 'user', plan: 'plus', planExpiresAt: new Date(Date.now() + 9e8), creditsUsed: 0, topupCredits: 5000, usageResetAt: new Date(), highUsed: 4, highAt: new Date(2020, 1, 1) });
  const plus = { code: 'plus', aiModels: 'all' };
  assert.deepEqual(await highLeft(me.id, plus), { limit: 4, left: 4 }); // (another month)
  await countHigh(me.id, 15);
  await countHigh(me.id, 30);
  assert.deepEqual([me.highUsed, await highLeft(me.id, plus)], [3, { limit: 4, left: 1 }]);
  const { id } = await ask('/edits', { projectId: 'p_limit' }), wish = { wish: 'A video for my bakery' }, start = (seconds, model = 'high') => ask(`/edits/${id}/start`, { ...wish, model, options: { ...wish.options, seconds } });
  const long = await start(30);
  assert.ok(long.status === 403 && /counts as 2/.test(long.error) && /1 of the 4/.test(long.error), JSON.stringify(long).slice(0, 300));
  const short = await start(15);
  assert.equal(short.edit?.credits, 75, short.error);
  // one that is being made counts, itself not
  stopEdit(id);
  await prisma.aiEdit.update({ where: { id }, data: { status: 'cancelled' } });
  const busy = await prisma.aiEdit.create({ data: { userId: me.id, projectId: 'p_busy', status: 'working', charged: false, free: false, credits: 75, claimedAt: new Date(Date.now() + 9e8), input: JSON.stringify({ model: 'high', options: { seconds: 15 } }) } }); // (nobody takes it up)
  assert.deepEqual([(await highLeft(me.id, plus)).left, (await highLeft(me.id, plus, busy.id)).left], [0, 1]);
  const other = await ask('/edits', { projectId: 'p_limit2' });
  const none = await ask(`/edits/${other.id}/start`, { ...wish, model: 'high', options: { ...wish.options, seconds: 15 } });
  assert.ok(none.status === 403 && /all 4 videos/.test(none.error), none.error);
  const lite = await ask(`/edits/${other.id}/start`, { ...wish, model: 'lite' });
  assert.equal(lite.edit?.model, 'lite', lite.error);
  stopEdit(other.id);
  await prisma.aiEdit.updateMany({ where: { id: { in: [id, other.id, busy.id] } }, data: { status: 'cancelled' } });
  Object.assign(me, { highUsed: null, highAt: null }, before);
  // the plans already saved: new prices once, what an admin chose stays
  const { highLimits } = await import('../src/lib/migrate.js'), saved = tables.plan.splice(0), row = (code, m, y) => ({ id: code, code, name: code, priceMonthly: m, priceYearly: y, creditsPerMonth: 1, features: [] });
  tables.plan.push(row('mini', 99, 990), row('lite', 189, 1990), row('pro27', 799, 5000), row('creator', 1299, 12990));
  await highLimits();
  assert.deepEqual(tables.plan.map((p) => [p.code, p.priceMonthly, p.priceYearly, p.highVideos]), [['mini', 149, 0, 2], ['lite', 189, 0, 3], ['pro27', 799, 5000, 8], ['creator', 1299, 12990, undefined]]);
  tables.plan[0].priceMonthly = 99;
  await highLimits();
  assert.equal(tables.plan[0].priceMonthly, 99);
  tables.plan.splice(0, 9, ...saved);
});

console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
