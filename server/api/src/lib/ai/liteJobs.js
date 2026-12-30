// Jobs of several steps for Lune Lite: hiding a face, filling a reel template, mixing the sound. A small model
// loses its way in such a chain, so it only says what the job is about and the steps are done here, with the
// real tools and in the right order. A job that fails half way takes back what it did and says so: a face that
// is still seen may never be called hidden. Only shown with the skill that needs them (assistant.js: liteList).
import { DRAW_TOOL, drawScene } from './drawScene.js';
import { Unclear, pick, round } from './lite.js';
import { contentEnd, frameSize } from '@framity/shared/studio/model';

const str = (description) => ({ type: 'string', description });
const CLIPS = (description) => ({ type: 'array', items: { type: 'string' }, description });
const T = (name, description, properties, required = []) => ({ name, description, parameters: { type: 'object', properties, required } });

export const JOB_TOOLS = [
  T('hide_face', 'Hides the face in a video and follows it. Does every step: copy, tracking, blur.', { clips: CLIPS('The videos with the face, e.g. ["v3"]'), how: { type: 'string', enum: ['blur', 'pixels'], description: 'Default blur' } }, ['clips']),
  T('use_template', 'Puts a reel template into the project and the user\'s videos and photos into its places. Its answer has the example words: change them with template_words.', { template: str('Its name, only when the user said one'), clips: CLIPS('Only when the user said which ones, in this order') }),
  T('template_words', 'The words of the template just added, all in one call.', { words: { type: 'array', items: { type: 'string' }, description: 'One for each line, in the same order. "" takes a line out' } }, ['words']),
  T('mix_sound', 'Voice clear, music quiet under it and quieter still while someone speaks.', { voice: CLIPS('Clips in which someone speaks: a voice, or a video of a person talking'), music: CLIPS('The music clips'), music_level: { type: 'number', description: '0.1 to 1, only when the user said how loud' } }, ['voice', 'music']),
];
/** Only shown when the user names a website. */
export const SITE_TOOL = T('show_website', 'Opens a public website and takes pictures of it. make_video true: also puts them on the timeline on a phone or in a browser window, with the website\'s own headings.', { url: str('The website the user named'), make_video: { type: 'boolean', description: 'true when they want a video, promo or scenes; false when they only want pictures' }, size: { type: 'string', enum: ['computer', 'phone'], description: 'Only when the user said so' }, pictures: { type: 'number', description: '1 to 8, only when the user said how many' } }, ['url', 'make_video']);
export const JOB_NAMES = new Set([DRAW_TOOL, SITE_TOOL, ...JOB_TOOLS].map((t) => t.name));

/** An edit that did not work; what it had done is taken back. */
class Failed extends Error {}
const must = (r) => { if (r.failed || !r.data) throw new Failed(r.text.replace(/^Error: /, '').slice(0, 300)); return r.data; };
const edits = (list) => ['batch_edit', { edits: list.map(([tool, args]) => ({ tool, args })) }];

/**
 * ctx: { stage, names, comp, memo (kept for the whole request), run(tool, args) -> { failed, text, data }, back(changed) }.
 * Resolves to a text for the model. Throws Unclear when nothing was done and it should ask differently.
 */
export const runJob = (name, a, ctx) => ({ draw_scene: drawScene, hide_face: hideFace, use_template: useTemplate, template_words: templateWords, mix_sound: mixSound, show_website: showWebsite }[name](a || {}, ctx));

// ---- a face ----

const NOT_HIDDEN = 'The face is NOT hidden. Don\'t blur the whole clip instead. Start your answer with CANNOT and tell the user why in one sentence.';
async function hideFace(a, ctx) {
  const list = pick(a.clips ?? a.clip, ctx.stage, ctx.names), videos = list.filter((c) => c.kind === 'video');
  if (!videos.length) throw new Unclear('hide_face works on videos only.');
  const done = [], not = [], before = ctx.mark();
  for (const c of videos) {
    const part = ctx.mark(), rows = ctx.stage.tracks.filter((t) => t.type === 'video');
    let copy = null, row = null;
    try {
      // the copy has the zoom, speed and movement of the clip; right above it, so that titles stay in front
      const made = must(await ctx.run(...edits([
        ['duplicate_clips', { clip_ids: [c.id] }],
        ['add_track', { type: 'video', position: Math.max(0, rows.findIndex((t) => t.id === c.trackId)) }],
      ])));
      [copy, row] = [made.results?.[0]?.new_clip_ids?.[0], made.results?.[1]?.track_id];
      if (!copy) throw new Failed('the clip could not be copied');
      must(await ctx.run(...edits([
        ['move_clip', { clip_id: copy, track_id: row, start: c.start }],
        // (a copy that fades in would show the face under it)
        ['set_transition', { clip_id: copy, side: 'in', type: null }], ['set_transition', { clip_id: copy, side: 'out', type: null }],
        ['update_clip', { clip_id: copy, audio: { volume: 0 } }],
      ])));
      const mask = must(await ctx.run('track_video', { clip_id: copy, what: 'face_mask' })), id = mask.mask || mask.mask_id;
      if (!id) throw new Failed(mask.note || mask.message || 'no face was found');
      must(await ctx.run(...edits([
        ['set_mask', { clip_id: copy, mask_id: id, expansion: 25, feather: 15 }],
        ['add_layer_effect', a.how === 'pixels' ? { clip_id: copy, type: 'mosaic', settings: { h: 18, v: 18 } } : { clip_id: copy, type: 'gaussianBlur', settings: { blurriness: 70 } }],
        ['update_clip', { clip_id: copy, name: 'Hidden face' }], // (only called so when it is)
      ])));
      done.push(c);
    } catch (err) {
      if (!(err instanceof Failed)) throw err;
      if (copy) await ctx.run('delete_clips', { clip_ids: [copy] });
      if (row) await ctx.run('delete_tracks', { track_ids: [row] });
      ctx.back(part);
      not.push([c, err.message]);
    }
  }
  if (!done.length) { ctx.back(before); return { failed: true, text: `${not.map(([c, why]) => `${ctx.names.get(c.id)}: ${why}`).join('. ')}. ${NOT_HIDDEN}` }; }
  const n = (c) => ctx.names.get(c.id);
  return `One face is hidden and followed in ${done.map(n).join(', ')}.${not.length ? ` NOT in ${not.map(([c, why]) => `${n(c)} (${why})`).join(', ')}: say so.` : ''} Nothing more to do. Tell the user two things: only one face in a clip is followed, and they should watch it once in full before they post it, because tracking can slip.`;
}

// ---- a reel template ----

const nameOf = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
async function useTemplate(a, ctx) {
  const { stage, memo } = ctx;
  if (stage.comp) throw new Unclear('A template goes on the main timeline, and a composition is open. Nothing was changed: ask the user to close it first.');
  if (memo.card) throw new Unclear('The template is in already. Change its words with template_words.');
  const answer = await ctx.run('list_reel_templates', {}), all = answer.data?.templates || [];
  if (!all.length) return { failed: true, text: 'There are no reel templates at the moment. Nothing was changed. Start your answer with CANNOT and say so.' };
  // the user's files: those on the timeline first, in their order
  const usable = (m) => m && ['video', 'image', 'gif'].includes(m.type || m.kind), media = (id) => stage.doc.media.find((m) => m.id === id);
  const given = Array.isArray(a.clips) && a.clips.length ? pick(a.clips, stage, ctx.names) : null;
  const files = [...new Set([...(given || stage.clips).map((c) => c.mediaId), ...(given ? [] : stage.doc.media.map((m) => m.id))])].map(media).filter(usable);
  const wanted = nameOf(a.template), named = wanted && all.find((t) => nameOf(t.name) === wanted || nameOf(t.name).includes(wanted) || wanted.includes(nameOf(t.name)));
  if (wanted && !named) throw new Unclear(`There is no template "${String(a.template).slice(0, 40)}". There are: ${all.slice(0, 20).map((t) => t.name).join(', ')}. Leave template out to take the one that fits best.`);
  const fits = all.filter((t) => t.clips_needed <= files.length).sort((x, y) => y.clips_needed - x.clips_needed), t = named || fits[0];
  if (!t || t.clips_needed > files.length) {
    const least = t || [...all].sort((x, y) => x.clips_needed - y.clips_needed)[0];
    return { failed: true, text: `"${least.name}" needs ${least.clips_needed} videos or photos and there are ${files.length}. Nothing was changed. Start your answer with CANNOT and ask the user to import ${least.clips_needed - files.length} more.` };
  }
  const before = ctx.mark(), put = await ctx.run('add_reel_template', { template_id: t.template_id });
  if (put.failed || !put.data?.comp_id) return { failed: true, text: `${put.text} Nothing was changed. Start your answer with CANNOT and say why.` };
  const { comp_id, clip_id, places = [], texts = [], start = 0, duration = 0 } = put.data, left = [...files], picked = [];
  // a file that is too short would leave a hole: the next one that is long enough goes first
  for (const p of places) { const i = Math.max(0, left.findIndex((m) => (m.type || m.kind) === 'image' || !m.duration || m.duration >= p.duration)); if (left.length) picked.push([p, left.splice(i, 1)[0]]); }
  let empty = places.length - picked.length;
  const swap = ([p, m]) => ['replace_media', { comp_id, clip_id: p.clip_id, media_id: m.id }];
  if (picked.length && (await ctx.run(...edits(picked.map(swap)))).failed) for (const x of picked) if ((await ctx.run(...swap(x))).failed) empty++;
  if (picked.length && empty === places.length) {
    await ctx.run('delete_clips', { clip_ids: [clip_id] });
    ctx.back(before);
    return { failed: true, text: 'The files could not be put into the template, so it was taken out again. Start your answer with CANNOT and say so.' };
  }
  memo.card = { comp_id, texts };
  if (texts.length) memo.todo = 'The template still shows its example words. Call template_words with the user\'s own words now.';
  return [
    `"${t.name}" is in, from ${round(start)} to ${round(start + duration)} s, with ${picked.map(([, m]) => `"${m.name}"`).join(', ')}.${start > 0.05 ? ' It starts after what was there: tell the user.' : ''}${empty ? ` ${empty} place${empty === 1 ? ' is' : 's are'} still empty: tell the user.` : ''}`,
    texts.length ? `NOT finished: these are example words. Call template_words with ${texts.length} words now, in this order, each about as long as the example, only facts from the project or the user ("" takes a line out):\n${texts.map((x, i) => `${i + 1}. "${String(x.text).replace(/\s+/g, ' ').slice(0, 80)}"`).join('\n')}` : 'It has no words to change. Finished.',
  ].join('\n');
}

async function templateWords(a, ctx) {
  const { memo } = ctx;
  if (!memo.card) throw new Unclear('No template was added in this request. Use use_template first, or change_text for a title.');
  const { comp_id, texts } = memo.card, words = Array.isArray(a.words) ? a.words : [];
  if (words.length !== texts.length) throw new Unclear(`Give ${texts.length} words, one for each line in this order: ${texts.map((x) => `"${String(x.text).slice(0, 40)}"`).join(', ')}. "" takes a line out.`);
  const same = (x, w) => nameOf(x) && nameOf(x) === nameOf(w), gone = texts.filter((x, i) => !String(words[i] ?? '').trim() || same(x.text, words[i])).map((x) => x.clip_id);
  const calls = texts.flatMap((x, i) => (gone.includes(x.clip_id) ? [] : [['update_clip', { comp_id, clip_id: x.clip_id, text: { content: String(words[i]).trim().slice(0, 300) } }]]));
  if (calls.length) { const r = await ctx.run(...edits(calls)); if (r.failed) return { failed: true, text: r.text }; }
  if (gone.length) { const r = await ctx.run('delete_clips', { comp_id, clip_ids: gone }); if (r.failed) return { failed: true, text: r.text }; }
  memo.todo = '';
  return `The words are in.${gone.length ? ` ${gone.length} line${gone.length === 1 ? ' was' : 's were'} taken out.` : ''} The template is finished.`;
}

// ---- a website ----

const dark = (hex) => { const n = parseInt(String(hex).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; };
/** Words in at most `rows` lines of about `most` letters; what is too much ends with a dot dot dot. */
function inLines(text, most, rows) {
  const lines = [''];
  for (const w of String(text).replace(/\s+/g, ' ').trim().split(' ')) {
    if (!lines.at(-1) || `${lines.at(-1)} ${w}`.length <= most) lines.push(`${lines.pop()} ${w}`.trim());
    else if (lines.length < rows) lines.push(w);
    else { lines.push(`${lines.pop()}…`); break; }
  }
  return lines.join('\n');
}
const EACH = 3.2; // seconds a part of the website stays
async function showWebsite(a, ctx) {
  const { stage } = ctx, video = a.make_video === true || a.make_video === 'true';
  if (video && stage.comp) throw new Unclear('A composition is open, and this goes on the main timeline. Nothing was changed: ask the user to close it first.');
  const before = ctx.mark(), most = Math.min(8, Math.max(1, Math.round(Number(a.pictures)) || 5));
  const got = await ctx.run('capture_website', { url: String(a.url || ''), most, ...(['computer', 'phone'].includes(a.size) ? { size: a.size } : {}) });
  if (got.failed || !got.data?.pictures?.length) return { failed: true, text: `${got.text.replace(/^Error: /, '').slice(0, 300)} Nothing was changed. Start your answer with CANNOT and say why.` };
  const { pictures, look = {}, size, title, site } = got.data, n = pictures.length, name = site || new URL(got.data.url).hostname.replace(/^www\./, '');
  const facts = `${n} picture${n === 1 ? '' : 's'} of "${name}" (${pictures.map((p) => `"${p.shows}"`).join(', ')}) ${n === 1 ? 'is' : 'are'} in Media.`;
  if (!video) return `${facts} Not on the timeline. Finished: say it in one sentence.`;
  const { width, height } = frameSize(stage.doc.settings || {}), tall = height > width, start = round(contentEnd(stage.doc)), total = round(n * EACH);
  const paper = /^#[0-9a-f]{6}$/i.test(look.background) ? look.background : '#ffffff', ink = dark(paper) ? '#ffffff' : '#111318', phone = size === 'phone';
  // the paper of the website behind it all, a little off so that its pages stand out
  const back = must(await ctx.run('add_layer', { kind: 'solid', start, duration: total, fill: dark(paper) ? '#15171d' : '#eceef3' }));
  const rows = []; // (all screens on one track, all titles on the one above)
  const part = (p, i) => {
    const at = { start: round(start + i * EACH), duration: EACH }, words = inLines(p.shows || (i ? name : title || name), tall ? 14 : 38, tall ? 3 : 2);
    return [
      ['add_device_mockup', { media_id: p.media_id, device: phone ? 'phone' : 'browser', url: name, ...(rows[0] ? { track_id: rows[0] } : {}), size: phone ? (tall ? 0.58 : 0.68) : 0.72, transform: { x: 0, y: tall ? 0.15 : 0.1 }, ...at }],
      ['add_text', { text: words, ...(rows[1] ? { track_id: rows[1] } : {}), style: { color: dark(paper) ? ink : '#111318', size: tall ? 58 : 64, align: 'center' }, transform: { x: 0, y: tall ? -0.26 : -0.38 }, animation: { in: 'slideUp' }, ...at }],
    ];
  };
  let put = await ctx.run(...edits(part(pictures[0], 0)));
  const made = put.failed ? [] : put.data.results;
  if (!put.failed && n > 1) {
    rows.push(...made.map((r) => r.track_id));
    put = await ctx.run(...edits(pictures.slice(1).flatMap((p, i) => part(p, i + 1))));
    if (!put.failed) made.push(...put.data.results);
  }
  if (put.failed) {
    await ctx.run('delete_clips', { clip_ids: [back.clip_id, ...made.map((r) => r.clip_id)] });
    ctx.back(before);
    return { failed: true, text: `${facts} They could not be put on the timeline: ${put.text.slice(0, 200)} Tell the user the pictures are in Media.` };
  }
  const screens = made.map((r) => r.clip_id).filter((_, i) => i % 2 === 0);
  await ctx.run('animate_clips', { clip_ids: screens, in: 'fadeUp', loop: 'float' });
  return `${facts} They are on the timeline from ${start} to ${round(start + total)} s, each ${EACH} s on a ${phone ? 'phone' : 'browser window'} with the heading of that part. There is no music: say that you can add some. Finished, unless the user asked for more.`;
}

// ---- the sound ----

async function mixSound(a, ctx) {
  const { stage, names } = ctx, sound = (c) => !!c.audio && ['audio', 'video', 'compound'].includes(c.kind);
  const list = (v) => (Array.isArray(v) ? v.length : v) ? pick(v, stage, names).filter(sound) : [];
  const music = list(a.music).filter((c) => c.kind === 'audio'), voice = list(a.voice).filter((c) => !music.includes(c));
  if (!music.length) throw new Unclear('Say which clip is the music: a sound clip from the list. For one clip that is only too loud or too quiet use sound.');
  if (!voice.length) throw new Unclear('Say in which clips someone speaks. Nobody does: use sound to make the music quieter.');
  const has = a.music_level !== undefined && a.music_level !== null && Number.isFinite(Number(a.music_level));
  // under a voice at most 0.4; one that is below that already goes down a little more, never up
  const level = (c) => (has ? Math.min(1, Math.max(0.05, Number(a.music_level))) : round(Math.max(0.08, Math.min(0.4, (c.audio.volume ?? 1) * 0.6)), 2));
  const r = await ctx.run(...edits([
    ...voice.map((c) => ['update_clip', { clip_id: c.id, audio: { role: 'voice', enhance_voice: true, volume: Math.max(1, c.audio.volume ?? 1) } }]),
    ...music.map((c) => ['update_clip', { clip_id: c.id, audio: { role: 'music', duck: true, volume: level(c), eq: { mid: -3 }, ...(c.audio.fadeIn ? {} : { fade_in: 0.3 }), ...(c.audio.fadeOut ? {} : { fade_out: Math.min(1.5, round(c.duration / 4)) }) } }]),
  ]));
  if (r.failed) return { failed: true, text: r.text };
  return `The voice (${voice.map((c) => names.get(c.id)).join(', ')}) is clear and at full loudness. The music (${music.map((c) => `${names.get(c.id)} at ${level(c)}`).join(', ')}) goes down by itself while someone speaks. Finished: say it in one sentence.`;
}
