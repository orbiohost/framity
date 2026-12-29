// What would make this video better, worked out from the project itself: no AI, no credits. The Assistant shows
// them as buttons, the AI Editor on its result, and connected apps get them with the project. Never more than
// three, each with its reason and its price, and none of them ever starts by itself.
//   { id, title, why, credits, say: what a user would write, tool, args: the call an app makes }
import { captionCredits } from '@framity/shared';
import { musicCredits } from '@framity/shared/studio/aiMusic';
import { clipEnd, clipsOnTrack, projectDuration } from '@framity/shared/studio/model';
import { hasAnyCaptions, timelineSegments } from '@framity/shared/studio/transcript';
import { voiceCredits } from '@framity/shared/studio/voices';
import { prisma } from '../db.js';
import { hasAiMusic } from './aiMusic.js';
import { hasVoice } from './speech.js';
import { parseJson } from './studioProjects.js';

export const MOST = 3;
const text = (v) => JSON.stringify(v ?? '').toLowerCase();

/** has: { music, voice, brand: [colours] | null }: what the server and this user have. */
export function suggestFor(doc, has = {}) {
  const end = projectDuration(doc), clips = doc.clips || [], out = [];
  if (end < 1 || !clips.length) return out;
  const add = (score, s) => out.push({ score, credits: 0, ...s });
  const media = new Map((doc.media || []).map((m) => [m.id, m])), role = (r) => clips.filter((c) => c.kind === 'audio' && c.audio?.role === r);
  const films = clips.filter((c) => c.kind === 'video' && !c.audio?.muted && (c.audio?.volume ?? 1) > 0 && media.get(c.mediaId)?.hasAudio !== false), voices = role('voice'), music = [...role('music'), ...clips.filter((c) => c.kind === 'audio' && !c.audio?.role && (c.duration || clipEnd(c) - c.start) > 20)];
  const captioned = hasAnyCaptions(doc.captions), spoken = [...films, ...voices], said = spoken.reduce((n, c) => n + clipEnd(c) - c.start, 0);
  if (spoken.length && said > 4 && !captioned) add(voices.length ? 9 : 8, { id: 'captions', title: 'Add captions', why: 'Most people watch without sound, and there are no captions yet', credits: captionCredits(said), say: 'Add captions to the speech', tool: 'make_captions', args: {} });
  if (!music.length && end >= 5) {
    if (has.music) add(7, { id: 'ai-music', title: 'Music made for this video', why: 'There is no music yet. AI music gets the length and the mood of the video', credits: musicCredits(end), say: 'Make AI music that fits this video', tool: 'add_ai_music', args: {} });
    add(has.music ? 5.5 : 7, { id: 'music', title: 'Add background music', why: 'There is no music yet', say: 'Add background music that fits', tool: 'add_music', args: {} });
  }
  if (captioned) {
    const s = timelineSegments(doc).sort((a, b) => a.start - b.start), gaps = s.slice(1).map((x, i) => x.start - s[i].end).filter((g) => g > 1.2);
    if (gaps.length >= 2) add(8.5, { id: 'silence', title: 'Cut the pauses', why: `There are ${gaps.length} long pauses in the speech`, say: 'Cut the long pauses in the speech', tool: 'remove_silence', args: {} });
  }
  const texts = clips.filter((c) => c.text?.content), main = doc.tracks.find((t) => t.main), row = main ? clipsOnTrack(doc, main.id).filter((c) => ['video', 'image'].includes(c.kind)) : [];
  if (has.voice && !spoken.length && !captioned && texts.length >= 3 && end >= 8) { const words = texts.map((c) => c.text.content).join('. '); add(6, { id: 'voice', title: 'Let an AI voice say it', why: 'The video tells its story only with text', credits: voiceCredits([words]), say: 'Add an AI voice that says the texts', tool: 'add_voiceover', args: {} }); }
  if (has.brand?.length && !has.brand.some((c) => text([clips, doc.comps]).includes(c.toLowerCase()))) add(6.5, { id: 'brand', title: 'Use my brand', why: 'None of your brand colours are in this video', say: 'Use my brand colours, font and logo', tool: 'apply_brand_kit', args: {} });
  if (row.length >= 3 && !row.some((c) => c.transitionIn || c.transitionOut)) add(5, { id: 'transitions', title: 'Smooth the cuts', why: `${row.length} clips follow each other without a transition`, say: 'Add fitting transitions between the clips', tool: 'transition_all', args: {} });
  const still = row.filter((c) => c.kind === 'image' && !Object.values(c.keyframes || {}).some((k) => k?.length) && !c.kenBurns && !Object.keys(c.moves || {}).length && !c.expr);
  if (still.length >= 2) add(5.8, { id: 'motion', title: 'Bring the photos to life', why: `${still.length} photos stand still`, say: 'Add slow zooms to the photos', tool: 'animate_clips', args: {} });
  if (row.length && end > 6 && !captioned && !texts.some((c) => c.start < 2.5)) add(5.2, { id: 'hook', title: 'Start with a strong line', why: 'There are no words in the first seconds, which decide who stays', say: 'Add a strong hook title at the start', tool: 'add_text', args: {} });
  if (texts.length >= 3 && !role('sfx').length && music.length) add(4, { id: 'sfx', title: 'Add sound effects', why: 'The titles come in without a sound', say: 'Add fitting sound effects to the titles', tool: 'add_sfx', args: {} });
  // one kind of music is enough
  const best = out.sort((a, b) => b.score - a.score).filter((s, i, all) => s.id !== 'music' || !all.some((x) => x.id === 'ai-music') || all.length <= 2);
  return best.slice(0, MOST).map(({ score: _s, ...s }) => s);
}

/** The same for a project of this user, with what they have. A hiccup is no suggestions, never an error. */
export async function suggestionsFor(userId, doc, campaign = null) {
  try {
    const kit = await prisma.brandKit.findFirst({ where: { userId, ...(campaign?.kitId ? { id: campaign.kitId } : {}) } });
    const brand = (parseJson(kit?.data, {})?.colors || []).map((c) => String(c?.hex || '').slice(0, 7)).filter((h) => /^#[0-9a-f]{6}$/i.test(h));
    return suggestFor(doc, { music: hasAiMusic(), voice: hasVoice(), brand: brand.length ? brand : null });
  } catch (err) {
    console.warn('suggest: not worked out', err.message);
    return [];
  }
}

/** For connected apps: short, with the call. */
export const forApps = (list, projectId) => list.map((s) => ({ idea: s.title, why: s.why, credits: s.credits || 'free', tool: s.tool, ...(projectId ? { project_id: projectId } : {}) }));
export const APPS_NOTE = 'Ideas only. Tell the user the ones that fit and their price, and wait for a yes before anything that costs credits';
