// Scenes written as code, for AI assistants: a small program that draws every moment of a clip
// (@framity/shared/studio/codeScene). It is tried out in an editor before it goes in, and the assistant
// gets back what went wrong and a strip of pictures, so it can look at its work and improve it.
import { HttpError, badRequest } from '../errors.js';
import { loadProject } from '../studioProjects.js';
import { frameSize, makeClip } from '@framity/shared/studio/model';
import { FONT_FAMILIES } from '@framity/shared/studio/catalog';
import { MORE_FONTS, MAX_CODE, checkCode, cleanFields, cleanScene, codeOf } from '@framity/shared/studio/codeScene';
import { edit } from './edit.js';
import { ask } from './editorLink.js';
import { COMP_ARG, editLinked, readDoc } from './compTools.js';
import { BASE, P, clipOf, editableClip, num, obj, placeLayer, projectId, round, str } from './helpers.js';

const NEEDS = 'function draw(ctx, t, s) { … } in plain JavaScript. Read get_guide "drawing" first: how it works and the ready functions for people, places, things, letters, particles, light and 3D';
const FIELDS = { type: 'array', maxItems: 40, description: 'Words and colours the user can change without touching the code: read them as s.f.title, s.f.accent … Put every word that is shown here', items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' }, type: { type: 'string', enum: ['text', 'color', 'number', 'font'] }, value: { type: ['string', 'number'] } }, required: ['id', 'type', 'value'] } };
const MEDIA = { type: 'array', maxItems: 12, description: 'Pictures and videos of the project the code draws with photo(ctx, name, …). source_in: where a video starts', items: { type: 'object', properties: { name: { type: 'string' }, media_id: { type: 'string' }, source_in: { type: 'number' } }, required: ['name', 'media_id'] } };

function mediaIn(doc, list) {
  if (!Array.isArray(list)) throw badRequest('media must be a list of { name, media_id }');
  return list.map((m) => {
    const file = doc.media.find((x) => x.id === m?.media_id);
    if (!file || !['video', 'image', 'gif'].includes(file.type)) throw badRequest(`No picture or video ${String(m?.media_id).slice(0, 40)} in this project`);
    if (!/^[a-z]\w{0,30}$/i.test(m.name || '')) throw badRequest('Each file needs a short name of Latin letters, e.g. "photo1"');
    return { name: m.name, id: file.id, ...(m.source_in > 0 ? { in: num(m.source_in, 'source_in', { min: 0 }) } : {}) };
  });
}

/** What the arguments make of a scene; `was` is the one that is changed. */
function sceneOf(doc, a, was) {
  if (a.font !== undefined && a.font !== null && ![...FONT_FAMILIES, ...MORE_FONTS].includes(a.font)) throw badRequest(`There is no font "${String(a.font).slice(0, 40)}". list_catalog kind "fonts" has them`);
  const src = a.code === undefined ? was?.src : codeOf(str(a.code, 'code', MAX_CODE + 1));
  if (!src) throw badRequest('code is needed');
  if (src.length > MAX_CODE) throw badRequest(`The code must be under ${MAX_CODE / 1000},000 characters`);
  // a field that is only named changes its value; new ones are added
  const given = a.fields === undefined ? [] : cleanFields(a.fields), fields = [...(was?.fields || []).map((f) => ({ ...f, ...(given.find((g) => g.id === f.id) || {}) })), ...given.filter((g) => !was?.fields?.some((f) => f.id === g.id))];
  return cleanScene({ ...(was || {}), src, fields, media: a.media === undefined ? was?.media : mediaIn(doc, a.media), font: a.font || was?.font });
}

/** Runs it where it will be shown. Null: there is no editor to ask, so only its grammar was looked at. */
export async function tryCode(user, id, code, duration, moments = 6) {
  try {
    return (await ask(user.id, id, 'testCode', { moments, scenes: [{ code, duration }] }, 45_000)).scenes?.[0] || null;
  } catch (err) {
    if (err instanceof HttpError && [409, 502, 503, 504].includes(err.status)) return null;
    throw err;
  }
}

const answerOf = (test) => (test ? {
  tried: true, frame_ms: test.ms, pictures_at: test.times, ...(test.layers?.length ? { failed_layers: test.layers } : {}), ...(test.problems?.length ? { problems: test.problems } : {}),
  ...(test.image ? { $images: [{ data: test.image, mimeType: 'image/jpeg' }] } : {}),
} : { tried: false, note: 'No editor could run it now. Look at it with get_frames.' });

async function save(user, a, changing) {
  const id = projectId(a), { doc } = await loadProject(user.id, id);
  const was = changing ? editableClip(readDoc(doc, a), a.clip_id) : null;
  if (was && was.kind !== 'code') throw badRequest(`"${was.name || was.kind}" is not a scene written as code. New ones: add_code_scene`);
  const duration = a.duration !== undefined ? num(a.duration, 'duration', { min: 0.3, max: 120 }) : was?.duration || 5;
  const code = sceneOf(doc, a, was?.code), wrong = checkCode(code.src);
  if (wrong) return { project_id: id, applied: false, error: wrong.text, ...(wrong.line ? { line: wrong.line } : {}), needs: NEEDS };
  const test = await tryCode(user, id, code, duration);
  if (test && !test.ok) return { project_id: id, applied: false, error: test.error, ...(test.line ? { line: test.line, near: test.near } : {}), next: 'Nothing was changed. Put this right and call again with the whole code.' };
  const out = await edit(user, a, (d) => editLinked(d, (x) => {
    if (changing) {
      const clip = clipOf(readDoc(x, a), a.clip_id);
      clip.code = sceneOf(x, a, clip.code);
      if (a.name !== undefined) clip.name = str(a.name, 'name', 200);
      return { clip_id: clip.id, start: round(clip.start), duration: round(clip.duration) };
    }
    const target = readDoc(x, a), clip = makeClip('code', { name: a.name ? str(a.name, 'name', 200) : 'Drawn scene', duration, code: { ...code, len: duration } });
    // a scene of its own: after the last one on the main row, unless told where
    const main = target.tracks.find((t) => t.main), end = target.clips.filter((c) => c.trackId === main?.id).reduce((m, c) => Math.max(m, c.start + c.duration), 0);
    if (main && a.start === undefined && !a.track_id) { Object.assign(clip, { trackId: main.id, start: round(end) }); target.clips.push(clip); return { clip_id: clip.id, track_id: main.id, start: clip.start, duration: round(clip.duration) }; }
    return placeLayer(target, clip, a);
  }));
  return { applied: true, ...out, ...answerOf(test), size: frameSize(doc.settings) };
}

export const CODE_TOOLS = [
  {
    name: 'add_code_scene',
    title: 'Draw a scene in code',
    description: `Invent any scene and animate it: a story with people and places, a 3D object, kinetic type, a diagram, particles, an app screen. You write the program that draws each moment (${NEEDS}). It is run first: a mistake comes back with its line and nothing changes; else the scene goes in, and you get a strip of pictures and a list of problems. Look at them and improve it with update_code_scene until it is really good. Without start it follows the last scene.`,
    scope: 'write',
    inputSchema: obj({ ...P, ...BASE, comp_id: COMP_ARG, code: { type: 'string', description: 'The whole program' }, fields: FIELDS, media: MEDIA, font: { type: 'string', description: 'Font of its words, from list_catalog kind "fonts"' }, duration: { type: 'number', description: 'Seconds, default 5' }, start: { type: 'number', description: 'Timeline seconds' }, name: { type: 'string' }, track_id: { type: 'string' } }, ['project_id', 'code']),
    run: (user, a) => save(user, a, false),
  },
  {
    name: 'update_code_scene',
    title: 'Change a scene drawn in code',
    description: 'Change a scene made with add_code_scene or by the AI Editor: its words and colours (fields: only the ones that change), or the whole program (code). It is run first, and you get a strip of pictures. get_clip has its code and fields. For its place, size, length or effects use the tools for clips.',
    scope: 'write',
    inputSchema: obj({ ...P, ...BASE, comp_id: COMP_ARG, clip_id: { type: 'string' }, code: { type: 'string', description: 'The whole new program. Leave it out to change only fields or files' }, fields: FIELDS, media: MEDIA, font: { type: 'string' }, name: { type: 'string' } }, ['project_id', 'clip_id']),
    run: (user, a) => save(user, a, true),
  },
];
