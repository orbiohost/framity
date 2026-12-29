// Makes the AI videos: takes each one (AiEdit) through its steps, one after the other. Every step
// writes down what it made, so after a restart, or when this server stops half-way, the next one goes
// on from there and nothing is paid for twice.
//
//   prepare   the worker opens the files: small copies, words, beat, picture changes (ai_prepare.py)
//   look      Gemini looks at the small copies (facts.js), which are then deleted
//   plan      Gemini fills in the plan (plan.js); the user looks at it, unless they asked not to
//   voice     the AI voice, when the plan has one
//   cutout    product photos without their background, for the cards (cutouts.js)
//   draw      the AI writes each scene as code (scenes.js)
//   build     the Studio project (build.js), and AI music as long as it (tune.js)
//   check     every scene is run and looked at; what fails or looks weak is written again (and review.js for scenes of footage)
//   sound     music and effects: AI music is only laid in, all else is made by an editor
//   preview   the small video on the page, and the cover
//
// The last three need an editor (AI music does not): the one on the server (mcp/hidden.js), else the page of the user
// opens one (result.needsEditor). Without either the video is finished without them, and
// finishVideo() makes up for it when the page is open.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { AI_LIMITS, styleOf, priceAt } from '@framity/shared/studio/aiEditor';
import { projectDuration, uid } from '@framity/shared/studio/model';
import { DEFAULT_VOICE } from '@framity/shared/studio/voices';
import { prisma } from '../../db.js';
import { HttpError } from '../errors.js';
import { ask } from '../mcp/editorLink.js';
import { addFiles, mediaEntry } from '../mcp/mediaTools.js';
import { MAX_SECONDS, startPreview } from '../mcp/previews.js';
import { serverWork } from '../mcp/serverWork.js';
import { TOOLS_BY_NAME } from '../mcp/tools.js';
import { cutOutPhoto, hasCutout } from '../photoCutout.js';
import { deleteKeys, getObject, putFile, userKey } from '../r2.js';
import { GOOGLE_MODEL, getAiEditor } from '../settings.js';
import { deleteUnusedKeys } from '../storage.js';
import { charge, cleanLine, hasVoice, speak } from '../speech.js';
import { loadProject, openEditors, parseJson, saveProject } from '../studioProjects.js';
import { buildVideo } from './build.js';
import { photosToCut, trimCutout } from './cutouts.js';
import { lookAtFiles } from './facts.js';
import { countHigh, videoPrices } from './credits.js';
import { fill, makePlan } from './plan.js';
import { fetchProduct } from './productLink.js';
import { AiBusy } from './gemini.js';
import { reviewVideo } from './review.js';
import { LUNE } from './lune.js';
import { direct, fixScene, headOf, isCode, markOf, mediaOf, fieldsOf, safeScene, writeCast, writeScene } from './scenes.js';
import { addVideo } from './spend.js';
import { makeTune, placeTune, settled, tuneCredits, wantsTune } from './tune.js';

const MAX_ACTIVE = 12; // most of the time they wait for others: Google, the voice, an editor
const BEAT_MS = 20_000;
const LOST_MS = 90_000; // no sign of life for so long: whoever worked on it is gone
const PREPARE_MS = 40 * 60_000;
const MAX_TRIES = 3;
const MAX_COST = 2; // dollars for one video, far above a normal one
const DRAW_AT_ONCE = { [LUNE]: 3, other: 5 };
const GOOD = 7; // of 10: a scene the art director is happy with
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const active = new Map(); // id -> { userId, stop }

/** The steps' data of a row, read. */
export const readEdit = (row) => ({ ...row, input: parseJson(row.input, {}), prep: parseJson(row.prep), facts: parseJson(row.facts, {}), plan: parseJson(row.plan), result: parseJson(row.result, {}) });

const TEXTS = ['input', 'prep', 'prepFiles', 'facts', 'plan', 'result'];
export async function writeEdit(id, data) {
  const out = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, TEXTS.includes(k) && v !== null && typeof v !== 'string' ? JSON.stringify(v) : v]));
  return prisma.aiEdit.update({ where: { id }, data: out });
}

class Stopped extends Error {}
/** Not even a plain scene can be drawn: the fault is ours, and nobody gets (or pays for) a black video. */
class NothingDrawn extends HttpError { constructor() { super(503, 'The scenes could not be drawn just now. Nothing was charged. Try again in a while.'); } }

/** What an edit is made with: files, what is known of them, the wish. */
export function contextOf(edit) {
  const { input, facts } = edit;
  return { files: input.files || [], prep: edit.prep || [], seen: facts?.seen || {}, wish: input.wish || '', options: input.options, shop: input.shop, brand: input.brand, link: facts?.link || null, styles: input.styles || [], userId: edit.userId, campaign: input.campaign || null, skillUse: input.skills?.use || [], skillOff: input.skills?.off || [] };
}

/** Start it, or go on with it. Does nothing when it is being worked on or others go first. */
export function wake() {
  clearTimeout(wake.timer);
  wake.timer = setTimeout(() => look().catch((err) => console.error('ai: could not look for work', err.message)), 50);
  wake.timer.unref?.();
}

async function look() {
  if (active.size >= MAX_ACTIVE) return;
  const lost = new Date(Date.now() - LOST_MS);
  const rows = await prisma.aiEdit.findMany({
    where: { status: 'working', OR: [{ claimedAt: null }, { claimedAt: { lt: lost } }] },
    orderBy: { createdAt: 'asc' }, take: 100, select: { id: true, userId: true, claimedAt: true, createdAt: true },
  });
  rows.sort((a, b) => a.createdAt - b.createdAt);
  for (const row of rows) {
    if (active.size >= MAX_ACTIVE) break;
    if (active.has(row.id) || [...active.values()].filter((a) => a.userId === row.userId).length >= AI_LIMITS.atOnce) continue;
    // only one server gets it
    const { count } = await prisma.aiEdit.updateMany({ where: { id: row.id, status: 'working', claimedAt: row.claimedAt }, data: { claimedAt: new Date(), tries: { increment: 1 } } });
    if (!count) continue;
    const me = { userId: row.userId, stopped: false };
    active.set(row.id, me);
    run(row.id, me).catch((err) => console.error('ai: runner', row.id, err)).finally(() => { active.delete(row.id); wake(); });
  }
}

export function startRunner() {
  setInterval(() => wake(), 15_000).unref();
  setInterval(() => tidy().catch((err) => console.warn('ai: clean-up', err.message)), 6 * 3600_000).unref();
  wake();
}

/** The user pressed Stop, or deleted it. */
export const stopEdit = (id) => { const a = active.get(id); if (a) a.stopped = true; };

async function run(id, me) {
  let edit = readEdit(await prisma.aiEdit.findUnique({ where: { id } }));
  const user = await prisma.user.findUnique({ where: { id: edit.userId } });
  const job = { id, cost: edit.cost || 0 };
  const alive = setInterval(() => prisma.aiEdit.update({ where: { id }, data: { claimedAt: new Date() } }).catch(() => {}), BEAT_MS);
  const s = {
    user, job, settings: await getAiEditor(),
    get edit() { return edit; },
    async save(data) {
      if (me.stopped) throw new Stopped();
      edit = readEdit(await writeEdit(id, { ...data, cost: job.cost }));
      if (edit.status === 'cancelled') throw new Stopped();
      if (job.cost > MAX_COST) throw new HttpError(422, 'This video became too much work for one go. Try it with fewer or shorter files.');
      return edit;
    },
    report: null, leave: null, noEditor: false, stopped: () => me.stopped,
  };
  let last = 0;
  s.report = (progress, note) => {
    if (Date.now() - last < 700 && progress < 1) return;
    last = Date.now();
    prisma.aiEdit.update({ where: { id }, data: { progress: Math.max(0, Math.min(1, progress)), ...(note ? { note } : {}) } }).catch(() => {});
  };
  try {
    if (!user) throw new Stopped();
    if (edit.tries > MAX_TRIES + 1) throw new Error('it stopped too many times');
    for (let step = edit.step || 'prepare'; step;) {
      await s.save({ step, progress: 0, note: null });
      step = await STEPS[step](s);
      if (step) await s.save({ step, tries: 1 }); // a step that is done counts as a fresh start
    }
  } catch (err) {
    if (err instanceof Stopped) return;
    const known = err instanceof HttpError && err.status !== 500;
    if (!known) console.error('ai: video failed', id, edit.step, err);
    const row = await prisma.aiEdit.updateMany({
      where: { id, status: 'working' },
      data: { status: 'failed', cost: job.cost, claimedAt: null, error: known ? err.message : 'Something went wrong on our side. Nothing was taken from your credits. Please try again.' },
    });
    if (row.count) await dropCopies(edit);
  } finally {
    clearInterval(alive);
    s.leave?.();
  }
}

const dropCopies = async (edit) => {
  const keys = (edit.prep || []).map((p) => p.small).filter(Boolean);
  if (keys.length) await deleteKeys(keys).catch((err) => console.warn('ai: small copies not deleted', err.message));
};

/** Who writes the plan. Videos from before there was a choice were made with Lune High. */
export const plannerOf = (settings, input) => (input.model === 'lite' ? { model: settings.liteModel, lite: true } : { model: GOOGLE_MODEL });

// ---- the steps: each returns the next one, or null at the end ---

const STEPS = {
  async prepare(s) {
    const { edit } = s;
    if (edit.input.link && !edit.facts.link) {
      s.report(0.02, 'Reading the product page');
      await takeLink(s);
    }
    const files = s.edit.input.files;
    if (!s.edit.prepStatus) {
      const rows = await prisma.studioMedia.findMany({ where: { userId: edit.userId, mediaId: { in: files.map((f) => f.id) } } });
      const keys = new Map(rows.map((r) => [r.mediaId, r.key]));
      const list = files.filter((f) => keys.has(f.id)).map((f) => ({ id: f.id, key: keys.get(f.id), kind: f.kind, role: f.role }));
      if (!list.length) { await s.save({ prep: [], prepStatus: 'done' }); return 'look'; }
      await s.save({ prepFiles: list, prepStatus: 'queued', prepDone: 0, prepTries: 0, prepAt: new Date() });
    }
    const began = Date.now();
    for (;;) {
      const row = await prisma.aiEdit.findUnique({ where: { id: edit.id } });
      if (row.prepStatus === 'done') break;
      if (row.prepStatus === 'failed') throw new HttpError(422, 'We could not open these files. Try again, or use other files.');
      if (Date.now() - began > PREPARE_MS) throw new HttpError(504, 'Opening the files took too long. Try again with smaller or shorter files.');
      await s.save({ progress: row.prepDone || 0, note: row.prepStatus === 'queued' ? 'Waiting for a free place' : 'Opening your files and listening to them' });
      await wait(1200);
    }
    const { prep } = await s.save({ progress: 1 });
    const footage = prep.reduce((sum, p) => sum + (p.kind === 'video' || p.kind === 'audio' ? p.duration || 0 : 0), 0);
    if (footage > AI_LIMITS.footageSeconds * 1.02) throw new HttpError(422, `These files are ${Math.ceil(footage / 60)} minutes long together. At most ${AI_LIMITS.footageSeconds / 60} minutes at a time.`);
    if (prep.length && prep.every((p) => p.error)) throw new HttpError(422, 'None of these files could be opened. Try MP4, MOV, JPG, PNG, MP3 or WAV.');
    return 'look';
  },

  async look(s) {
    const { edit } = s, { files } = edit.input;
    if (!edit.facts.seen) {
      const seen = await lookAtFiles(files, edit.prep, { model: plannerOf(s.settings, edit.input).model, job: s.job, report: s.report });
      await s.save({ facts: { ...edit.facts, seen }, prep: edit.prep });
    }
    await dropCopies(edit);
    return 'plan';
  },

  async plan(s) {
    const { edit } = s;
    if (!edit.plan) {
      s.report(0.1, 'Thinking about the best way to show this');
      // in a series only its own videos count, and more of them: the look is the same, so the ideas have to differ
      const series = edit.input.campaign?.style && edit.campaignId;
      const before = await prisma.aiEdit.findMany({ where: { userId: edit.userId, id: { not: edit.id }, plan: { not: null }, ...(series ? { campaignId: edit.campaignId } : {}) }, orderBy: { createdAt: 'desc' }, take: series ? 10 : 5, select: { plan: true } });
      const recent = edit.parentId ? [] : before.map((r) => parseJson(r.plan)).filter((p) => p?.look).map((p) => (series ? `${p.title}: ${p.idea || p.why || ''} It opens with: ${p.scenes?.[0]?.shows || p.scenes?.[0]?.title || ''}` : `${p.title}: ${p.idea || p.why || ''} Look: ${p.look.art}`).slice(0, 260));
      const plan = await makePlan({ ...contextOf(edit), recent }, { ...plannerOf(s.settings, edit.input), job: s.job, change: edit.input.change, previous: edit.input.previous });
      await s.save({ plan, title: plan.title, skills: s.job.skills || [] });
    }
    const { plan, input } = s.edit;
    // (who asked not to be shown the plan is only stopped by something that could be wrong, never by a question of taste)
    const doubt = plan.questions.some((q) => !input.direct || q.about) || plan.facts.products.some((p) => p.check);
    // (AI music for a much longer video than its price was given for: the user sees the new price first)
    const dearer = !s.edit.free && tuneCredits(s.edit) > (input.musicCredits || 0) * 1.5;
    if (!input.direct || doubt || dearer) {
      await s.save({ status: 'check', progress: 1, claimedAt: null, note: null });
      return null;
    }
    return 'voice';
  },

  async voice(s) {
    const { edit } = s, { plan } = edit;
    const own = edit.input.files.some((f) => f.role === 'voice');
    const said = own ? [] : plan.scenes.map((x) => ({ id: x.id, text: fill(x.say, plan.facts) })).filter((x) => /[\p{L}\p{N}]/u.test(x.text));
    if (!said.length || !hasVoice()) { await s.save({ facts: { ...edit.facts, voices: {} } }); return 'cutout'; }
    const [usual, how] = styleOf(plan.style).voice || [];
    const voice = edit.input.options.voice, who = ['auto', 'on'].includes(voice) ? usual || DEFAULT_VOICE : voice;
    const lines = said.map((x) => cleanLine({ text: x.text, voice: who, instructions: how }, 'The voice'));
    // lines that were made before and are still the same are used again
    const marks = lines.map((l) => crypto.createHash('sha256').update(JSON.stringify(l)).digest('hex').slice(0, 20));
    const have = edit.facts.said || {};
    const todo = lines.map((l, i) => ({ l, mark: marks[i] })).filter((x, i, all) => !have[x.mark] && all.findIndex((y) => y.mark === x.mark) === i);
    if (todo.length) {
      s.report(0.05, 'Waking up the voice');
      const { sounds } = await speak(s.user, todo.map((x) => x.l), { included: true, title: plan.title, report: (p, note) => s.report(0.05 + p * 0.85, note) });
      const folder = await mkdtemp(path.join(os.tmpdir(), 'framity-ai-'));
      try {
        const files = [];
        for (const [i, sound] of sounds.entries()) {
          const file = path.join(folder, `${i}.wav`), name = `Voice: ${todo[i].l.text.slice(0, 40)}`;
          await writeFile(file, sound.file);
          files.push({ mediaId: uid('m_'), file, name, extra: { made: { tool: 'voice', ...todo[i].l }, name } });
        }
        const { media } = await addFiles(edit.userId, { id: edit.projectId, files });
        todo.forEach((x, i) => (have[x.mark] = { media: media[i], seconds: sounds[i].seconds }));
      } finally {
        await rm(folder, { recursive: true, force: true }).catch(() => {});
      }
    }
    await s.save({ facts: { ...s.edit.facts, said: have, voices: Object.fromEntries(said.map((x, i) => [x.id, marks[i]])) } });
    return 'cutout';
  },

  // A cutout makes a card look better, but a video is fine without: whatever goes wrong here, the
  // card shows the photo as it is.
  async cutout(s) {
    const { edit } = s, { plan } = edit;
    if (!plan.cutout || !hasCutout()) return 'draw';
    // a photo that was tried is not sent again: { media, stands }, or {} when it was no good
    const have = { ...edit.facts.cut }, wanted = photosToCut(plan, contextOf(edit)), todo = wanted.filter((id) => !have[id]);
    if (!todo.length) return 'draw';
    const rows = await prisma.studioMedia.findMany({ where: { userId: edit.userId, mediaId: { in: todo } } });
    const note = `Cutting out ${todo.length === 1 ? 'the product photo' : `${todo.length} product photos`}`;
    let done = 0;
    s.report(0.05, note);
    const ended = await Promise.allSettled(todo.map(async (id) => {
      const row = rows.find((r) => r.mediaId === id), photo = edit.input.files.find((f) => f.id === id);
      try {
        if (!row) return;
        const bytes = await (await getObject(row.key)).Body.transformToByteArray();
        const { file } = await cutOutPhoto(s.user, Buffer.from(bytes), { included: true });
        if (s.stopped()) return;
        const good = await trimCutout(file);
        have[id] = good ? { media: await keepCutout(edit, photo, good.file), stands: good.stands } : {};
        await s.save({ facts: { ...s.edit.facts, cut: { ...have } } });
      } catch (err) {
        if (err instanceof Stopped) throw err;
        console.warn('ai: photo not cut out', edit.id, err.message);
      } finally {
        s.report(0.05 + (++done / todo.length) * 0.9, note);
      }
    }));
    if (s.stopped() || ended.some((r) => r.status === 'rejected')) throw new Stopped();
    await s.save({ facts: { ...s.edit.facts, cut: have } });
    return 'draw';
  },

  // Each scene as a program. One that is there already and still fits its scene is kept: after a
  // restart, for another version, or when only words and colours changed.
  async draw(s) {
    const { edit } = s, { plan, facts } = edit, list = plan.scenes.filter(isCode);
    if (!list.length) return 'build';
    const who = { model: plannerOf(s.settings, edit.input).model, job: s.job, flex: true }, { shape } = edit.input.options;
    const have = { ...facts.codes }, marks = Object.fromEntries(list.map((x) => [x.id, markOf(plan, x, shape)]));
    let { cast } = facts;
    if (cast?.mark !== castMark(plan, shape)) {
      s.report(0.02, 'Drawing what comes back in every scene');
      cast = { mark: castMark(plan, shape), src: await writeCast(plan, who, shape) };
      await s.save({ facts: { ...s.edit.facts, cast } });
    }
    const todo = list.filter((x) => have[x.id]?.mark !== marks[x.id]);
    let next = 0, done = 0, made = 0;
    const note = () => `Drawing scene ${Math.min(todo.length, done + 1)} of ${todo.length}`;
    s.report(0.05, note());
    const hand = async () => {
      while (next < todo.length) {
        const scene = todo[next++], about = aboutScene(s, scene, cast.src), src = await writeScene(plan, scene, who, about);
        if (s.stopped()) return;
        if (src) made++;
        have[scene.id] = { mark: marks[scene.id], src: src || safeScene(scene, about.media), media: about.media.map(({ name, id, in: from }) => ({ name, id, ...(from ? { in: from } : {}) })), ...(src ? {} : { plain: true }) };
        s.report(0.05 + (++done / todo.length) * 0.93, note());
        // (a plain stand-in is not kept over a restart: then it is tried again)
        if (src) await s.save({ facts: { ...s.edit.facts, codes: Object.fromEntries(Object.entries(have).filter(([, c]) => !c.plain)) } });
      }
    };
    await Promise.all(Array.from({ length: DRAW_AT_ONCE[who.model] || DRAW_AT_ONCE.other }, hand));
    if (s.stopped()) throw new Stopped();
    if (todo.length && !made) throw new HttpError(503, 'The AI that draws the scenes is too busy right now. Nothing was taken from your credits. Please try again in a few minutes.');
    await s.save({ facts: { ...s.edit.facts, codes: Object.fromEntries(list.map((x) => [x.id, have[x.id]])) } });
    return 'build';
  },

  async build(s) {
    s.report(0.2, 'Putting the scenes in order');
    const made = await build(s);
    await s.save({ progress: 1, result: { ...s.edit.result, scenes: made.scenes, duration: made.duration, sound: made.sound, soundDone: {} } }); // (a new project has no sound yet)
    // (here, because it can take minutes, and from the next step on the video keeps an editor busy)
    if (made.sound.music && !s.edit.facts.tune && wantsTune(s.edit)) {
      s.report(1, 'Composing the music. This can take a few minutes');
      try {
        await makeTune(s, made.sound.music);
      } catch (err) {
        if (err instanceof Stopped) throw err;
        console.warn('ai: no AI music', s.edit.id, err.message);
        await withoutTune(s);
      }
    }
    return 'check';
  },

  async check(s) {
    if (s.edit.result.checked) return 'sound';
    try {
      s.report(0.2, 'Looking at every scene');
      const { result, plan } = s.edit;
      const drawn = plan.scenes.some(isCode) ? await checkScenes(s) : null;
      const seen = plan.scenes.every(isCode) ? { plan, fixed: 0, cover: null } : await withEditor(s, () => reviewVideo(s.user, s.edit.projectId, plan, result.scenes, { job: s.job }));
      if (drawn) { seen.fixed += drawn.fixed; seen.cover ??= drawn.cover; }
      let next = { ...result, ...(drawn ? { plain: drawn.plain } : {}) };
      if (seen.fixed) {
        await s.save({ plan: seen.plan, note: 'Correcting what was not right' });
        const made = await build(s);
        next = { ...next, scenes: made.scenes, duration: made.duration, sound: made.sound };
      }
      await s.save({ result: { ...next, checked: true, fixed: seen.fixed, cover: seen.cover } });
    } catch (err) {
      if (err instanceof Stopped || err instanceof NothingDrawn) throw err;
      console.warn('ai: not checked', s.edit.id, err.message);
      await s.save({ result: { ...s.edit.result, checked: false } });
    }
    return 'sound';
  },

  async sound(s) {
    await addSound(s);
    return 'preview';
  },

  async preview(s) {
    await addPreview(s);
    const { edit, settings, user } = s;
    if (!edit.charged) {
      const credits = edit.free ? 0 : edit.credits || priceAt(videoPrices(settings, edit.input.model), edit.parentId ? 'version' : 'video', edit.input.options?.seconds);
      await s.save({ charged: true }); // first, so a restart here can't take them twice
      if (credits > 0) await charge(user.id, credits, { projectId: null, title: edit.plan.title, kind: 'ai-video' });
      if (!edit.free && edit.input.model !== 'lite' && user.role !== 'admin') await countHigh(user.id, edit.input.options?.seconds).catch((err) => console.warn('ai: Lune High video not counted', err.message));
      await addVideo().catch(() => {});
    }
    const { plan } = edit;
    await s.save({
      status: 'ready', progress: 1, note: null, claimedAt: null, title: plan.title,
      result: { ...s.edit.result, needsEditor: false, caption: fill(plan.post.caption, plan.facts), hashtags: plan.post.hashtags, until: plan.facts.offer.date || '' },
    });
    return null;
  },
};

const castMark = (plan, shape) => crypto.createHash('sha256').update(JSON.stringify([shape, plan.look?.art, plan.look?.world])).digest('hex').slice(0, 16);

/** What the writer of a scene has to know of the video. */
function aboutScene(s, scene, cast) {
  const { edit } = s, { plan, facts, input } = edit, voice = facts.said?.[facts.voices?.[scene.id]];
  const files = new Map(input.files.map((f) => [f.id, { ...edit.prep?.find((p) => p.id === f.id), ...f, about: facts.seen?.[f.id]?.about }]));
  const cuts = Object.fromEntries(Object.entries(facts.cut || {}).filter(([, c]) => c.media));
  return { shape: input.options.shape, seconds: voice ? Math.max(voice.seconds + 0.35, Math.min(scene.seconds, voice.seconds + 1.2)) : scene.seconds, media: mediaOf(scene, files, cuts, plan.cutout !== false && !scene.original), captions: plan.captions && !!voice, cast, voice: voice ? fill(scene.say, plan.facts) : '' };
}

/**
 * Runs every scene in an editor and looks at it. What fails, or what the art director finds weak, is written
 * again: up to three times when it fails, once for its looks. The better one stays; what never worked becomes a plain
 * scene. Returns { fixed, cover, plain: ids }.
 */
async function checkScenes(s) {
  const { plan } = s.edit, who = { model: plannerOf(s.settings, s.edit.input).model, job: s.job, flex: true }, codes = structuredClone(s.edit.facts.codes || {}), cast = s.edit.facts.cast?.src || '';
  const list = plan.scenes.filter((x) => isCode(x) && codes[x.id]), best = new Map(), head = headOf(plan, cast), font = plan.look?.font;
  const lines = head ? head.split('\n').length : 0;
  const t0 = Date.now();
  let fixed = 0, todo = list.filter((x) => !x.locked || codes[x.id].plain !== true);
  const test = async (some) => {
    const out = new Map();
    for (let i = 0; i < some.length; i += 3) { // (three at a time: a call to an editor may not take long)
      const group = some.slice(i, i + 3);
      const r = await withEditor(s, () => ask(s.edit.userId, s.edit.projectId, 'testCode', { scenes: group.map((x) => ({ duration: aboutScene(s, x, cast).seconds, code: { src: [head, codes[x.id].src].filter(Boolean).join('\n'), fields: fieldsOf(plan, x), media: codes[x.id].media, len: aboutScene(s, x, cast).seconds, font } })) }, 60_000));
      group.forEach((x, k) => out.set(x.id, r.scenes?.[k] || { ok: false, error: 'It could not be run' }));
    }
    return out;
  };
  for (let round = 0; round < 3 && todo.length; round++) {
    s.report(0.08 + round * 0.3, round ? 'Looking at the improved scenes' : 'Trying out every scene');
    const tests = await test(todo);
    if (!round && todo.length === list.length && todo.every((x) => !tests.get(x.id).ok)) {
      const kept = codes[list[0].id]; codes[list[0].id] = { ...kept, src: safeScene(list[0], kept.media.map((m) => ({ ...m }))) };
      const plain = (await test([list[0]])).get(list[0].id); codes[list[0].id] = kept;
      if (!plain.ok) { console.error('ai: the drawing kit does not run:', plain.error); throw new NothingDrawn(); }
    }
    const shots = todo.filter((x) => tests.get(x.id).ok && tests.get(x.id).image && !tests.get(x.id).layers).map((x) => ({ scene: x, image: tests.get(x.id).image }));
    const notes = round < 2 && shots.length ? await direct(plan, shots, who) : new Map();
    const again = [];
    for (const x of todo) {
      const r = tests.get(x.id), n = notes.get(x.id), broken = (r.layers || []).length, score = !r.ok ? 0 : (n?.score ?? 6) - Math.min(3, (r.problems || []).length) - broken * 2, was = best.get(x.id);
      if (was && was.score > score) codes[x.id] = was.code; else { if (was) fixed++; best.set(x.id, { score, code: { ...codes[x.id] } }); }
      const bad = !r.ok || broken || (r.problems || []).length || (n && n.score < GOOD);
      // looks are improved once, what doesn't work twice
      if (bad && !codes[x.id].plain && (round < 1 || (round < 2 && (!r.ok || broken)))) again.push({ x, r, n });
    }
    // (a slow day of the AI: what is there is good enough, and only what fails is put right)
    if (Date.now() - t0 > 150_000) again.splice(0, again.length, ...again.filter((q) => !q.r.ok || q.r.layers?.length));
    if (!again.length) break;
    s.report(0.22 + round * 0.3, `Improving ${again.length === 1 ? 'one scene' : `${again.length} scenes`}`);
    const waiting = [...again], next = [];
    await Promise.all(Array.from({ length: DRAW_AT_ONCE[who.model] || DRAW_AT_ONCE.other }, async () => {
      while (waiting.length) {
        const { x, r, n } = waiting.shift();
        const src = await fixScene(plan, x, who, aboutScene(s, x, cast), { src: codes[x.id].src, layers: r.layers || [], near: r.near, image: r.image, must: !r.ok, problems: [...(r.error ? [`It does not run: ${r.error}${r.line > lines ? ` (line ${r.line - lines})` : ''}`] : []), ...(r.problems || []), ...(n && n.score < GOOD && n.notes ? [n.notes] : [])] });
        if (s.stopped()) return;
        if (src && src !== codes[x.id].src) { codes[x.id] = { ...codes[x.id], src }; next.push(x); }
      }
    }));
    if (s.stopped()) throw new Stopped();
    await s.save({});
    todo = next;
  }
  for (const x of list) {
    const b = best.get(x.id);
    if (b) codes[x.id] = b.code;
    if (b?.score === 0) { codes[x.id] = { ...codes[x.id], src: safeScene(x, codes[x.id].media.map((m) => ({ ...m }))), plain: true }; fixed++; }
  }
  await s.save({ facts: { ...s.edit.facts, codes } });
  const top = [...best].sort((a, b) => b[1].score - a[1].score)[0], where = top && s.edit.result.scenes.find((x) => x.id === top[0]);
  return { fixed, cover: where ? where.start + where.duration * 0.6 : null, plain: list.filter((x) => codes[x.id].plain).map((x) => x.id) };
}

/** The cutout as a file of the project. Trimmed, so the Studio doesn't lay it where the whole photo was. */
async function keepCutout(edit, photo, bytes) {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'framity-ai-'));
  try {
    const file = path.join(folder, 'cutout.webp');
    await writeFile(file, bytes);
    const name = `${photo.name.replace(/\.[a-z0-9]{1,5}$/i, '')} cutout`;
    return (await addFiles(edit.userId, { id: edit.projectId, files: [{ mediaId: uid('m_'), file, name, extra: { cutoutOf: photo.id, trimmed: true } }] })).media[0];
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}

/** The project from the plan, saved. Saving again replaces what was built before. */
async function build(s) {
  const { edit } = s, { facts, plan, input } = edit;
  const voices = Object.fromEntries(Object.entries(facts.voices || {}).map(([scene, mark]) => [scene, facts.said[mark]]).filter(([, v]) => v));
  const media = {};
  for (const f of input.files) {
    const p = edit.prep.find((x) => x.id === f.id);
    if (!p || p.error || f.role === 'like') continue; // the example is only looked at, it is not part of the video
    media[f.id] = mediaEntry({ id: f.id, name: f.name, origin: f.origin }, { type: f.kind, mime: f.mime, size: f.size, hasAudio: f.kind === 'audio' || !!p.hasAudio, duration: p.duration, width: p.width, height: p.height, fps: p.fps });
  }
  for (const v of Object.values(voices)) media[v.media.id] = v.media;
  const cutouts = plan.cutout ? Object.fromEntries(Object.entries(facts.cut || {}).filter(([id, c]) => c.media && media[id])) : {};
  for (const c of Object.values(cutouts)) media[c.media.id] = c.media;
  const made = buildVideo(plan, { ...contextOf(edit), media }, { id: edit.projectId, voices, cutouts, codes: facts.codes || {}, cast: facts.cast?.src || '', name: plan.title });
  made.doc.ai = { edit: edit.id, ...(plan.facts.offer.date ? { until: plan.facts.offer.date } : {}) };
  await saveProject(edit.userId, edit.projectId, made.doc, { source: 'mcp', force: true });
  return { ...made, duration: Math.round(projectDuration(made.doc) * 100) / 100 };
}

// The browser on the server (server/renderer) has two places, and one per person. So the videos take
// turns for the steps that need an editor; each keeps its turn until it is done.
const EDITORS = 2;
const turns = [];
async function takeTurn(s) {
  const me = { userId: s.edit.userId }, t0 = Date.now();
  turns.push(me);
  s.leave = () => { const i = turns.indexOf(me); if (i >= 0) turns.splice(i, 1); };
  // it is this one's turn when it is the first of its user, and among the first of all
  const free = () => turns.filter((t, i) => turns.findIndex((x) => x.userId === t.userId) === i).slice(0, EDITORS).includes(me);
  while (!free()) {
    await s.save({ note: 'Waiting until your other video is finished' });
    if (Date.now() - t0 > 60 * 60_000) throw new HttpError(504, 'waited too long for an editor');
    await wait(1500);
  }
}

const AGAIN = [409, 429, 502, 503, 504];
const OPEN_MS = 4 * 60_000; // for opening the project, on the server or on the user's page
/** Work an editor does. Not possible on the server: the user's page is asked to open one, for a while. */
async function withEditor(s, work) {
  if (s.noEditor) throw new HttpError(503, 'no editor');
  if (!s.leave) await takeTurn(s);
  const t0 = Date.now(), here = () => openEditors(s.edit.userId, s.edit.projectId) > 0;
  let asked = false;
  for (;;) {
    try {
      const out = await work();
      if (asked) await s.save({ result: { ...s.edit.result, needsEditor: false } });
      return out;
    } catch (err) {
      if (err instanceof AiBusy) throw err; // the editor is there, the AI is not: opening it again is no use
      if (!(err instanceof HttpError) || !AGAIN.includes(err.status)) throw err;
      if (Date.now() - t0 > OPEN_MS) {
        s.noEditor = true; // the steps after this one don't wait again
        await s.save({ result: { ...s.edit.result, needsEditor: false } });
        throw err;
      }
      console.warn('ai: editor not ready', s.edit.id, err.message.slice(0, 90));
      if (!asked && !here()) {
        asked = true;
        await s.save({ result: { ...s.edit.result, needsEditor: true } });
      }
      for (let i = 0; i < 10 && !here(); i++) await wait(1000);
      await wait(1500);
      if (s.stopped()) throw new Stopped();
    }
  }
}

/** A tool's answer, also when it takes longer than one call. */
async function useTool(s, name, args) {
  const id = s.edit.projectId;
  let out = await TOOLS_BY_NAME.get(name).run(s.user, { project_id: id, ...args });
  while (out?.running) out = await serverWork(s.edit.userId, id, out.work_id);
  return out;
}

/** No AI music after all: the free music takes its place, and its credits are not taken. */
const withoutTune = (s) => s.save({ ...settled(s.edit, 0), facts: { ...s.edit.facts, tune: undefined }, result: { ...s.edit.result, tune: 'free' } });

async function addSound(s) {
  const { sound = {} } = s.edit.result;
  const done = { ...s.edit.result.soundDone };
  const step = async (key, wanted, note, work) => {
    if (!wanted || done[key]) return;
    s.report(key === 'music' ? 0.1 : 0.6, note);
    try {
      await withEditor(s, work);
      done[key] = true;
    } catch (err) {
      if (err instanceof Stopped) throw err;
      console.warn('ai: no', key, s.edit.id, err.message);
    }
    await s.save({ result: { ...s.edit.result, soundDone: done } });
  };
  if (sound.music && !done.music && s.edit.facts.tune) {
    try {
      await placeTune(s, sound.music);
      done.music = true;
      await s.save({ result: { ...s.edit.result, soundDone: done, tune: 'ai' } });
    } catch (err) {
      if (err instanceof Stopped) throw err;
      console.warn('ai: AI music not placed', s.edit.id, err.message);
      await withoutTune(s);
    }
  }
  await step('music', sound.music, 'Making the music', () => useTool(s, 'add_music', { style: sound.music.style, duration: sound.music.seconds, volume: sound.music.volume }));
  await step('effects', sound.effects?.length, 'Adding sound effects', () => useTool(s, 'add_sfx', { sounds: sound.effects }));
  const missing = (sound.music && !done.music) || (sound.effects?.length && !done.effects);
  await s.save({ result: { ...s.edit.result, todo: missing ? ['sound'] : [] } });
}

async function addPreview(s) {
  const { edit } = s, id = edit.projectId;
  s.report(0.05, 'Making a small video to watch');
  try {
    await withEditor(s, async () => {
      const { project, doc } = await loadProject(edit.userId, id);
      const { preview, done } = startPreview(edit.userId, { projectId: id, name: project.name, version: project.version, from: 0, to: Math.min(MAX_SECONDS, projectDuration(doc)) });
      const tick = setInterval(() => s.report(0.05 + (preview.progress || 0) * 0.85), 1000);
      await done.finally(() => clearInterval(tick));
      if (preview.status !== 'ready') throw new HttpError(502, preview.error || 'no preview');
      await s.save({ result: { ...s.edit.result, previewId: preview.id } });
    });
    await addCover(s);
  } catch (err) {
    if (err instanceof Stopped) throw err;
    console.warn('ai: no preview', edit.id, err.message);
    await s.save({ result: { ...s.edit.result, todo: [...new Set([...(s.edit.result.todo || []), 'preview'])] } });
  }
}

/** The cover of the post, and the small picture in the project list. */
async function addCover(s) {
  const { edit } = s, id = edit.projectId;
  const { project, doc } = await loadProject(edit.userId, id);
  const at = Math.min(Math.max(0.6, Number(edit.result.cover) || 1.2), Math.max(0.1, projectDuration(doc) - 0.2));
  const shot = async (size) => {
    const r = await ask(edit.userId, id, 'frames', { times: [at], size, labels: false, version: project.version });
    return /^[A-Za-z0-9+/]+={0,2}$/.test(String(r.image)) ? r : null;
  };
  const big = await shot(1568);
  if (big) {
    const folder = await mkdtemp(path.join(os.tmpdir(), 'framity-ai-'));
    try {
      const file = path.join(folder, 'cover'), bytes = Buffer.from(big.image, 'base64');
      await writeFile(file, bytes);
      const key = userKey(edit.userId, 'outputs', `ai_${edit.id}_cover.${big.mimeType === 'image/png' ? 'png' : 'jpg'}`);
      await putFile(key, file, bytes.length);
      await s.save({ result: { ...s.edit.result, coverKey: key } });
    } finally {
      await rm(folder, { recursive: true, force: true }).catch(() => {});
    }
  }
  const small = await shot(320);
  if (small) await prisma.studioProject.updateMany({ where: { userId: edit.userId, clientId: id }, data: { thumb: `data:${small.mimeType};base64,${small.image}` } });
}

/** Make up for what no editor was there for (music, effects, the preview), or make a new preview. */
export async function finishVideo(id) {
  await prisma.aiEdit.updateMany({ where: { id, status: 'ready' }, data: { status: 'working', step: 'sound', claimedAt: null, tries: 0 } });
  wake();
}

/** Name, price and photos from the product's page; its photos become files of the project. */
async function takeLink(s) {
  const { edit } = s;
  const folder = await mkdtemp(path.join(os.tmpdir(), 'framity-ai-'));
  try {
    const { product, files } = await fetchProduct(edit.input.link, folder);
    const taken = [];
    for (const [i, file] of files.entries()) {
      if (edit.input.files.length + taken.length >= AI_LIMITS.files) break;
      const mediaId = uid('m_');
      try {
        const { media: [m] } = await addFiles(edit.userId, { id: edit.projectId, files: [{ mediaId, file, name: `${product.name} ${i + 1}`, origin: { url: product.url } }] });
        if (m.type === 'image') taken.push({ id: mediaId, name: m.name, kind: 'image', role: 'photo', mime: m.mime, size: m.size, origin: { url: product.url }, key: (await prisma.studioMedia.findFirst({ where: { userId: edit.userId, projectId: edit.projectId, mediaId } }))?.key });
      } catch (err) {
        if (err.status === 413 || err.status === 402) throw err; // no room left: say so
      }
    }
    await s.save({ input: { ...edit.input, files: [...edit.input.files, ...taken] }, facts: { ...edit.facts, link: product } });
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}

/** Files that were chosen for a video nobody went on to make: a week later they go. */
async function tidy() {
  const old = await prisma.aiEdit.findMany({ where: { status: 'draft', updatedAt: { lt: new Date(Date.now() - 7 * 86_400_000) } }, take: 200 });
  for (const row of old) {
    if (await prisma.studioProject.findUnique({ where: { userId_clientId: { userId: row.userId, clientId: row.projectId } }, select: { version: true } })) continue;
    await dropFiles(row);
    await prisma.aiEdit.delete({ where: { id: row.id } });
  }
}

/** The files of a video that has no project: only what was uploaded for it, and only what nothing else uses. */
export async function dropFiles(row) {
  const where = { userId: row.userId, projectId: row.projectId };
  const rows = await prisma.studioMedia.findMany({ where });
  await prisma.studioMedia.deleteMany({ where });
  await deleteUnusedKeys(rows.map((m) => m.key));
}
