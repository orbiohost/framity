// AI music for an AI video (Cueito Kyoku, ../aiMusic.js), when the user chose it. The server makes the track
// and lays it under the video. It is part of the price of the video: agreed on before (input.musicCredits),
// taken together with the rest at the end, and not taken when there is no track.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AI_MUSIC_IDS, musicCredits } from '@framity/shared/studio/aiMusic';
import { aiMusicCredits } from '@framity/shared/studio/aiEditor';
import { uid } from '@framity/shared/studio/model';
import { cleanMusic, hasAiMusic, makeMusic } from '../aiMusic.js';
import { edit as change } from '../mcp/edit.js';
import { addFiles } from '../mcp/mediaTools.js';
import { placeSound } from '../mcp/soundTools.js';
import { planSeconds } from './plan.js';

/** This video gets AI music: chosen, possible, and part of the agreed price. */
export const wantsTune = (edit) => hasAiMusic() && edit.input.options?.music === 'ai' && edit.input.musicCredits > 0;

/** What its AI music takes, by the length of the plan. */
export const tuneCredits = (edit) => (!edit.plan || edit.facts?.tune || !hasAiMusic() || ['own', 'none'].includes(edit.plan.music) ? 0 : aiMusicCredits(edit.input.options, edit.input.files, planSeconds(edit.plan)));

/** The price of a video whose music took `take` credits instead of what was agreed on. Never more. */
export function settled(edit, take) {
  const agreed = edit.input.musicCredits || 0, now = Math.min(agreed, take);
  return edit.charged || now === agreed ? {} : { credits: Math.max(0, (edit.credits || 0) - agreed + now), input: { ...edit.input, musicCredits: now } };
}

const READY = { trap: { prompt: 'Hard trap beat with deep 808 bass, crisp hi-hats and a dark synth melody, energetic, for a fast sport or fashion video' } };
/** What to ask for, best first: the words of the plan, then a ready style that is never refused. */
function specsFor(plan, { style, seconds, bpm }) {
  const usual = plan.style === 'festival' ? { style: 'festive' } : AI_MUSIC_IDS.includes(style) ? { style } : READY[style] || { style: 'upbeat' };
  // (a few words alone say too little: the ready style fills them up)
  return [...(plan.tune ? [{ prompt: `${plan.tune.replace(/[.\s]*$/, '.')} Instrumental, no vocals.`, ...(plan.tune.length < 60 && usual.style ? { style: usual.style } : {}), ...(bpm ? { bpm } : {}) }] : []), usual].map((s) => cleanMusic({ ...s, seconds }));
}

/** Makes the track, as a file of the project (facts.tune). wanted: { style, seconds, volume, bpm } from build.js. */
export async function makeTune(s, wanted) {
  const { edit } = s, name = 'AI music';
  let made, spec;
  for (const one of specsFor(edit.plan, wanted)) {
    try {
      made = await makeMusic(s.user, spec = one, { included: true });
      break;
    } catch (err) {
      if (err.status !== 422) throw err; // only a description that was refused is worth other words
      console.warn('ai: music refused', edit.id, one.prompt || one.style);
    }
  }
  if (!made) throw new Error('every description was refused');
  const folder = await mkdtemp(path.join(os.tmpdir(), 'framity-ai-'));
  try {
    const file = path.join(folder, 'music.wav');
    await writeFile(file, made.file);
    const { media: [media] } = await addFiles(edit.userId, { id: edit.projectId, files: [{ mediaId: uid('m_'), file, name, extra: { made: { tool: 'aimusic', ...spec }, name } }] });
    // the track and its price in one go: after a restart neither is there twice
    await s.save({ facts: { ...s.edit.facts, tune: { media } }, ...settled(s.edit, musicCredits(wanted.seconds)) });
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}

/** Lays it under the whole video. */
export async function placeTune(s, wanted) {
  const { media } = s.edit.facts.tune, length = Math.min(wanted.seconds, media.duration || wanted.seconds);
  await change(s.user, { project_id: s.edit.projectId }, (doc) => {
    if (doc.clips.some((c) => c.mediaId === media.id)) return {};
    const own = structuredClone(media);
    if (!doc.media.some((m) => m.id === own.id)) doc.media.push(own);
    placeSound(doc, own, { start: 0, length, role: 'music', duck: true, volume: wanted.volume, fade_in: 0.3, fade_out: Math.min(2, length / 4) });
    return {};
  }, { attempts: 8 });
}
