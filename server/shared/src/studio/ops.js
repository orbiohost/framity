/*
 * Timeline edits. Every function mutates the draft `doc` it is given (the store clones the
 * document and records undo history around each call), so they stay simple and testable.
 */
import {
  clipEnd, clipsOnTrack, compactTrack, cutEase, cutRamp, durationForSource, fitsComp, fitsTrack, frameSize, groupOf, linkedOf, MAIN_KINDS, mainTrack, makeClip, makeTrack,
  joinScale, keyOnPath, newEase, rampAt, rampPoints, rawValueAt, scaleSplit, setBaseValue, sourceLength, sourceTimeAt, splitScale, trackKind, trackTypeFor, uid, valueAt,
} from './model.js';
import { compBox, fitFrame } from './comps.js';
import { hasHandle } from './motionPath.js';
import { moveOf } from './moves.js';
import { setParent } from './layers.js';
import { keepLinked, partnerOf, placesOf } from './links.js';

const EPS = 1e-4;
/** Close the gaps of a magnetic track; sounds linked to its clips go along. */
export function packTrack(doc, trackId) {
  const was = placesOf(doc);
  compactTrack(doc, trackId);
  keepLinked(doc, was);
}
const byId = (doc, id) => doc.clips.find((c) => c.id === id);

/**
 * A clip anywhere in the project: the top level first, then inside compound clips / pre-comps
 * (depth first). Only for edits that change the clip itself (properties, keyframes, speed), never
 * for edits that move clips between tracks: those must run on the composition that holds the clip.
 */
export function findClipDeep(doc, id) {
  const walk = (clips) => {
    for (const c of clips || []) if (c.id === id) return c;
    for (const c of clips || []) {
      if (!c.nested) continue;
      const hit = walk(c.nested.clips);
      if (hit) return hit;
    }
    return null;
  };
  return walk(doc?.clips);
}
const propClip = (doc, id) => byId(doc, id) || findClipDeep(doc, id);
const trackOf = (doc, id) => doc.tracks.find((t) => t.id === id);

/** How long a code scene plays in its own time (until it is cut: as long as its clip). */
export const sceneLength = (clip) => clip.code?.len || (clip.in || 0) + clip.duration * (clip.speed || 1);

/** Longest the clip may be given its source (images / text are unlimited). */
export function maxDurationFor(clip, media) {
  if (!media || !['video', 'audio'].includes(clip.kind) || clip.freeze) return Infinity;
  const available = clip.reverse ? clip.in + sourceLength(clip) : media.duration - clip.in;
  // a speed curve isn't stretched: past its end the clip goes on at the speed it has there
  if (clip.ramp && !clip.keyframes?.remap?.length) return Math.max(0.05, clip.duration + (available - sourceLength(clip)) / edgeRate(clip, 1));
  return durationForSource(clip, Math.max(0.05, available));
}

/** Source seconds per second at the start (0) or end (1) of a clip. */
const edgeRate = (clip, u) => (clip.speed || 1) * (rampPoints(clip) ? rampAt(rampPoints(clip), u) : 1);

const SOURCED = ['video', 'audio', 'compound', 'code'];
const timed = (clip) => SOURCED.includes(clip.kind) && !clip.freeze;

/**
 * Move a clip's start to `start`, its end stays: picture, speed curve, keyframes, paint and markers
 * stay where they are on the timeline. It goes no further back than the source has footage.
 */
export function trimStart(clip, start, media) {
  const end = clipEnd(clip), remap = !!clip.keyframes?.remap?.length;
  if (clip.kind === 'code') clip.code = { ...clip.code, len: sceneLength(clip) };
  if (timed(clip) && start < clip.start) {
    const room = clip.reverse ? (media ? media.duration - clip.in - sourceLength(clip) : Infinity) : clip.in;
    start = Math.max(start, clip.start - Math.max(0, room) / edgeRate(clip, 0));
  }
  const shift = start - clip.start;
  if (!shift) return;
  if (timed(clip) && !clip.reverse) {
    const by = remap || !clip.ramp ? shift * clip.speed : shift < 0 ? shift * edgeRate(clip, 0) : sourceTimeAt(clip, shift) - clip.in;
    clip.in = Math.max(0, clip.in + by);
  }
  cutRamp(clip, shift / clip.duration, 1);
  // the second half of a cut clip goes on showing what it showed
  if (clip.t0) clip.t0 = Math.max(0, clip.t0 + shift);
  for (const a of clip.text?.animators || []) if (a.t0) a.t0 = Math.max(0, a.t0 + shift);
  for (const frames of Object.values(clip.keyframes || {})) for (const f of frames) f.t -= shift;
  shiftPaint(clip, -shift);
  if (clip.markers) clip.markers = clip.markers.map((m) => ({ ...m, t: m.t - shift }));
  clip.start = start;
  clip.duration = end - start;
}

/** Give a clip another length, its start stays: what it already shows doesn't change. */
export function trimEnd(clip, duration) {
  const before = sourceLength(clip);
  cutRamp(clip, 0, duration / clip.duration);
  for (const a of clip.text?.animators || []) if (a.tail) a.tail = Math.max(0, a.tail - (duration - clip.duration));
  clip.duration = duration;
  // reversed: it plays from the end of its source range, so the range gives or takes at its beginning
  if (clip.reverse && timed(clip) && !clip.keyframes?.remap?.length) clip.in = Math.max(0, clip.in + before - sourceLength(clip));
}

export function overlaps(doc, trackId, start, end, ignore = []) {
  return doc.clips.some((c) => c.trackId === trackId && !ignore.includes(c.id) && c.start < end - EPS && clipEnd(c) > start + EPS);
}

/** A new track with a numbered name ("Video 2"), above the others (audio: at the bottom), or at `index`. */
export function addTrack(doc, type, index) {
  const track = makeTrack(type);
  type = track.type;
  const names = new Set(doc.tracks.map((t) => t.name));
  let n = doc.tracks.filter((t) => t.type === type).length + 1;
  while (names.has(`${track.name} ${n}`)) n++;
  track.name = `${track.name} ${n}`;
  if (index != null) doc.tracks.splice(index, 0, track);
  else if (type === 'audio') doc.tracks.push(track);
  else doc.tracks.unshift(track);
  return track;
}

/** A track of `type` with room for [start, end), creating one (above the others of its kind) if needed. */
export function trackWithRoom(doc, type, start, end, preferId, ignore = []) {
  type = trackKind(type);
  const preferred = preferId && trackOf(doc, preferId);
  if (preferred && preferred.type === type && !preferred.locked && !overlaps(doc, preferred.id, start, end, ignore)) return preferred;
  const fits = (t) => t.type === type && !t.main && !t.locked && !overlaps(doc, t.id, start, end, ignore);
  const from = preferred?.type === type ? doc.tracks.indexOf(preferred) : -1;
  if (from >= 0) {
    // the clip stays where it was put in time and goes to the free track nearest the one asked for
    // (visual: the one above first, audio: the one below), not to whichever free track comes first
    const near = doc.tracks
      .map((t, i) => [t, i])
      .filter(([t]) => fits(t))
      .sort((a, b) => Math.abs(a[1] - from) - Math.abs(b[1] - from) || (type === 'audio' ? b[1] - a[1] : a[1] - b[1]))[0];
    if (near) return near[0];
    return addTrack(doc, type, type === 'audio' ? from + 1 : from);
  }
  const free = doc.tracks.find(fits);
  if (free) return free;
  // new visual tracks go on top of their kind, audio tracks at the bottom
  const firstSame = doc.tracks.findIndex((t) => t.type === type);
  return addTrack(doc, type, type === 'audio' ? null : firstSame >= 0 ? firstSame : 0);
}

export function clipFromMedia(media, fields = {}) {
  const kind = media.type === 'lottie' ? 'lottie' : media.type;
  const duration = media.type === 'image' ? 5 : Math.max(0.1, media.duration || 5);
  return makeClip(kind, { mediaId: media.id, duration, name: media.name, fit: 'contain', ...fields });
}

/** Which media can stand in for a clip of this kind (After Effects' "replace layer source"). */
const VISUAL_SOURCES = ['video', 'image', 'gif'];
export function canReplaceWith(clip, media) {
  if (!clip || !media) return false;
  if (clip.kind === 'audio') return media.type === 'audio' || media.type === 'video';
  if (['video', 'image', 'gif', 'placeholder'].includes(clip.kind)) return VISUAL_SOURCES.includes(media.type);
  if (clip.kind === 'lottie') return media.type === 'lottie' || VISUAL_SOURCES.includes(media.type);
  return false;
}

/**
 * Swap the media a clip plays, keeping everything done to it: position, scale, keyframes, effects,
 * masks, mattes, parent, grade, crop, speed and its place in time. Returns false when the media
 * can't go there (a sound onto a picture). `media`: the project's media entry.
 *
 * A clip longer than the new footage is shortened to it (on the magnetic main track the clips
 * after it close up). The clip's name follows the media unless it was renamed.
 */
export function replaceSource(doc, clipId, media, oldMedia = null) {
  const clip = byId(doc, clipId);
  if (!canReplaceWith(clip, media)) return false;
  const renamed = clip.name && clip.name !== (oldMedia?.name ?? clip.name);
  clip.kind = clip.kind === 'audio' ? 'audio' : media.type === 'lottie' ? 'lottie' : media.type;
  clip.mediaId = media.id;
  if (!renamed) clip.name = media.name || clip.name;
  clip.in = 0;
  if (clip.keyframes?.remap) {
    // a time remap belongs to the old footage's timing
    const { remap: _, ...rest } = clip.keyframes;
    clip.keyframes = rest;
  }
  if (clip.kind === 'image') {
    clip.freeze = false;
    return true;
  }
  const len = Number(media.duration) || 0;
  if (len > 0 && !clip.freeze) {
    const fits = durationForSource(clip, len);
    if (fits + EPS < clip.duration) {
      clip.duration = Math.max(0.1, fits);
      const track = trackOf(doc, clip.trackId);
      if (track?.main && doc.settings?.magnetic) packTrack(doc, track.id);
    }
  }
  return true;
}

/**
 * Give a clip the sound that was made again for it: it stays where it is with everything done to it,
 * and gets the length of the new sound. If it now runs into the next clip it moves to a free track.
 */
export function remakeSound(doc, clipId, media) {
  const clip = byId(doc, clipId);
  const old = doc.media.find((m) => m.id === clip?.mediaId);
  const whole = !clip?.in && (!old?.duration || clip.duration + 0.05 >= durationForSource(clip, old.duration));
  const { in: from = 0, duration } = clip || {};
  if (!replaceSource(doc, clipId, media, old)) return false;
  const full = durationForSource(clip, media.duration);
  if (whole || media.made?.tool === 'voice') clip.duration = full;
  else { // it was cut shorter by hand: keep that part
    clip.in = from < media.duration - 0.05 ? from : 0;
    clip.duration = Math.min(duration, durationForSource(clip, media.duration - clip.in));
  }
  settleClips(doc, [clipId]);
  return true;
}

/**
 * Put a new clip on the timeline. On the magnetic main track it is inserted at the cut nearest
 * `start` and the track is closed up; elsewhere it goes on the requested track if there is room.
 */
export function placeClip(doc, clip, { trackId, start = 0 } = {}) {
  const was = placesOf(doc);
  let track = trackId && trackOf(doc, trackId);
  if (track && !fitsTrack(clip.kind, track)) track = null;
  const type = track?.type || trackTypeFor(clip.kind);
  // footage lands on V1; text, stickers, overlays and adjustment layers on the video tracks above it
  if (!track && type === 'video' && MAIN_KINDS.includes(clip.kind)) track = mainTrack(doc);
  if (track?.locked) track = null; // (it would push the locked clips along)
  clip.start = Math.max(0, start);

  if (track?.main && doc.settings.magnetic) {
    clip.trackId = track.id;
    const siblings = clipsOnTrack(doc, track.id);
    // insert before the first clip whose middle is after `start`
    let insertAt = siblings.findIndex((c) => c.start + c.duration / 2 > start);
    if (insertAt < 0) insertAt = siblings.length;
    clip.start = insertAt < siblings.length ? siblings[insertAt].start - EPS : clipEnd(siblings[siblings.length - 1] || { start: 0, duration: 0 });
    doc.clips.push(clip);
    compactInOrder(doc, track.id, clip.id, insertAt);
    keepLinked(doc, was);
    return clip;
  }

  const target = trackWithRoom(doc, type, clip.start, clip.start + clip.duration, track?.id);
  clip.trackId = target.id;
  doc.clips.push(clip);
  return clip;
}

/** Re-lay a magnetic track with `clipId` at position `index`. */
function compactInOrder(doc, trackId, clipId, index) {
  const others = clipsOnTrack(doc, trackId).filter((c) => c.id !== clipId);
  const moved = byId(doc, clipId);
  others.splice(Math.max(0, Math.min(index, others.length)), 0, moved);
  let t = 0;
  for (const c of others) {
    c.start = t;
    t += c.duration;
  }
}

export function addMediaToTimeline(doc, media, opts = {}) {
  return placeClip(doc, clipFromMedia(media, opts.fields), opts);
}

/**
 * Drop moved clips at their new positions. Clips landing on a magnetic track are re-ordered;
 * clips overlapping others on a normal track move to a free track of the same type.
 */
export function settleClips(doc, ids, orig = {}) {
  const was = placesOf(doc);
  const moved = ids.map((id) => byId(doc, id)).filter(Boolean);
  const onMagnet = (c) => doc.settings.magnetic && trackOf(doc, c?.trackId)?.main;
  const touched = new Set([...moved.map((c) => c.trackId), ...Object.values(orig).map((o) => o.trackId).filter(Boolean)]);
  // clips moved together don't push each other off a track, but one that has to change track must
  // not land on another moved clip (ignoring all of them here put two clips on top of each other)
  const waiting = new Set(moved.map((c) => c.id));
  for (const clip of moved) {
    const track = trackOf(doc, clip.trackId);
    // (a sound whose picture lands on the magnetic track goes where that one ends up)
    const waits = clip.kind === 'audio' && was && onMagnet(partnerOf(doc.clips, clip));
    if (!waits && !(track?.main && doc.settings.magnetic) && overlaps(doc, clip.trackId, clip.start, clipEnd(clip), [...waiting])) {
      clip.trackId = trackWithRoom(doc, track?.type || trackTypeFor(clip.kind), clip.start, clipEnd(clip), clip.trackId, [clip.id]).id;
    }
    waiting.delete(clip.id);
  }
  for (const trackId of touched) {
    const track = trackOf(doc, trackId);
    if (!(track?.main && doc.settings.magnetic)) continue;
    const mine = moved.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start);
    if (!mine.length) {
      compactTrack(doc, trackId);
      continue;
    }
    // re-order: the moved clips swap past a neighbour once their leading edge crosses its middle
    // (sorting by start alone needed a whole clip-length of drag, so short drags snapped back)
    const others = clipsOnTrack(doc, trackId).filter((c) => !ids.includes(c.id));
    const first = mine[0];
    const was = orig[first.id];
    const right = was && was.trackId === trackId ? first.start > was.start : false;
    const lead = right ? clipEnd(mine[mine.length - 1]) : first.start;
    const at = others.filter((c) => c.start + c.duration / 2 < lead).length;
    others.splice(at, 0, ...mine);
    let t = 0;
    for (const c of others) {
      c.start = t;
      t += c.duration;
    }
  }
  keepLinked(doc, was, ids);
}

/** Trim one edge to `time` (timeline seconds). Ripple shifts the clips after it on the same track. */
export function trimClip(doc, id, edge, time, mediaOf, ripple = false) {
  const clip = byId(doc, id);
  if (!clip) return;
  const was = placesOf(doc);
  const media = mediaOf(clip.mediaId);
  const oldEnd = clipEnd(clip);
  const min = 0.05;
  const magnetic = trackOf(doc, clip.trackId)?.main && doc.settings.magnetic;
  // off the magnetic track a trim stops at the neighbouring clips instead of overlapping them
  // (an overlap made settleClips throw the clip onto another track on release)
  const others = magnetic ? [] : doc.clips.filter((c) => c.trackId === clip.trackId && c.id !== id);
  const prevEnd = Math.max(0, ...others.filter((c) => clipEnd(c) <= clip.start + EPS).map(clipEnd));
  const nextStart = Math.min(Infinity, ...others.filter((c) => c.start >= oldEnd - EPS).map((c) => c.start));
  if (edge === 'start') {
    // clamp first, then move the source in-point by exactly what the edge moved, so picture and edge stay in sync
    trimStart(clip, Math.max(prevEnd, Math.min(time, oldEnd - min)), media);
    // start trims never move the later clips; the magnetic track is re-packed below
  } else {
    // ripple pushes the later clips along, so only a plain trim stops at the next clip
    const max = Math.min(maxDurationFor(clip, media), ripple ? Infinity : nextStart - clip.start);
    const duration = Math.max(min, Math.min(max, time - clip.start));
    const delta = duration - clip.duration;
    trimEnd(clip, duration);
    if (ripple) shiftAfter(doc, clip.trackId, oldEnd - 1e-3, delta, id);
  }
  const track = trackOf(doc, clip.trackId);
  if (track?.main && doc.settings.magnetic) compactTrack(doc, clip.trackId);
  keepLinked(doc, was);
}

/** Move every clip on `trackId` starting at/after `from` by `delta`. */
export function shiftAfter(doc, trackId, from, delta, exceptId) {
  if (!delta) return;
  for (const c of doc.clips) if (c.trackId === trackId && c.id !== exceptId && c.start >= from) c.start = Math.max(0, c.start + delta);
}

/** A cut this close to a clip's edge isn't made: it would leave a sliver. */
export const CUT_EDGE = 0.02;

/** Cut clips at `time`. With no ids, every unlocked clip under the playhead is cut. */
export function splitAt(doc, time, ids) {
  const locked = new Set(doc.tracks.filter((t) => t.locked).map((t) => t.id));
  const targets = doc.clips.filter(
    (c) => (!ids?.length || ids.includes(c.id)) && !locked.has(c.trackId) && c.start + CUT_EDGE < time && clipEnd(c) - CUT_EDGE > time,
  );
  const created = [];
  const halves = new Map(); // left id -> right id
  for (const clip of targets) {
    const local = time - clip.start;
    const right = structuredClone(clip);
    right.id = uid('c_');
    right.start = time;
    right.duration = clip.duration - local;
    right.transitionIn = null;
    // a pre-comp fitted to this clip: both halves go on showing it at the length it had
    if (fitsComp(clip) && !clip.whole) {
      clip.whole = right.whole = clip.duration;
      clip.in = 0;
    }
    // a code scene: both halves go on playing the scene at the length it had
    if (clip.kind === 'code') clip.code = right.code = { ...clip.code, len: sceneLength(clip) };
    if (timed(clip) && !clip.keyframes?.remap?.length && !clip.whole) {
      const at = clip.ramp || clip.reverse ? sourceTimeAt(clip, local) : clip.in + local * clip.speed;
      // reversed: the left part plays the end of the source range
      if (clip.reverse) clip.in = at;
      else right.in = at;
    } else if (clip.whole) right.in = clip.in + local;
    // each half keeps its part of a speed curve
    cutRamp(right, local / clip.duration, 1);
    cutRamp(clip, 0, local / clip.duration);
    // keyframes are split between the halves
    const kfLeft = {};
    const kfRight = {};
    keyOnPath(clip, 'x', local, 'linear'); // a cut through a curved path keeps its line
    for (const [key, frames] of Object.entries(clip.keyframes || {})) {
      const v = valueAt(clip, key, local);
      const here = frames.find((f) => Math.abs(f.t - local) < 1e-4);
      const on = here && hasHandle(here) ? here : null;
      const before = frames.filter((f) => f.t < local && f !== here), after = frames.filter((f) => f.t > local && f !== here).map((f) => ({ ...f, t: f.t - local }));
      // cut in the middle of a move: each half goes on easing as the whole did
      const from = before[before.length - 1], to = after[0];
      const parts = !here && from && to && !from.rove && !to.rove ? cutEase(from.ease, (local - from.t) / (to.t + local - from.t)) : null;
      if (parts) before[before.length - 1] = { ...from, ease: parts[0] };
      kfLeft[key] = [...before, { t: local, v, ease: 'linear', ...(on ? { si: on.si, asp: on.asp } : {}) }];
      kfRight[key] = [{ t: 0, v, ease: here?.ease ?? parts?.[1] ?? 'linear', ...(on ? { so: on.so, asp: on.asp } : {}) }, ...after];
    }
    clip.keyframes = kfLeft;
    right.keyframes = kfRight;
    shiftPaint(right, -local);
    // what runs by the clock (effects, loops, letter animations, pan & zoom) goes on across the cut
    if (clip.kind !== 'audio') right.t0 = (clip.t0 || 0) + local;
    if (clip.text?.animators?.length) {
      const left = clip.duration - local;
      right.text.animators = right.text.animators.map((a) => ({ ...a, t0: (a.t0 || 0) + local }));
      clip.text = { ...clip.text, animators: clip.text.animators.map((a) => ({ ...a, tail: (a.tail || 0) + left })) };
    }
    if (clip.kenBurns) {
      const [a, b] = clip.kenBurns.at || [0, 1], m = a + (b - a) * (local / clip.duration);
      right.kenBurns = { ...clip.kenBurns, at: [m, b] };
      clip.kenBurns = { ...clip.kenBurns, at: [a, m] };
    }
    // each half keeps the markers that are on it
    if (clip.markers) {
      right.markers = clip.markers.filter((m) => m.t >= local - 1e-4).map((m) => ({ ...m, t: Math.max(0, m.t - local) }));
      clip.markers = clip.markers.filter((m) => m.t < local - 1e-4);
    }
    if (clip.kind === 'motion' && clip.motion) {
      // the second half carries on where the first stopped, instead of starting over
      const len = clip.motion.len || clip.duration;
      right.motion = { ...right.motion, t0: (clip.motion.t0 || 0) + local, len };
      clip.motion = { ...clip.motion, len };
    }
    if (clip.kind === 'text' || clip.kind === 'sticker') {
      // (a highlight stays on the words once it has swept in; the background is there already)
      if (right.text) {
        const held = clip.text.anim?.in === 'highlight' || (clip.text.anim?.in === 'none' && clip.text.anim.held);
        right.text.anim = { ...right.text.anim, in: 'none', ...(held ? { held: true } : {}) };
        if (right.text.bgAnim) right.text.bgAnim = 'none';
      }
      if (right.sticker?.anim === 'pop') right.sticker = { ...right.sticker, anim: 'none' };
      clip.text && (clip.text.anim = { ...clip.text.anim, out: 'none' });
    }
    if (clip.moves) {
      // it comes in once and leaves once; a loop and a moment go on where they were
      const { in: into, out, loop, hit } = clip.moves, len = loop?.len || clip.duration;
      const round = hit?.every ? (hit.dur ?? moveOf('hit', hit.id)?.dur ?? 0.6) + hit.every : 0, wait = (hit?.delay || 0) - local;
      setMoves(right, { out, loop: loop && { ...loop, len, t0: (loop.t0 || 0) + local }, hit: hit && (wait >= 0 || round) ? { ...hit, delay: wait >= 0 ? wait : round - (-wait % round) } : null });
      setMoves(clip, { in: into, loop: loop && { ...loop, len }, hit });
    }
    right.audio = { ...right.audio, fadeIn: 0 };
    clip.audio = { ...clip.audio, fadeOut: 0 };
    // fades and end transitions stay at the outer ends of the two halves
    right.fade = { in: 0, out: clip.fade?.out || 0 };
    clip.fade = { in: clip.fade?.in || 0, out: 0 };
    right.transitionOut = clip.transitionOut || null;
    clip.transitionOut = null;
    clip.duration = local;
    doc.clips.push(right);
    created.push(right.id);
    halves.set(clip.id, right.id);
  }
  // a layer that starts after the cut hangs on the half that is there with it (parent, matte, limb control)
  relinkCopies(doc, halves, doc.clips.filter((c) => c.start >= time - 1e-4).map((c) => c.id));
  splitGroups(doc, time, targets);
  return created;
}

/**
 * Linked clips that were all cut at `time`: what is before the cut and what is after it are two
 * groups from now on, or deleting one half took the other with it. A member that still runs
 * through the cut holds the whole group together.
 */
function splitGroups(doc, time, cut) {
  for (const group of new Set(cut.map((c) => c.groupId).filter(Boolean))) {
    const members = doc.clips.filter((c) => c.groupId === group);
    if (members.some((c) => c.start + CUT_EDGE < time && clipEnd(c) - CUT_EDGE > time)) continue;
    const after = members.filter((c) => c.start >= time - CUT_EDGE - 1e-4);
    const next = after.length > 1 ? uid('g_') : null;
    for (const c of after) c.groupId = next;
    if (members.length - after.length === 1) members.find((c) => !after.includes(c)).groupId = null;
  }
}

const setMoves = (clip, moves) => {
  clip.moves = Object.fromEntries(Object.entries(moves).filter(([, m]) => m));
  if (!Object.keys(clip.moves).length) delete clip.moves;
};

/** Change the times of the blur areas that follow something (their track is in clip time). */
function moveTracks(clip, fn) {
  if (clip.mosaic?.some((r) => r.track?.length)) clip.mosaic = clip.mosaic.map((r) => (r.track?.length ? { ...r, track: r.track.map(([t, ...at]) => [fn(t), ...at]).sort((a, b) => a[0] - b[0]) } : r));
}

/** Paint strokes appear at a time of their own in the layer, and tracked blurs move in it: move them when its in point moves. */
export function shiftPaint(clip, dt) {
  moveTracks(clip, (t) => t + dt);
  if (clip.paint?.strokes) clip.paint = { ...clip.paint, strokes: clip.paint.strokes.map((s) => ({ ...s, t0: (s.t0 || 0) + dt })) };
}

/**
 * The clips `gone` are about to be taken out: layers that hang on one of them let go of it and stay
 * where they are at time `at` (default: where they start). They go on following what it hung on.
 */
export function letGo(doc, gone, at = null) {
  const { width, height } = frameSize(doc.settings);
  for (const c of doc.clips) {
    if (gone.has(c.id)) continue;
    if (c.matte && gone.has(c.matte.id)) c.matte = null;
    if (!gone.has(c.parentId)) continue;
    let next = c.parentId;
    for (let n = 0; n < 32 && gone.has(next); n++) next = byId(doc, next)?.parentId || null;
    if (c.ik) c.ik = null; // the limb was made of the two
    if (!c.transform || !setParent(doc, c.id, next, at ?? c.start, width, height)) c.parentId = null;
  }
}

/** `at`: when to look where the children of a deleted layer are (the playhead). */
export function deleteClips(doc, ids, ripple = false, at = null) {
  const set = new Set(ids);
  letGo(doc, set, at);
  const removed = doc.clips.filter((c) => set.has(c.id));
  doc.clips = doc.clips.filter((c) => !set.has(c.id));
  const was = placesOf(doc);
  const tracks = new Set(removed.map((c) => c.trackId));
  if (ripple) {
    // close each removed range on its own track, latest first
    for (const c of removed.sort((a, b) => b.start - a.start)) shiftAfter(doc, c.trackId, clipEnd(c) - 1e-3, -c.duration);
  }
  for (const id of tracks) if (trackOf(doc, id)?.main && doc.settings.magnetic) compactTrack(doc, id);
  keepLinked(doc, was);
}

/** Copied layers keep their links to each other (parent, matte, a limb's controller). `ids`: old id -> new id, `on`: the layers to relink. */
export function relinkCopies(doc, ids, on = [...ids.values()]) {
  const swap = (id) => ids.get(id) || id;
  for (const id of on) {
    const c = byId(doc, id);
    if (c?.parentId) c.parentId = swap(c.parentId);
    if (c?.matte) c.matte = { ...c.matte, id: swap(c.matte.id) };
    if (c?.ik) c.ik = { ...c.ik, target: swap(c.ik.target) };
    if (c?.flow?.order) c.flow = { ...c.flow, order: c.flow.order.map(swap) };
    if (c?.controls) c.controls = c.controls.map((x) => (x.type === 'layer' ? { ...x, value: swap(x.value) } : x));
  }
}

/** Paste copied clips at `time`, keeping their relative timing and track types. */
export function pasteClips(doc, clips, time) {
  if (!clips?.length) return [];
  const minStart = Math.min(...clips.map((c) => c.start));
  const groupMap = {};
  const made = new Map(); // old id -> new id
  let last = null; // on a magnetic track they go in as one piece, not in between what is there
  for (const src of [...clips].sort((a, b) => a.start - b.start)) {
    const clip = structuredClone(src);
    clip.id = uid('c_');
    if (clip.groupId) clip.groupId = groupMap[clip.groupId] ||= uid('g_');
    const track = trackOf(doc, src.trackId);
    const row = last && track?.id === last.trackId;
    placeClip(doc, clip, { trackId: track && !track.locked ? track.id : null, start: row ? clipEnd(last) : time + (src.start - minStart) });
    if (doc.settings.magnetic && trackOf(doc, clip.trackId)?.main) last = clip;
    made.set(src.id, clip.id);
  }
  relinkCopies(doc, made);
  return clips.map((c) => made.get(c.id));
}

export function duplicateClips(doc, ids) {
  const clips = ids.map((id) => byId(doc, id)).filter(Boolean);
  if (!clips.length) return [];
  const end = Math.max(...clips.map(clipEnd));
  return pasteClips(doc, clips, end);
}

/**
 * Alt + drag: copies of `ids` stay exactly where the clips are (same track, same time), so the
 * drag goes on moving the originals and the copies are what is left behind. Groups are copied as
 * new groups. The copies overlap the originals until `settleClips` / `liftAbove` sorts that out.
 * Returns the copies' ids.
 */
export function cloneInPlace(doc, ids) {
  const groupMap = {};
  const out = [];
  for (const id of ids) {
    const src = byId(doc, id);
    if (!src) continue;
    const clip = structuredClone(src);
    clip.id = uid('c_');
    if (clip.groupId) clip.groupId = groupMap[clip.groupId] ||= uid('g_');
    // just before the original in the list, so it draws under it on the same track
    doc.clips.splice(doc.clips.indexOf(src), 0, clip);
    out.push(clip.id);
  }
  return out;
}

/**
 * Put each clip on the nearest free track above its own (a new track right above it if none is
 * free), keeping its time. Used after cloneInPlace on the canvas: the dragged layer draws on top.
 */
export function liftAbove(doc, ids) {
  const clips = ids.map((id) => byId(doc, id)).filter(Boolean).sort((a, b) => doc.tracks.findIndex((t) => t.id === a.trackId) - doc.tracks.findIndex((t) => t.id === b.trackId));
  for (const clip of clips) {
    const from = doc.tracks.findIndex((t) => t.id === clip.trackId);
    const track = doc.tracks[from];
    if (!track) continue;
    const type = track.type;
    let target = null;
    for (let i = from - 1; i >= 0; i--) {
      const t = doc.tracks[i];
      if (t.type === type && !t.main && !t.locked && !overlaps(doc, t.id, clip.start, clipEnd(clip), [clip.id])) {
        target = t;
        break;
      }
    }
    clip.trackId = (target || addTrack(doc, type, from)).id;
  }
}

export function groupClips(doc, ids) {
  if (ids.length < 2) return;
  const g = uid('g_');
  for (const id of ids) byId(doc, id) && (byId(doc, id).groupId = g);
}

export function ungroupClips(doc, ids) {
  for (const id of ids) {
    const c = byId(doc, id);
    if (!c?.groupId) continue;
    const g = c.groupId;
    for (const other of doc.clips) if (other.groupId === g) other.groupId = null;
  }
}

/** Collapse clips into one compound clip that renders them as a nested timeline. */
/**
 * opts.frame / opts.ref: a composition smaller than the frame (pixels of the window on a canvas of
 * ref.w × ref.h; see compFrame in comps.js). opts.keepTiming: the composition starts where the
 * timeline does (After Effects with "adjust duration to the selected layers" off), so its layers
 * keep their times inside it.
 */
export function makeCompound(doc, ids, name, opts = {}) {
  const clips = ids.map((id) => byId(doc, id)).filter(Boolean);
  if (!clips.length) return null;
  const start = opts.keepTiming ? 0 : Math.min(...clips.map((c) => c.start));
  const end = Math.max(...clips.map(clipEnd));
  const trackIds = [...new Set(clips.map((c) => c.trackId))];
  const tracks = doc.tracks.filter((t) => trackIds.includes(t.id)).map((t) => ({ ...t, main: false }));
  // links to layers left outside the new composition can't follow along
  const inside = new Set(ids);
  // clips linked to each other in there (a picture and its sound) stay linked
  const groups = {};
  for (const c of clips) if (c.groupId) (groups[c.groupId] ||= { n: 0, id: uid('g_') }).n++;
  const nested = {
    duration: end - start,
    tracks,
    clips: clips.map((c) => ({
      ...structuredClone(c), start: c.start - start, groupId: groups[c.groupId]?.n > 1 ? groups[c.groupId].id : null,
      parentId: inside.has(c.parentId) ? c.parentId : null,
      matte: c.matte && inside.has(c.matte.id) ? c.matte : null,
      ...(c.ik ? { ik: inside.has(c.ik.target) && inside.has(c.parentId) ? c.ik : null } : {}),
    })),
  };
  const onMain = clips.some((c) => trackOf(doc, c.trackId)?.main);
  doc.clips = doc.clips.filter((c) => !ids.includes(c.id));
  if (onMain && doc.settings.magnetic) packTrack(doc, mainTrack(doc).id);
  const frame = fitFrame(opts.frame, opts.ref);
  if (frame) Object.assign(nested, { frame, ref: { w: opts.ref.w, h: opts.ref.h } });
  const compound = makeClip('compound', { name: name || 'Pre-comp', duration: end - start, nested, box: compBox(nested) });
  if (onMain) placeClip(doc, compound, { trackId: mainTrack(doc).id, start });
  else {
    compound.start = start;
    compound.trackId = trackWithRoom(doc, 'video', start, end).id;
    doc.clips.push(compound);
  }
  return compound.id;
}

/** Undo a compound clip: put its clips back on (new) tracks. */
export function breakCompound(doc, id) {
  const compound = byId(doc, id);
  if (!compound?.nested) return [];
  doc.clips = doc.clips.filter((c) => c.id !== id);
  const ids = [];
  const trackMap = {}, groupMap = {};
  // only what the clip was showing comes out (a clip played at another speed gives all of it)
  const plain = !fitsComp(compound) && (compound.speed || 1) === 1 && !compound.reverse && !compound.freeze && !compound.ramp && !compound.keyframes?.remap?.length;
  const from = plain ? compound.in || 0 : 0;
  const clips = plain ? compound.nested.clips.map((c) => partOf(c, from, from + compound.duration)).filter(Boolean) : compound.nested.clips;
  for (const clip of clips) {
    const t = compound.nested.tracks.find((x) => x.id === clip.trackId);
    const c = structuredClone(clip);
    c.id = uid('c_');
    c.start = Math.max(0, compound.start + clip.start - from);
    // (a copy of the pre-comp has the same links inside: they must not join once both are broken up)
    if (c.groupId) c.groupId = groupMap[c.groupId] ||= uid('g_');
    const existing = trackMap[clip.trackId];
    const track = existing && !overlaps(doc, existing, c.start, clipEnd(c)) ? trackOf(doc, existing) : trackWithRoom(doc, t?.type || trackTypeFor(c.kind), c.start, clipEnd(c));
    trackMap[clip.trackId] = track.id;
    c.trackId = track.id;
    doc.clips.push(c);
    ids.push(c.id);
  }
  relinkCopies(doc, new Map(clips.map((c, i) => [c.id, ids[i]])));
  return ids;
}

/** A copy of `clip` with only what lies between `from` and `to`, under the same id; null when nothing does. */
function partOf(clip, from, to) {
  if (clipEnd(clip) <= from + 0.02 || clip.start >= to - 0.02) return null;
  const box = { tracks: [], clips: [structuredClone(clip)] };
  if (splitAt(box, from).length) box.clips = [{ ...box.clips[1], id: clip.id }];
  splitAt(box, to);
  return box.clips[0];
}

/** Insert a freeze frame of the frame at `time` and push the rest of the track along. */
export function freezeFrame(doc, id, time, length = 2) {
  const clip = byId(doc, id);
  if (!clip || clip.kind !== 'video' || time <= clip.start || time >= clipEnd(clip)) return null;
  const at = sourceTimeAt(clip, time - clip.start);
  // its linked sound is cut there too, and its second half waits as the picture's does
  const sound = doc.settings?.linkedSelection === false ? null : partnerOf(doc.clips, clip);
  const rightId = splitAt(doc, time, sound ? [id, sound.id] : [id]).find((x) => byId(doc, x)?.kind === 'video');
  if (!rightId) return null; // (a locked track, or right next to the clip's edge)
  const right = byId(doc, rightId);
  const was = placesOf(doc);
  shiftAfter(doc, clip.trackId, time - 1e-3, length);
  keepLinked(doc, was);
  const freeze = structuredClone(right);
  freeze.id = uid('c_');
  freeze.start = time;
  freeze.duration = length;
  freeze.freeze = true;
  freeze.groupId = null;
  freeze.ramp = null;
  // what was animated stands still where it was at this moment
  for (const [key, frames] of Object.entries(right.keyframes || {})) if (key !== 'remap' && frames.length) setBaseValue(freeze, key, frames[0].v);
  freeze.keyframes = {};
  if (freeze.kenBurns) freeze.kenBurns.at = [freeze.kenBurns.at[0], freeze.kenBurns.at[0]];
  // the end of the clip is still to come
  freeze.fade = { in: 0, out: 0 };
  freeze.transitionOut = null;
  if (freeze.moves) setMoves(freeze, { ...freeze.moves, out: null });
  freeze.audio = { ...freeze.audio, volume: 0 };
  freeze.name = 'Freeze frame';
  freeze.in = at;
  doc.clips.push(freeze);
  return freeze.id;
}

/** Move a video clip's sound onto its own audio clip (the video is muted). A freeze frame has none. */
export function detachAudio(doc, id) {
  const clip = byId(doc, id);
  if (!clip || clip.kind !== 'video' || clip.audioDetached || clip.freeze) return null;
  const audio = makeClip('audio', {
    mediaId: clip.mediaId, start: clip.start, duration: clip.duration, in: clip.in, speed: clip.speed,
    reverse: clip.reverse, ramp: clip.ramp, name: `${clip.name || 'Audio'} (audio)`, audio: structuredClone(clip.audio),
    keyframes: clip.keyframes.volume ? { volume: structuredClone(clip.keyframes.volume) } : {},
  });
  audio.trackId = trackWithRoom(doc, 'audio', audio.start, clipEnd(audio)).id;
  doc.clips.push(audio);
  clip.audioDetached = true;
  clip.audio.volume = 0;
  delete clip.keyframes.volume;
  if (clip.groupId == null) groupClips(doc, [clip.id, audio.id]);
  return audio.id;
}


/** The clip right before / after `clip` on its track (touching), if any. */
export function neighbours(doc, clip) {
  const same = doc.clips.filter((c) => c.trackId === clip.trackId && c.id !== clip.id);
  return {
    prev: same.find((c) => Math.abs(clipEnd(c) - clip.start) < 0.05) || null,
    next: same.find((c) => Math.abs(c.start - clipEnd(clip)) < 0.05) || null,
  };
}

/**
 * Put a transition on a clip's start ('in') or end ('out'). Where another clip touches that
 * side it becomes a cut transition between the two (stored as the later clip's transitionIn);
 * otherwise it plays against nothing (e.g. a fade from / to black). type null removes it.
 */
export function setTransition(doc, clipId, side, type, duration = 0.5) {
  const clip = doc.clips.find((c) => c.id === clipId);
  if (!clip) return null;
  const { prev, next } = neighbours(doc, clip);
  if (side === 'out' && next) return setTransition(doc, next.id, 'in', type, duration);
  // changing the type or length keeps the transition's other options (ease, intensity, alignment…)
  if (side === 'in') {
    const max = prev ? Math.min(clip.duration, prev.duration) : clip.duration;
    clip.transitionIn = type ? { ...(clip.transitionIn || {}), type, duration: Math.max(0.1, Math.min(duration, max * (prev ? 1 : 0.5))) } : null;
    return clip.id;
  }
  clip.transitionOut = type ? { ...(clip.transitionOut || {}), type, duration: Math.max(0.1, Math.min(duration, clip.duration * 0.5)) } : null;
  return clip.id;
}

/** Change a transition's options ({ ease, intensity, direction, at, color }) at a clip's start or end. */
export function setTransitionOptions(doc, clipId, side, changes) {
  const clip = doc.clips.find((c) => c.id === clipId);
  if (!clip) return;
  const { next } = neighbours(doc, clip);
  const owner = side === 'out' && next ? next : clip;
  const key = side === 'out' && !next ? 'transitionOut' : 'transitionIn';
  if (owner[key]) owner[key] = { ...owner[key], ...changes };
}

/** Give every cut between touching clips the same transition. */
export function transitionAll(doc, type, duration) {
  for (const track of doc.tracks) {
    if (track.type === 'audio' || track.locked) continue;
    // cuts between footage only: titles, stickers and adjustment layers keep their own animations
    const clips = clipsOnTrack(doc, track.id).filter((c) => MAIN_KINDS.includes(c.kind) || c.kind === 'overlay');
    for (let i = 1; i < clips.length; i++) {
      if (Math.abs(clips[i].start - clipEnd(clips[i - 1])) < 0.05) {
        clips[i].transitionIn = type ? { type, duration: Math.min(duration, clips[i].duration / 2, clips[i - 1].duration / 2) } : null;
      }
    }
  }
}

/** Split-screen layouts as cells (frame fractions). */
export const SPLIT_LAYOUTS = {
  'side-by-side': [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  stacked: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]],
  'three-columns': [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  'three-rows': [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]],
  'big-left': [[0, 0, 0.66, 1], [0.66, 0, 0.34, 0.5], [0.66, 0.5, 0.34, 0.5]],
  grid: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  pip: [[0, 0, 1, 1], [0.62, 0.62, 0.34, 0.34]],
};

export function applySplitLayout(doc, ids, layout) {
  const cells = SPLIT_LAYOUTS[layout];
  if (!cells) return;
  const clips = ids.map((id) => byId(doc, id)).filter((c) => c && ['video', 'image', 'gif', 'placeholder'].includes(c.kind));
  const start = Math.min(...clips.map((c) => c.start));
  const end = Math.max(...clips.map(clipEnd));
  clips.slice(0, cells.length).forEach((clip, i) => {
    const [x, y, w, h] = cells[i];
    clip.box = { x, y, w, h };
    clip.fit = layout === 'pip' && i === 1 ? 'contain' : 'cover';
    clip.transform = { ...clip.transform, x: 0, y: 0, scale: 1, rotation: 0 };
    delete clip.transform.scaleY;
    if (i > 0) {
      // stack the others above the first one, at the same time range
      const track = trackWithRoom(doc, 'video', start, end, null, [clip.id]);
      clip.trackId = track.id;
      clip.start = start;
    }
  });
}

/** Set an animatable property: updates / adds the keyframe at the playhead when the property is animated. */
export function setAnimated(doc, id, key, value, localT) {
  const clip = propClip(doc, id);
  if (!clip) return;
  // "scale" on a clip with its own Y scale: both axes, in proportion
  if (key === 'scale' && scaleSplit(clip)) return setScale(doc, id, 'x', value, localT, true);
  if (key === 'scaleY') splitScale(clip);
  writeAnimated(clip, key, value, localT);
}

/**
 * Set one axis of the scale ('x' | 'y') at the playhead. linked: the other axis changes by the same
 * factor, so the proportions stay (the chain icon); otherwise it keeps its value.
 */
export function setScale(doc, id, axis, value, localT, linked) {
  const clip = propClip(doc, id);
  if (!clip) return;
  const t = Math.max(0, Math.min(clip.duration, localT));
  const now = { x: rawValueAt(clip, 'scale', t), y: rawValueAt(clip, 'scaleY', t) };
  const other = axis === 'x' ? 'y' : 'x';
  // linked and uneven: never quite 0, or the proportions would be gone for good
  if (linked && !value && Math.abs(now.x - now.y) > 1e-9) value = 1e-4;
  const next = { ...now, [axis]: value };
  if (linked) next[other] = Math.abs(now.x - now.y) < 1e-9 ? value : now[axis] ? now[other] * (value / now[axis]) : now[other];
  setScaleXY(doc, id, next.x, next.y, localT);
}

/** Set both axes of the scale at the playhead. A clip that is scaled evenly stays a one-value clip. */
export function setScaleXY(doc, id, x, y, localT) {
  const clip = propClip(doc, id);
  if (!clip) return;
  if (!scaleSplit(clip) && Math.abs(x - y) < 1e-9) return writeAnimated(clip, 'scale', x, localT);
  splitScale(clip);
  writeAnimated(clip, 'scale', x, localT);
  writeAnimated(clip, 'scaleY', y, localT);
}

/** The chain icon of the scale: on = both axes change together. even: also give Y the scale of X. */
export function linkScale(clip, on, even = false) {
  if (!clip) return;
  if (on) delete clip.scaleLink;
  else clip.scaleLink = false;
  const same = () => (clip.transform.scaleY ?? clip.transform.scale) === clip.transform.scale && JSON.stringify(clip.keyframes?.scaleY || []) === JSON.stringify(clip.keyframes?.scale || []);
  if (even || (on && same())) joinScale(clip);
}

function writeAnimated(clip, key, value, localT) {
  const frames = clip.keyframes[key];
  if (frames?.length) {
    const t = Math.max(0, Math.min(clip.duration, localT));
    const existing = frames.find((f) => Math.abs(f.t - t) < 1 / 60);
    if (existing) existing.v = value;
    else if (keyOnPath(clip, key, t, 'easeInOut')) clip.keyframes[key].find((f) => f.t === t).v = value;
    else {
      frames.push({ t, v: value, ease: newEase(clip, key, 'easeInOut') });
      frames.sort((a, b) => a.t - b.t);
    }
  } else setBaseValue(clip, key, value);
}

/** Change the words of a text layer: at the playhead's keyframe when its Source Text is animated. */
export function setWords(clip, words, localT) {
  if (clip.keyframes?.['text.content']?.length) writeAnimated(clip, 'text.content', words, localT);
  else clip.text.content = words;
}

/** Take keyframes of a property out. With the last one gone the property keeps that value. */
export function dropKeyframes(clip, key, gone) {
  const frames = clip.keyframes?.[key];
  if (!frames?.length) return;
  const left = frames.filter((f) => !gone(f));
  if (left.length) clip.keyframes[key] = left;
  else {
    delete clip.keyframes[key];
    setBaseValue(clip, key, frames[frames.length - 1].v);
  }
}

/** Add a keyframe at the playhead holding the current value, or remove it if one is there. */
export function toggleKeyframe(doc, id, key, localT) {
  const clip = propClip(doc, id);
  if (!clip) return;
  // the two axes of an uneven scale are one property: keyed together
  if (key === 'scale' && scaleSplit(clip)) {
    const t = Math.max(0, Math.min(clip.duration, localT));
    const at = (k) => !!clip.keyframes[k]?.some((f) => Math.abs(f.t - t) < 1 / 60);
    if (at('scale') === at('scaleY')) toggleKeyframe(doc, id, 'scaleY', localT);
  }
  const t = Math.max(0, Math.min(clip.duration, localT));
  const frames = (clip.keyframes[key] ||= []);
  const at = frames.findIndex((f) => Math.abs(f.t - t) < 1 / 60);
  if (at >= 0) {
    // a keyframe of a curved path goes whole: with only one axis left the line would fall apart
    const twin = hasHandle(frames[at]) && (key === 'x' ? 'y' : 'x');
    dropKeyframes(clip, key, (f) => f === frames[at]);
    if (twin) dropKeyframes(clip, twin, (f) => Math.abs(f.t - t) < 1 / 60);
  } else if (!keyOnPath(clip, key, t, 'easeInOut')) {
    frames.push({ t, v: valueAt(clip, key, t), ease: newEase(clip, key, 'easeInOut') });
    frames.sort((a, b) => a.t - b.t);
  }
}

export function pasteKeyframes(doc, id, keyframes, offset = 0) {
  const clip = propClip(doc, id);
  if (!clip || !keyframes) return;
  for (const [key, frames] of Object.entries(keyframes)) {
    const fit = frames.map((f) => ({ ...f, t: f.t + offset })).filter((f) => f.t >= 0 && f.t <= clip.duration + 1e-3);
    if (fit.length) clip.keyframes[key] = fit; // (none fits on a shorter clip: it keeps its own)
  }
}

export function setSpeed(doc, id, speed, mediaOf) {
  const clip = leadOf(doc, id);
  if (!clip) return;
  const was = placesOf(doc);
  const srcLen = sourceLength(clip);
  clip.speed = Math.max(0.1, Math.min(100, speed));
  const len = clip.duration;
  if (!clip.freeze) clip.duration = Math.max(0.05, durationForSource(clip, srcLen));
  moveTracks(clip, (t) => (t * clip.duration) / len);
  const max = maxDurationFor(clip, mediaOf(clip.mediaId));
  clip.duration = Math.min(clip.duration, max);
  makeRoom(doc, clip);
  keepLinked(doc, was);
}

/** The clip whose speed changes: for a sound linked to its picture, the picture (the sound follows it). */
function leadOf(doc, id) {
  const clip = propClip(doc, id);
  const v = clip?.kind === 'audio' && doc.settings?.linkedSelection !== false && partnerOf(doc.clips, clip);
  return v && !v.locked && !trackOf(doc, v.trackId)?.locked ? v : clip;
}

/** Play clips backwards (or forwards again), linked sounds too. */
export function setReverse(doc, ids, on) {
  const was = placesOf(doc);
  for (const id of ids) {
    const clip = leadOf(doc, id);
    if (!clip || !!clip.reverse === !!on) continue;
    clip.reverse = !!on;
    moveTracks(clip, (t) => clip.duration - t);
  }
  keepLinked(doc, was);
}

/** A clip got longer: the ones after it on its track move along instead of lying under it. */
function makeRoom(doc, clip) {
  if (trackOf(doc, clip.trackId)?.main && doc.settings.magnetic) return compactTrack(doc, clip.trackId);
  const later = doc.clips.filter((c) => c.trackId === clip.trackId && c.id !== clip.id && c.start > clip.start + EPS);
  const by = clipEnd(clip) - Math.min(...later.map((c) => c.start));
  if (by > EPS && byId(doc, clip.id)) for (const c of later) c.start += by;
}

export function setRamp(doc, id, ramp) {
  const clip = leadOf(doc, id);
  if (!clip) return;
  const was = placesOf(doc);
  const srcLen = sourceLength(clip);
  clip.ramp = ramp;
  clip.duration = Math.max(0.05, durationForSource(clip, srcLen));
  makeRoom(doc, clip);
  keepLinked(doc, was);
}

/** Remove time ranges [start, end) (timeline seconds) from every unlocked track, closing the gaps. */
export function cutRanges(doc, ranges) {
  // ranges that touch are one range: cutting the second on its own would take out what moved there
  const joined = [];
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    const last = joined[joined.length - 1];
    if (last && a <= last[1] + 1e-3) last[1] = Math.max(last[1], b);
    else joined.push([a, b]);
  }
  const sorted = joined.reverse();
  const locked = new Set(doc.tracks.filter((t) => t.locked).map((t) => t.id));
  for (const [a, b] of sorted) {
    if (b - a < 0.02) continue;
    splitAt(doc, a);
    splitAt(doc, b);
    // (an edge next to a or b wasn't cut there: it counts as on it)
    const near = CUT_EDGE + 1e-3;
    const inside = doc.clips.filter((c) => !locked.has(c.trackId) && c.start >= a - near && clipEnd(c) <= b + near).map((c) => c.id);
    letGo(doc, new Set(inside), a);
    doc.clips = doc.clips.filter((c) => !inside.includes(c.id));
    for (const c of doc.clips) if (!locked.has(c.trackId) && c.start < a - near && clipEnd(c) > a && clipEnd(c) <= a + near) trimEnd(c, a - c.start);
    for (const c of doc.clips) {
      if (locked.has(c.trackId) || c.start < b - near) continue;
      if (c.start < b) trimStart(c, b);
      c.start = Math.max(0, c.start - (b - a));
    }
    const map = (t) => (t < a ? t : t >= b ? t - (b - a) : a);
    for (const m of doc.markers || []) {
      const end = map(m.time + (m.duration || 0));
      m.time = map(m.time);
      if (m.duration) m.duration = end - m.time;
    }
    if (doc.workArea) {
      const area = { ...doc.workArea, start: map(doc.workArea.start), end: map(doc.workArea.end) };
      doc.workArea = area.end - area.start < 1 / 30 ? null : area;
    }
    shiftSubtitles(doc, a, b);
  }
  for (const t of doc.tracks) if (t.main && doc.settings.magnetic) packTrack(doc, t.id);
}

/**
 * Keep timeline-placed captions (imported SRT/VTT) in sync after [a, b) was cut out.
 * Captions tied to a video need nothing: they follow that video's clips.
 */
function shiftSubtitles(doc, a, b) {
  const cap = doc.captions;
  if (!cap) return;
  // the subtitle file can be waiting in `others` while a video's captions are being edited
  const shift = (tr) => (!tr || tr.mediaId || !tr.segments?.length ? tr : { ...tr, segments: shiftSegments(tr.segments, a, b) });
  doc.captions = { ...shift(cap), ...(cap.others ? { others: cap.others.map(shift) } : {}) };
}

function shiftSegments(list, a, b) {
  const d = b - a;
  const map = (t) => (t < a ? t : t >= b ? t - d : a);
  return list.flatMap((s) => {
    const words = (s.words || []).filter((w) => !(w.start >= a - 1e-3 && w.end <= b + 1e-3)).map((w) => ({ ...w, start: map(w.start), end: map(w.end) }));
    if (!words.length) return [];
    return [{ ...s, start: words[0].start, end: words[words.length - 1].end, words, text: words.map((w) => w.word).join(' ') }];
  });
}

export function moveTrack(doc, id, dir) {
  const i = doc.tracks.findIndex((t) => t.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= doc.tracks.length) return;
  [doc.tracks[i], doc.tracks[j]] = [doc.tracks[j], doc.tracks[i]];
}

export function removeTrack(doc, id) {
  const track = trackOf(doc, id);
  if (!track || track.main) return;
  letGo(doc, new Set(doc.clips.filter((c) => c.trackId === id).map((c) => c.id)));
  doc.tracks = doc.tracks.filter((t) => t.id !== id);
  doc.clips = doc.clips.filter((c) => c.trackId !== id);
}

export { groupOf, linkedOf };
