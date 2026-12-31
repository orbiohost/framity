/*
 * A video and its own sound on an audio clip (Detach audio links the two): when an edit moves or
 * retimes the picture (a ripple, the magnetic track closing up, a new speed, a freeze frame), the
 * sound goes along, or the two would no longer match. Trimming one of them alone stays possible.
 */
import { clipEnd } from './model.js';
import { overlaps, trackWithRoom, trimEnd, trimStart } from './ops.js';

const NEAR = 0.05;
const near = (a, b, d = NEAR) => Math.abs(a - b) < d;
const speedOf = (c) => c.speed || 1;
const plain = (c) => !c.ramp && !c.freeze && !c.keyframes?.remap?.length;
/** Where on the timeline the file's first moment would play (plain clips; a reversed one ends with its `in`). */
const zero = (c) => (c.reverse ? clipEnd(c) + (c.in || 0) / speedOf(c) : c.start - (c.in || 0) / speedOf(c));
const sameRate = (a, b) => near(speedOf(a), speedOf(b), 1e-4) && !!a.reverse === !!b.reverse && JSON.stringify(a.ramp || null) === JSON.stringify(b.ramp || null);
/** The same part of the file, at the same time, at the same speed. */
const twins = (v, a) => near(v.start, a.start) && near(v.duration, a.duration) && near(v.in || 0, a.in || 0) && sameRate(v, a) && !v.freeze && !a.freeze;
const matched = (v, a) => twins(v, a) || (plain(v) && plain(a) && sameRate(v, a) && near(zero(v), zero(a)));
const shared = (v, a) => Math.min(clipEnd(v), clipEnd(a)) - Math.max(v.start, a.start);

/** The clip's own sound (or, for a sound, its picture) among `clips`, or null. */
export function partnerOf(clips, clip) {
  if (!clip?.groupId || !clip.mediaId || !['video', 'audio'].includes(clip.kind)) return null;
  let best = null;
  for (const c of clips) {
    if (c.groupId !== clip.groupId || c.mediaId !== clip.mediaId || c.kind === clip.kind) continue;
    const [v, a] = clip.kind === 'video' ? [clip, c] : [c, clip];
    if (v.kind !== 'video' || a.kind !== 'audio' || !v.audioDetached || !matched(v, a)) continue;
    // (one group can hold several cuts of the same video: the one it plays with)
    const s = shared(v, a);
    if (s > 0 && (!best || s > best.s)) best = { c, s };
  }
  return best?.c || null;
}

/** The clips' places before an edit, for keepLinked. */
export const placesOf = (doc) => (doc.settings?.linkedSelection === false || !doc.clips.some((c) => c.kind === 'audio' && c.groupId) ? null : doc.clips.map((c) => ({ ...c })));

/**
 * Bring the sounds along with the pictures that changed since `was` (placesOf before the edit).
 * check: ids of sounds that may lie on others now, besides the ones moved here.
 */
export function keepLinked(doc, was, check = []) {
  if (!was) return;
  const before = new Map(was.map((c) => [c.id, c]));
  const now = new Map(doc.clips.map((c) => [c.id, c]));
  const locked = new Set(doc.tracks.filter((t) => t.locked).map((t) => t.id));
  const pictures = new Map(); // sound -> its picture
  const moved = new Set(check.map((id) => now.get(id)).filter((c) => c?.kind === 'audio'));
  for (const a of doc.clips) {
    if (a.kind !== 'audio' || !a.groupId || a.locked || locked.has(a.trackId)) continue;
    const old = before.get(a.id);
    const pv = old && partnerOf(was, old);
    const v = pv && now.get(pv.id);
    if (!v || v.groupId !== a.groupId || v.mediaId !== a.mediaId || v.freeze) continue;
    pictures.set(a, v);
    if (matched(v, a)) continue;
    if (twins(pv, old) && !sameRate(pv, v)) {
      Object.assign(a, { start: v.start, duration: v.duration, in: v.in, speed: v.speed, reverse: v.reverse, ramp: structuredClone(v.ramp) });
    } else if (plain(v) && plain(a)) {
      // the two were trimmed differently: the sound keeps its own part of the file
      if (!sameRate(pv, v)) {
        a.duration = Math.max(0.05, (a.duration * speedOf(a)) / speedOf(v));
        Object.assign(a, { speed: v.speed, reverse: v.reverse });
      }
      if (!sameRate(v, a)) continue;
      a.start += zero(v) - zero(a);
      // its head would be before 0:00
      if (a.start < 0 && clipEnd(a) > 0.05) trimStart(a, 0, null);
      a.start = Math.max(0, a.start);
    } else a.start = Math.max(0, a.start + v.start - pv.start);
    moved.add(a);
  }
  for (const a of [...moved].sort((x, y) => x.start - y.start)) {
    for (const b of doc.clips) {
      if (b === a || b.trackId !== a.trackId || b.start >= clipEnd(a) - 1e-3 || clipEnd(b) <= a.start + 1e-3) continue;
      // the sound going on after its picture's end makes room
      const [first, next] = a.start <= b.start ? [a, b] : [b, a];
      const v = pictures.get(first);
      if (v && next.start >= clipEnd(v) - NEAR && next.start - first.start > 0.05) trimEnd(first, next.start - first.start);
    }
    if (overlaps(doc, a.trackId, a.start, clipEnd(a), [a.id])) a.trackId = trackWithRoom(doc, 'audio', a.start, clipEnd(a), a.trackId, [a.id]).id;
  }
}
