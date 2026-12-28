// A new animated scene for Lune Lite in the Studio, or one of them changed: it says what is to be seen, and the
// same people who draw the scenes of an AI video (scenes.js) draw this one, in the look the project has.
import { prisma } from '../../db.js';
import { parseJson } from '../studioProjects.js';
import { AiBusy } from './gemini.js';
import { Unclear, pick, round } from './lite.js';
import { LUNE, askLune } from './lune.js';
import { LOOK_FORM, cleanLook } from './plan.js';
import { LOOK, fieldsOf, fixScene, headOf, writeScene } from './scenes.js';

const str = (description) => ({ type: 'string', description });
export const DRAW_TOOL = {
  name: 'draw_scene', description: 'Invents and draws a new animated scene: people, animals, places, things, app screens, big moving words, a whole little story. Also draws an existing drawn scene (a clip named d1, d2 ...) again, better. One call for each scene.',
  parameters: { type: 'object', required: ['shows'], properties: {
    shows: str('What is to be seen and what happens, 2 to 4 sentences in English: who, where, what they do, the light, the feeling. With clip: what has to be different'),
    title: str('Large words on it, at most 7, in the language of the video. Empty for none'), seconds: { type: 'number', description: 'Default 5' }, start: { type: 'number', description: 'Seconds. Default: after the last scene' }, clip: str('Only to draw this scene again'),
  } },
};

const facts = { products: [], offer: {} };
/** The look this project has: of the AI video it began as, of a drawn scene in it, or a new one for this wish. */
async function lookOf(ctx, shows) {
  const row = await prisma.aiEdit.findFirst({ where: { userId: ctx.user.id, projectId: ctx.projectId }, orderBy: { createdAt: 'desc' }, select: { plan: true } }), made = parseJson(row?.plan, null)?.look;
  if (made) return made;
  const drawn = ctx.stage.doc.clips.find((c) => c.kind === 'code');
  if (drawn) {
    const f = Object.fromEntries((drawn.code.fields || []).map((x) => [x.id, x.value])), people = [...(/^const PEOPLE = \{\n([\s\S]*?)\n\};/m.exec(drawn.code.src)?.[1] || '').matchAll(/^ {2}(\w+): (\{.*\}),$/gm)].flatMap(([, name, o]) => { try { return [{ name, ...JSON.parse(o.replace(/(\w+): /g, '"$1": ').replace(/'/g, '"')) }]; } catch { return []; } });
    return { ...LOOK, colors: [f.bg, f.c1, f.c2, f.c3, f.accent].filter(Boolean).length >= 3 ? [f.bg, f.c1, f.c2, f.c3, f.accent].filter(Boolean) : LOOK.colors, font: drawn.code.font || LOOK.font, ...(people.length ? { people } : {}) };
  }
  let json = {}; // (without an answer: colours from the words of the scene)
  try { ({ json } = await askLune({ job: ctx.job, schema: LOOK_FORM, maxTokens: 1200, patience: 60_000, temperature: 0.6, system: 'You are an art director. You decide how an animated scene is drawn: a look of its own that fits what it tells, with colours that glow together, never plain or grey.', input: [{ type: 'text', text: `The scene: ${shows}` }] })); } catch (err) { if (!(err instanceof AiBusy)) throw err; }
  return cleanLook(json, 'auto', {}, /[\u0900-\u097f]/.test(shows) ? 'hi' : '', shows);
}

export async function drawScene(a, ctx) {
  const shows = String(a.shows || '').trim().slice(0, 900), { stage } = ctx;
  if (shows.length < 8) throw new Unclear('Say in "shows" what is to be seen in the scene.');
  const old = a.clip ? pick([a.clip], stage, ctx.names)[0] : null;
  if (a.clip && old?.kind !== 'code') throw new Unclear('draw_scene can only draw again what was drawn: a clip named d1, d2 ... Leave clip out for a new scene.');
  const { width: w, height: h } = stage.doc.settings || {}, shape = !w || h > w * 1.4 ? '9:16' : h > w * 1.1 ? '4:5' : h > w * 0.9 ? '1:1' : '16:9';
  const seconds = old ? old.duration : Math.min(20, Math.max(1.5, Number(a.seconds) || 5)), look = await lookOf(ctx, shows), title = a.title === undefined ? '' : String(a.title).trim().slice(0, 90);
  const scene = { id: `s${stage.clips.length + 1}`, type: 'code', shows, title, text: '', files: [], seconds }, plan = { title: stage.doc.name || 'Video', look, facts, scenes: [scene] };
  const who = { model: LUNE, job: ctx.job }, about = { shape, seconds, media: [], captions: false, cast: '', voice: '' };
  let src = old ? await fixScene(plan, scene, who, about, { src: old.code.src, must: true, problems: [`The user wants: ${shows}`] }) : null;
  src ??= await writeScene(plan, scene, who, about);
  if (!src) return { failed: true, text: 'The scene could not be drawn: the AI is too busy. Nothing was changed. Start your answer with CANNOT and say so.' };
  let out = null;
  for (let i = 0; i < 2; i++) {
    const code = [headOf(plan), src].filter(Boolean).join('\n');
    out = await ctx.run(...(old ? ['update_code_scene', { clip_id: old.id, code, ...(title ? { fields: fieldsOf(plan, scene).filter((f) => f.type === 'text') } : {}) }] : ['add_code_scene', { code, duration: seconds, name: title || shows.slice(0, 40), font: look.font, fields: fieldsOf(plan, scene), ...(a.start >= 0 && a.start !== null ? { start: Number(a.start) } : {}) }]));
    if (!out.failed && out.data?.applied) break;
    const again = i ? null : await fixScene(plan, scene, who, about, { src, must: true, problems: [`It does not run: ${out.data?.error || out.text}`.slice(0, 400)], near: out.data?.near });
    if (!again) break;
    src = again;
  }
  if (out.failed || !out.data?.applied) return { failed: true, text: 'The scene could not be drawn. Nothing was changed. Start your answer with CANNOT and ask the user to describe it more simply.' };
  return `${old ? 'The scene is drawn again' : `The new scene is in, from ${round(out.data.start)} to ${round(out.data.start + out.data.duration)} s`}${title ? `, with the words "${title}"` : ''}. Tell the user in one sentence what it shows.`;
}
