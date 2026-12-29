// Checks projects with many videos, their styles, the users' own skills and the suggestions, through the real
// routes, with the tables in memory. No database, no model, no internet:
//   npm run check:campaigns
import assert from 'node:assert/strict';
import { memoryDb } from './memory-db.js';

process.env.DATABASE_URL = 'mongodb://127.0.0.1:1/campaign-check?serverSelectionTimeoutMS=300&connectTimeoutMS=300';
process.env.CUEITO_API_KEY = '';
process.env.GEMINI_API_KEY = '';
await import('./load-env.js');
Object.assign(process.env, { CUEITO_API_KEY: '', GEMINI_API_KEY: '' });
const { prisma } = await import('../src/db.js');
const { tables, table } = memoryDb();
for (const name of ['campaign', 'campaignStyle', 'userSkill', 'user', 'plan', 'setting', 'appSetting', 'aiEdit', 'aiRequest', 'aiProfile', 'aiSkill', 'aiSpend', 'usageEvent', 'studioProject', 'studioMedia', 'studioMember', 'storageFile', 'project', 'folder', 'brandKit', 'brandAsset']) Object.defineProperty(prisma, name, { value: table(name), configurable: true });
const { createApp } = await import('../src/app.js');
const { default: jwt } = await import('jsonwebtoken');
const { config } = await import('../src/config.js');
const { newProject, makeClip } = await import('@framity/shared/studio/model');
const { suggestFor } = await import('../src/lib/suggest.js');
const { chooseSkills } = await import('../src/lib/ai/skills/mine.js');
const { skillNote } = await import('../src/lib/ai/assistant.js');
const { cleanStyle, keepStyle, styleForPlan, styleOfEdit } = await import('../src/lib/campaignStyle.js');

let bad = 0;
const check = async (name, run) => { try { await run(); console.log(`ok   ${name}`); } catch (err) { bad++; console.error(`FAIL ${name}\n     ${err.stack?.split('\n').slice(0, 8).join('\n     ')}`); } };
for (const id of ['ann', 'bob']) await prisma.user.create({ data: { id, email: `${id}@example.com`, name: id, status: 'active', emailVerified: new Date(), sessionVersion: 0, plan: 'pro', role: 'user', creditsUsed: 0, bonusCredits: 0, topupCredits: 0, usageResetAt: new Date() } });
const server = createApp().listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const as = (id) => async (method, path, body) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method, headers: { 'Content-Type': 'application/json', Origin: config.appOrigin, Cookie: `capflow_session=${jwt.sign({ sub: id, v: 0 }, config.sessionSecret, { algorithm: 'HS256', expiresIn: '1h' })}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
};
const ann = as('ann'), bob = as('bob');
const LOOK = { art: 'Paper cut-outs on warm wood', colors: ['#2a0a1c', '#7a1432', '#ff9a2e', '#ffd166'], font: 'Anton', world: 'A brass lamp', motion: 'Slow, then a snap', people: [{ name: 'meera', skin: '#b97a50', shirt: '#7a1432' }] };
const aiVideo = (userId, projectId, more = {}) => prisma.aiEdit.create({ data: { userId, projectId, title: 'First', status: 'ready', hidden: false, charged: true, credits: 75, input: JSON.stringify({ model: 'high', options: { shape: '9:16', voice: 'asha', music: 'ai' }, files: [] }), plan: JSON.stringify({ title: 'First', hooks: ['Look'], facts: {}, style: 'cinematic', look: LOOK, tune: 'Sitar and soft drums', music: 'calm', scenes: [{ id: 's1', seconds: 4, shows: 'SECRET SCENE' }, { id: 's2', seconds: 6 }] }), result: JSON.stringify({ duration: 10 }), prep: null, facts: null, updatedAt: new Date(), ...more } });
let camp;

await check('a project is made, changed and only seen by its owner', async () => {
  assert.equal((await ann('POST', '/campaigns', { name: ' ' })).status, 400);
  ({ campaign: camp } = await ann('POST', '/campaigns', { name: 'Diwali sale', kind: 'ads', brief: { about: 'Kurtas for men', offer: '30% off', evil: 'x' }, kitId: 'not-mine' }));
  assert.deepEqual([camp.name, camp.kind, camp.brief, camp.kitId], ['Diwali sale', 'ads', { about: 'Kurtas for men', offer: '30% off' }, '']);
  for (const [m, p, b] of [['GET', ''], ['PATCH', '', { name: 'Mine' }], ['DELETE', ''], ['POST', '/videos', {}], ['POST', '/styles', { projectId: 'p_x' }], ['POST', '/folder', {}]]) assert.equal((await bob(m, `/campaigns/${camp.id}${p}`, b)).status, 404, `${m} ${p}`);
  assert.deepEqual((await bob('GET', '/campaigns')).campaigns, []);
});
await check('videos of every kind go in, count once, and come out again', async () => {
  const { id } = await ann('POST', `/campaigns/${camp.id}/videos`, { name: 'Reel 1', aspect: '1:1' });
  assert.equal(JSON.parse(tables.studioProject.find((p) => p.clientId === id).doc).settings.aspect, '1:1');
  await prisma.project.create({ data: { id: 'cap1', userId: 'ann', title: 'Talk', status: 'ready', updatedAt: new Date() } });
  await prisma.project.create({ data: { id: 'cap2', userId: 'bob', title: 'His', status: 'ready', updatedAt: new Date() } });
  await aiVideo('ann', 'p_ai1');
  assert.equal((await ann('POST', '/campaigns/move', { to: camp.id, videos: [{ kind: 'captions', id: 'cap1' }, { kind: 'captions', id: 'cap2' }, { kind: 'ai', id: tables.aiEdit[0].id }] })).moved, 2);
  assert.equal(tables.project.find((p) => p.id === 'cap2').campaignId, undefined, 'the video of somebody else stays where it is');
  let page = await ann('GET', `/campaigns/${camp.id}`);
  assert.deepEqual([page.videos.length, page.credits], [3, 75]);
  // the AI video is opened in the Studio: still one video
  await prisma.studioProject.create({ data: { userId: 'ann', clientId: 'p_ai1', name: 'First', campaignId: camp.id, docUpdatedAt: 5, version: 1, capflowIds: [], clipCount: 1, settings: '{}', doc: JSON.stringify(newProject({ name: 'First' })) } });
  page = await ann('GET', `/campaigns/${camp.id}`);
  assert.deepEqual([page.videos.length, page.videos.find((v) => v.id === 'p_ai1').model], [3, 'high']);
  assert.equal((await ann('GET', '/campaigns')).campaigns[0].videos, 3);
  await ann('POST', '/campaigns/move', { to: null, videos: [{ kind: 'studio', id: 'p_ai1' }] });
  assert.deepEqual([tables.aiEdit[0].campaignId, (await ann('GET', '/campaigns')).campaigns[0].videos], [null, 2]);
  assert.equal((await ann('POST', '/campaigns/move', { to: 'nope', videos: [{ kind: 'studio', id: 'p_ai1' }] })).status, 404);
});
await check('saving in the editor does not take a video out of its project', async () => {
  const row = tables.studioProject.find((p) => p.campaignId === camp.id), doc = JSON.parse(row.doc);
  assert.equal((await ann('PUT', `/studio/projects/${row.clientId}`, { doc: { ...doc, name: 'Renamed' }, baseVersion: row.version })).status, 200);
  assert.deepEqual([row.name, row.campaignId], ['Renamed', camp.id]);
});
await check('a style keeps the look and the sound, never the scenes', async () => {
  const { style } = await ann('POST', `/campaigns/${camp.id}/styles`, { editId: tables.aiEdit[0].id });
  assert.deepEqual([style.look.colors, style.look.font, style.options.voice, style.tune, style.base], [LOOK.colors, 'Anton', 'asha', 'Sitar and soft drums', 'cinematic']);
  assert.ok(!JSON.stringify(style).includes('SECRET SCENE') && !styleForPlan(style.name, style).includes('SECRET SCENE'));
  assert.equal((await ann('GET', `/campaigns/${camp.id}`)).campaign.styleId, style.id, 'new videos get it');
  const { style: changed } = await ann('PATCH', `/campaigns/${camp.id}/styles/${style.id}`, { look: { colors: ['#000000', '#ffffff', '#00ff00', 'red'] }, name: 'Green' });
  assert.deepEqual([changed.name, changed.look.colors, changed.look.art], ['Green', ['#000000', '#ffffff', '#00ff00'], LOOK.art]);
  assert.equal((await bob('PATCH', `/campaigns/${camp.id}/styles/${style.id}`, { name: 'x' })).status, 404);
});
await check('a model that changes the look of a series is held to it', () => {
  const s = cleanStyle(styleOfEdit({ plan: { style: 'story', look: LOOK, scenes: [{ seconds: 4 }] }, input: { options: {} }, result: {} }));
  const got = keepStyle({ art: 'Neon', colors: ['#111111', '#222222', '#333333'], font: 'Inter', world: 'A kite', motion: '', people: [{ name: 'meera', shirt: '#00ff00' }, { name: 'ravi' }] }, s);
  assert.deepEqual([got.art, got.colors, got.font, got.world, got.people[0].shirt, got.people[1].name], [LOOK.art, LOOK.colors, 'Anton', 'A kite', '#7a1432', 'ravi']);
  assert.equal(keepStyle({ font: 'Mukta', colors: [] }, s, 'hi').font, 'Mukta', 'Hindi keeps a font that has its letters');
});
await check('deleting a project keeps its videos', async () => {
  const other = (await ann('POST', '/campaigns', { name: 'Short' })).campaign, { id } = await ann('POST', `/campaigns/${other.id}/videos`, {});
  await ann('DELETE', `/campaigns/${other.id}`);
  assert.equal(tables.studioProject.find((p) => p.clientId === id).campaignId, null);
});
await check('own skills: saved, held to their length, picked first, and never for somebody else', async () => {
  assert.match((await ann('POST', '/skills', { name: 'Big', text: 'word '.repeat(2000) })).error, /too long/);
  const { skill } = await ann('POST', '/skills', { name: 'Reel rules', words: 'diwali offer, ab, my reel', text: '- Captions in yellow\n- Hook in the first two seconds' });
  assert.deepEqual(skill.words, ['diwali offer', 'my reel']);
  const pick = (userId, more = {}) => chooseSkills({ userId, text: 'Make a festival offer reel for Diwali, my reel, flat 30% off', place: 'high', most: 2, ...more });
  const mine = await pick('ann');
  assert.deepEqual([mine[0].name, mine[0].why, mine.some((s) => s.id === 'festival-offer')], ['Reel rules', 'mine', true]);
  assert.ok(!(await pick('bob')).some((s) => s.mine));
  assert.ok(!(await pick('ann', { off: [skill.id] })).some((s) => s.mine), 'taken off');
  assert.equal((await pick('ann', { use: ['smooth-motion'] }))[0].why, 'chosen');
  assert.equal((await chooseSkills({ userId: 'ann', text: 'something else', place: 'lite', most: 1, campaign: { skillIds: [skill.id] } }))[0].why, 'project');
  assert.match(skillNote(mine, false), /the user's own way[\s\S]*Captions in yellow/);
  for (const [m, b] of [['PATCH', { name: 'His' }], ['DELETE']]) assert.equal((await bob(m, `/skills/${skill.id}`, b)).status, 404);
  await ann('PATCH', `/skills/${skill.id}`, { enabled: false });
  assert.ok(!(await pick('ann')).some((s) => s.mine), 'switched off');
  await ann('PATCH', `/campaigns/${camp.id}`, { skillIds: [skill.id] });
  await ann('DELETE', `/skills/${skill.id}`);
  assert.deepEqual((await ann('GET', `/campaigns/${camp.id}`)).campaign.skillIds, []);
});
await check('a wish without the words of any skill still gets help from the library', async () => {
  for (const text of ['make it go viral', 'make my reel more engaging', 'isko viral banao', 'वीडियो को बेहतर बनाओ']) assert.ok((await chooseSkills({ userId: 'ann', text, place: 'editor' })).length, text);
});

await check('the same look is not kept twice, unless asked, and the list says what styles there are', async () => {
  const { campaign: c } = await ann('POST', '/campaigns', { name: 'Twice' }), e = await aiVideo('ann', 'p_twice');
  const one = (await ann('POST', `/campaigns/${c.id}/styles`, { editId: e.id, reuse: true })).style, two = (await ann('POST', `/campaigns/${c.id}/styles`, { editId: e.id, reuse: true })).style, three = (await ann('POST', `/campaigns/${c.id}/styles`, { editId: e.id })).style;
  assert.equal(one.id, two.id);
  assert.notEqual(one.id, three.id);
  const listed = (await ann('GET', '/campaigns')).campaigns.find((x) => x.id === c.id);
  assert.ok(listed.styles.length === 2 && listed.styles[0].colors.length >= 2 && listed.styleId === three.id, JSON.stringify(listed));
  await ann('POST', '/campaigns/move', { to: c.id, videos: [{ kind: 'ai', id: e.id }] });
  const { saveAiEditor } = await import('../src/lib/settings.js');
  await saveAiEditor({ enabled: true });
  process.env.GEMINI_API_KEY = 'not-used'; // (the page is open only where there is a model; nothing is asked of it)
  const page = await ann('GET', `/ai/edits/${e.id}`);
  process.env.GEMINI_API_KEY = '';
  assert.equal(page.edit?.campaign?.id, c.id, `moved later: its page knows ${JSON.stringify(page).slice(0, 300)}`);
  await ann('DELETE', `/campaigns/${c.id}`);
});

await check('the library is there for users, a file becomes a skill, and 30 are the most', async () => {
  const { library, most } = await ann('GET', '/skills');
  assert.ok(library.length > 50 && library.every((s) => s.name && s.about && !s.text), 'without the texts');
  assert.ok((await ann('GET', `/skills/library/${library[0].id}`)).skill.text.length > 20);
  const { skill } = await ann('POST', '/skills/shape', { text: '---\nname: calm-cuts\ndescription: Slow edits\n---\n# Rules\nCut only on breaths. Never use zooms.' });
  assert.deepEqual([skill.name, skill.about], ['calm cuts', 'Slow edits']);
  for (let i = 0; i < most; i++) assert.equal((await bob('POST', '/skills', { name: `S ${i}`, text: 'Always cut on the beat' })).status, 201);
  assert.equal((await bob('POST', '/skills', { name: 'More', text: 'Always cut on the beat' })).status, 400);
});
await check('suggestions: three at most, with a reason and a price, and only what is missing', () => {
  const doc = newProject({ name: 'T' }), main = doc.tracks.find((t) => t.main) || doc.tracks[0];
  assert.deepEqual(suggestFor(doc, { music: true }), [], 'an empty project gets none');
  doc.media.push({ id: 'm_1', name: 'a.mp4', type: 'video', duration: 30, hasAudio: true });
  doc.clips.push(makeClip('video', { trackId: main.id, mediaId: 'm_1', start: 0, duration: 30 }));
  const got = suggestFor(doc, { music: true, voice: true, brand: ['#ff5533'] });
  assert.ok(got.length === 3 && got.every((s) => s.why && s.say && s.tool && Number.isFinite(s.credits)), JSON.stringify(got));
  assert.deepEqual([got[0].id, got[0].credits, got.find((s) => s.id === 'ai-music').credits], ['captions', 5, 10]);
  doc.clips.push(makeClip('audio', { trackId: main.id, start: 0, duration: 30, audio: { ...doc.clips[0].audio, role: 'music' } }));
  assert.ok(!suggestFor(doc, { music: true }).some((s) => /music/.test(s.id)));
});
server.close();
console.log(bad ? `\n${bad} failed` : '\nAll good');
process.exit(bad ? 1 : 0);
