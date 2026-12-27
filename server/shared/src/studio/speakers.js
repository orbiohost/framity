// Who says what in the captions. The name of the speaker is on every word (word.speaker), so it follows
// the words through cuts, copies, undo and the server's copy of the transcript. How it shows on
// screen belongs to the project: captions.speakers = { names, colors, palette: { [name]: '#rrggbb' } }.
import { transcripts } from './transcript.js';
import { uid } from './model.js';

/** 1 credit for every 20 seconds begun, 3 a minute. */
export const SPEAKER_CREDITS_PER_MINUTE = 3;
export const speakerCredits = (seconds) => (seconds > 0 ? Math.max(1, Math.ceil((seconds * SPEAKER_CREDITS_PER_MINUTE) / 60 - 1e-6)) : 0);
export const SPEAKER_MAX_SECONDS = 90 * 60;
export const SPEAKER_MAX_BYTES = 25 * 1024 * 1024; // what Cueito takes
export const MAX_SPEAKERS = 8;
export const MAX_SPEAKER_NAME = 40;
export const SPEAKER_COLORS = ['#FFD60A', '#64D2FF', '#FF7AA8', '#7CF29C', '#FFA94D', '#C4A5FF', '#5EEAD4', '#FF8A80'];

export const cleanSpeaker = (name) => String(name ?? '').replace(/[\s<>]+/g, ' ').trim().slice(0, MAX_SPEAKER_NAME);

/** The speakers of some lines, in the order they first speak. */
export function speakersOf(segments) {
  const names = new Set();
  for (const s of segments || []) for (const w of s.words || []) if (w.speaker) names.add(w.speaker);
  return [...names];
}
/** Everybody in the captions of a project, whichever file they speak in. */
export const speakersIn = (cap) => [...new Set(transcripts(cap).flatMap((t) => speakersOf(t.segments)))];

/** name -> colour: the one the user chose, else the next of the list. */
export function speakerPalette(cap) {
  const own = cap?.speakers?.palette || {};
  return new Map(speakersIn(cap).map((name, i) => [name, own[name] || SPEAKER_COLORS[i % SPEAKER_COLORS.length]]));
}

const lineSpeaker = (seg) => seg?.words?.find((w) => w.speaker)?.speaker || '';
export { lineSpeaker };

/** Words in a row said by the same person: [{ start, end, speaker }]. */
export function turnsOf(words) {
  const turns = [];
  for (const w of words) {
    const last = turns.at(-1);
    if (last && last.speaker === (w.speaker || '')) last.end = Math.max(last.end, w.end);
    else turns.push({ start: w.start, end: w.end, speaker: w.speaker || '' });
  }
  return turns.filter((t) => t.speaker);
}

const ENDS = /[.!?।॥…]["'”’)]*$/;
const NEAR = 5, NEAR_SECONDS = 1.6;

/**
 * People change where a sentence ends or after a pause. Heard changes are often some words off, so
 * each moves to such a place close by, when there is one.
 */
function settle(words, who) {
  const out = [...who];
  const gap = (i) => words[i].start - words[i - 1].end; // before word i
  const good = (i) => ENDS.test(words[i - 1].word.trim()) || gap(i) > 0.35;
  for (let i = 1; i < words.length; i++) {
    if (out[i] === out[i - 1] || good(i)) continue;
    let from = i - 1, to = i + 1; // the two turns that meet here
    while (from > 0 && out[from - 1] === out[i - 1]) from--;
    while (to < words.length && out[to] === out[i]) to++;
    let best = 0;
    for (let k = 1; k <= NEAR && !best; k++) {
      for (const at of [i - k, i + k]) if (!best && at > from && at < to && Math.abs(words[at].start - words[i].start) <= NEAR_SECONDS && good(at)) best = at;
    }
    if (!best) continue;
    if (best < i) out.fill(out[i], best, i);
    else out.fill(out[i - 1], i, best);
    i = Math.max(i, best);
  }
  return out;
}

/** A line where two people speak becomes two lines. */
function splitLines(segments) {
  return segments.flatMap((s) => {
    const parts = [];
    for (const w of s.words || []) {
      if (parts.length && (parts.at(-1)[0].speaker || '') === (w.speaker || '')) parts.at(-1).push(w);
      else parts.push([w]);
    }
    if (parts.length < 2) return [s];
    return parts.map((words, i) => ({ ...s, id: i ? uid('cap_') : s.id, start: i ? words[0].start : s.start, end: i === parts.length - 1 ? s.end : words.at(-1).end, text: words.map((w) => w.word.trim()).join(' '), words }));
  });
}

/**
 * Puts the speakers on the lines. turns: [{ start, end, speaker }] in the same seconds as the lines, in
 * order. Each word gets the turn it is in, else the nearest one. exact: the turns are right as they are.
 */
export function applyTurns(segments, turns, { exact = false } = {}) {
  const list = turns.filter((t) => t.speaker);
  if (!list.length) return segments;
  const order = [...list].sort((a, b) => a.start - b.start);
  let from = 0;
  const words = segments.flatMap((s) => s.words || []).sort((a, b) => a.start - b.start);
  const who = words.map((w) => {
    while (from < order.length - 1 && order[from].end < w.start - 30) from++; // far behind us
    let best = null, most = -Infinity;
    for (let i = from; i < order.length; i++) {
      const over = Math.min(order[i].end, w.end) - Math.max(order[i].start, w.start); // below 0: how far away
      if (over > most) [best, most] = [order[i], over];
      if (order[i].start > w.end + 30) break;
    }
    return best.speaker;
  });
  const settled = exact ? who : settle(words, who), of = new Map(words.map((w, i) => [w, settled[i]]));
  if (exact) { // new words for the same speech: a line that is nearly all one person's stays whole
    for (const s of segments) {
      const count = new Map();
      for (const w of s.words || []) count.set(of.get(w), (count.get(of.get(w)) || 0) + 1);
      const [name, most] = [...count].sort((x, y) => y[1] - x[1])[0] || [];
      if (most >= s.words.length * 0.7) for (const w of s.words) of.set(w, name);
    }
  }
  return splitLines(segments.map((s) => ({ ...s, words: (s.words || []).map((w) => ({ ...w, speaker: of.get(w) })) })));
}

/**
 * The names for the people heard (spk_1, …): the ones they had in these lines before, when they speak
 * for most of the same words, else "Speaker 1", … `taken`: names in the other files of the project,
 * where Speaker 1 may be somebody else.
 */
export function nameTurns(turns, { before = [], taken = [] } = {}) {
  const heard = [...new Set(turns.map((t) => t.speaker))], old = turnsOf(before.flatMap((s) => s.words || [])), pairs = [];
  for (const id of heard) {
    for (const name of new Set(old.map((t) => t.speaker))) {
      let both = 0;
      for (const a of turns) if (a.speaker === id) for (const b of old) if (b.speaker === name) both += Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
      if (both > 0) pairs.push([both, id, name]);
    }
  }
  const names = new Map(), used = new Set();
  for (const [, id, name] of pairs.sort((a, b) => b[0] - a[0])) if (!names.has(id) && !used.has(name)) (names.set(id, name), used.add(name));
  let n = 1;
  for (const id of heard) {
    if (names.has(id)) continue;
    while (used.has(`Speaker ${n}`) || taken.includes(`Speaker ${n}`)) n++;
    names.set(id, `Speaker ${n}`);
    used.add(`Speaker ${n}`);
  }
  return turns.map((t) => ({ ...t, speaker: names.get(t.speaker) }));
}

/** New lines for the same sound (made again, translated) keep who said what. */
export const carrySpeakers = (before, after) => (speakersOf(before).length && !speakersOf(after).length ? applyTurns(after, turnsOf(before.flatMap((s) => s.words || [])), { exact: true }) : after);

const withSpeaker = (w, name) => {
  const { speaker: _old, ...rest } = w;
  return name ? { ...rest, speaker: name } : rest;
};
/** One line is said by somebody else ('' = nobody in particular). */
export const setLineSpeaker = (segments, id, name) => segments.map((s) => (s.id === id ? { ...s, words: s.words.map((w) => withSpeaker(w, name)) } : s));

/** Changes a name in the whole project, in place. A name that is there already: the two become one. '' takes it off. */
export function renameSpeaker(cap, from, to) {
  const change = (segments) => (segments || []).map((s) => (s.words?.some((w) => w.speaker === from) ? { ...s, words: s.words.map((w) => (w.speaker === from ? withSpeaker(w, to) : w)) } : s));
  const color = cap.speakers?.palette?.[from] || speakerPalette(cap).get(from), there = speakersIn(cap).includes(to);
  cap.segments = change(cap.segments);
  if (cap.others) cap.others = cap.others.map((t) => ({ ...t, segments: change(t.segments) }));
  const { [from]: _gone, ...palette } = cap.speakers?.palette || {};
  cap.speakers = { ...cap.speakers, palette: to && !there && color ? { ...palette, [to]: color } : palette };
}
