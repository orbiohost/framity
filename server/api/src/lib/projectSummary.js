// A Studio project in short, for the Assistant: its shape, colours, fonts, usual animation, sound and
// parts. Made from the project itself each time it is read: no AI, no credits, never out of date. The
// user never sees it. Kept in StudioProject.notes is only `seen`: what the files show (ai/sight.js).
import { speakersIn } from '@framity/shared/studio/speakers';
import { clipEnd, clipsOnTrack, frameSize, projectDuration } from '@framity/shared/studio/model';
import { timelineSegments } from '@framity/shared/studio/transcript';
import { prisma } from '../db.js';
import { parseJson } from './studioProjects.js';
import { shotsOf } from './ai/shots.js';

export const SUMMARY_MOST = 3000, SUMMARY_SHORT = 1500;
const round = (n) => Math.round(n * 100) / 100;
// eslint-disable-next-line no-control-regex
const line = (s, max) => { const t = String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t; };
const key = (userId, clientId) => ({ userId_clientId: { userId, clientId } });

/** What was seen in the files: { media id: { about, shots, looked } }. */
export const seenIn = (row) => { const s = parseJson(row?.notes, {})?.seen; return s && typeof s === 'object' ? s : {}; };

const turns = new Map(); // "user:project" -> the last change in line, so two at once don't lose one
/** Adds to what was seen. Never makes a new version of the project. Resolves to all of it. */
export async function addSeen(userId, clientId, seen) {
  const id = `${userId}:${clientId}`, work = async () => {
    const row = await prisma.studioProject.findUnique({ where: key(userId, clientId), select: { notes: true } });
    if (!row) return null;
    const all = Object.fromEntries(Object.entries({ ...seenIn(row), ...seen }).slice(-120));
    await prisma.studioProject.update({ where: key(userId, clientId), data: { notes: JSON.stringify({ ...parseJson(row.notes, {}), seen: all }) } });
    return all;
  };
  const turn = (turns.get(id) || Promise.resolve()).then(work, work);
  turns.set(id, turn);
  try { return await turn; } finally { if (turns.get(id) === turn) turns.delete(id); }
}

/** A copy of a project takes it along; its files have new ids. */
export async function copySeen(userId, from, to, map) {
  const was = Object.entries(seenIn(await prisma.studioProject.findUnique({ where: key(userId, from), select: { notes: true } })));
  if (was.length) await addSeen(userId, to, Object.fromEntries(was.map(([id, s]) => [map[id] || id, s])));
}

// ---- the facts ---

const count = (list) => { const m = new Map(); for (const v of list) if (v) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const often = (list, most) => count(list).slice(0, most).map(([v, n]) => (n > 1 ? `${v} (${n})` : v)).join(', ');
const hex = (c) => (typeof c === 'string' && /^(#[0-9a-f]{3,8}|rgba?\([^)]*\))$/i.test(c.trim()) ? c.trim().toLowerCase() : null);

function styleOf(doc) {
  const clips = [...doc.clips, ...(doc.comps || []).flatMap((c) => c.nested?.clips || [])], texts = clips.filter((c) => c.text), out = [], { width, height } = frameSize(doc.settings || {});
  out.push(`- ${width} x ${height} (${doc.settings?.aspect || 'custom'}), ${doc.settings?.fps || 30} fps, ${round(projectDuration(doc))} s, background ${doc.settings?.background || '#000000'}`);
  const colours = often([...texts.flatMap((c) => [hex(c.text.color), c.text.background && hex(c.text.bgColor)]), ...clips.flatMap((c) => [hex(c.shape?.fill), hex(c.fill), hex(c.motion?.color)])], 7);
  if (colours) out.push(`- Colours: ${colours}`);
  if (texts.length) {
    const fonts = count(texts.map((c) => c.text.font)).slice(0, 4).map(([f]) => { const sizes = texts.filter((c) => c.text.font === f).map((c) => Math.round((c.text.size || 0) * (c.transform?.scale ?? 1))); return `${f} ${Math.min(...sizes) === Math.max(...sizes) ? sizes[0] : `${Math.min(...sizes)} to ${Math.max(...sizes)}`} px`; });
    out.push(`- Fonts: ${fonts.join(', ')}`);
    const come = often(texts.flatMap((c) => [c.moves?.in?.id, c.text.anim?.in !== 'none' && c.text.anim?.in, ...(c.text.animators || []).map((a) => a.name)]), 5), go = often(texts.map((c) => c.text.anim?.out !== 'none' && c.text.anim?.out), 3);
    if (come || go) out.push(`- Texts come in with ${come || 'nothing'}${go ? `, leave with ${go}` : ''}`);
  }
  const cuts = often(clips.map((c) => c.transitionIn?.type), 4), looks = often(clips.map((c) => c.color?.filter), 3), effects = often(clips.flatMap((c) => [...(c.effects || []), ...(c.gfx || [])].map((e) => e.type)), 5);
  if (cuts) out.push(`- Transitions: ${cuts}`);
  if (looks || effects) out.push(`- Look: ${[looks && `filter ${looks}`, effects && `effects ${effects}`].filter(Boolean).join('; ')}`);
  const sounds = doc.clips.filter((c) => c.kind === 'audio'), name = (c) => line(c.name || doc.media.find((m) => m.id === c.mediaId)?.name || 'sound', 40), role = (r) => sounds.filter((c) => c.audio?.role === r);
  if (sounds.length) out.push(`- Sound: ${[role('music').length && `music ${[...new Set(role('music').map(name))].slice(0, 2).join(', ')}`, role('voice').length && `${role('voice').length} voice clips`, role('sfx').length && `${role('sfx').length} sound effects`, sounds.filter((c) => !['music', 'voice', 'sfx'].includes(c.audio?.role)).slice(0, 3).map(name).join(', ')].filter(Boolean).join('; ')}`);
  const lines = doc.captions?.segments?.length || 0, who = speakersIn(doc.captions);
  if (lines) out.push(`- Captions: ${lines} lines, ${doc.captions.enabled === false ? 'hidden' : `style ${doc.captions.presetId || 'own'}`}${who.length ? `, speakers ${who.slice(0, 8).map((n) => line(n, 40)).join(', ')}` : ''}`);
  return out;
}

/** How it looks, as lines without its length and what is said in it: for a style that is used again (campaignStyle.js). */
export const looksOf = (doc) => styleOf(doc).filter((l) => /^- (Colours|Fonts|Texts|Transitions|Look)\b/.test(l));
/** The colours (background first) and the font used most. */
export function measured(doc) {
  const clips = [...doc.clips, ...(doc.comps || []).flatMap((c) => c.nested?.clips || [])], texts = clips.filter((c) => c.text), code = clips.filter((c) => c.kind === 'code');
  const full = (c) => { const h = hex(c); return h && /^#[0-9a-f]{3}$/.test(h) ? `#${[...h.slice(1)].map((x) => x + x).join('')}` : h && /^#[0-9a-f]{6}/.test(h) ? h.slice(0, 7) : null; };
  const most = count([...code.flatMap((c) => (c.code?.fields || []).filter((f) => f.type === 'color').map((f) => full(f.value))), ...texts.flatMap((c) => [full(c.text.color), c.text.background && full(c.text.bgColor)]), ...clips.flatMap((c) => [full(c.shape?.fill), full(c.fill), full(c.motion?.color)])]).map(([v]) => v);
  const back = full(doc.settings?.background) || '#000000';
  return { colors: [...new Set([back, ...most])].slice(0, 6), font: count([...texts.map((c) => c.text.font), ...code.map((c) => c.code?.font)])[0]?.[0] || '', seconds: round(projectDuration(doc)) };
}

/** The video in its parts: each clip of the main row, or stretches of time when it has none. */
function partsOf(doc, seen, size) {
  const main = doc.tracks.find((t) => t.main), row = main ? clipsOnTrack(doc, main.id) : [], end = projectDuration(doc), n = Math.min(12, Math.ceil(end / 5));
  const parts = row.length ? row.map((c) => ({ c, from: c.start, to: clipEnd(c) })) : Array.from({ length: n }, (_, i) => ({ from: (end * i) / n, to: (end * (i + 1)) / n }));
  const speech = doc.captions ? timelineSegments(doc) : [];
  return parts.map(({ c, from, to }) => {
    const during = (x) => Math.min(x.end ?? clipEnd(x), to) - Math.max(x.start, from) > 0.2, starts = (x) => x.start >= from - 0.05 && x.start < to - 0.05;
    const shows = c ? shotsOf(c, seen).map((s) => s.what).join('; ') : '', said = speech.filter((s) => starts(s)).map((s) => s.text).join(' ');
    const over = doc.clips.filter((x) => x !== c && !['audio', 'adjustment', 'null', 'camera', 'light'].includes(x.kind) && during(x) && starts(x)).map((x) => (x.text ? `"${line(x.text.content, 40)}"` : x.motion ? `${x.motion.type} graphic` : x.name ? line(x.name, 30) : x.kind));
    return [`- ${round(from)}-${round(to)} s${c ? ` ${line(c.name || doc.media.find((m) => m.id === c.mediaId)?.name || c.kind, 40)} [${c.id}]` : ''}`, shows && `shows ${line(shows, size)}`, over.length && `on it ${over.slice(0, 5).join(', ')}`, said && `said "${line(said, size)}"`].filter(Boolean).join('; ');
  });
}
/** As many lines as fit; the middle goes first. */
function fit(lines, max) {
  const all = lines.join('\n');
  if (all.length <= max) return all;
  const head = [], tail = [];
  let left = max - 40;
  for (let i = 0, j = lines.length - 1; i <= j; i++, j--) {
    if (lines[i].length + 1 > left) break;
    head.push(lines[i]); left -= lines[i].length + 1;
    if (i === j || lines[j].length + 1 > left) continue;
    tail.unshift(lines[j]); left -= lines[j].length + 1;
  }
  return [...head, `- (${lines.length - head.length - tail.length} more parts)`, ...tail].join('\n');
}

/** All of it as text, at most `max` characters. parts: false leaves out what the Assistant's own list of clips says anyway. */
export function summaryOf(doc, seen = {}, { max = SUMMARY_MOST, parts = true, name = doc.name } = {}) {
  const out = [`# ${line(name || 'Untitled project', 80)}`];
  out.push('', '## Style', ...fit(styleOf(doc), Math.round(max * 0.4)).split('\n'));
  if (parts) { const left = max - out.join('\n').length - 14, n = Math.max(1, doc.clips.length); out.push('', '## Parts', fit(partsOf(doc, seen, Math.max(40, Math.min(160, Math.round(left / n)))), left)); }
  return out.join('\n').slice(0, max);
}
