/*
 * Three-point editing from the Source monitor (Premiere): Insert (,) pushes everything after the
 * playhead along; Overwrite (.) replaces what is under it. The clip is the media's In -> Out.
 */
import { useOpenStudio as useStudio } from '../store';
import * as ops from '../ops';
import { clipEnd } from '../model';
import { keepLinked, partnerOf, placesOf } from '@framity/shared/studio/links';

const S = () => useStudio.getState();

/** The track a source clip goes on: V1 (the main track) for pictures, the first audio track for sound. */
function targetTrack(d, media) {
  const type = media.type === 'audio' ? 'audio' : 'video';
  // the track targeted in the timeline's headers (V1 / A1 buttons) first
  const targeted = d.tracks.find((t) => t.type === type && t.target && !t.locked);
  if (targeted) return targeted;
  if (type === 'audio') return d.tracks.find((t) => t.type === 'audio' && !t.locked) || ops.addTrack(d, 'audio');
  return d.tracks.find((t) => t.main && !t.locked) || d.tracks.find((t) => t.type === 'video' && !t.locked) || ops.addTrack(d, 'video');
}

function clipFor(media, marks) {
  const full = media.type === 'image' ? 5 : media.duration || 5;
  const a = Math.max(0, Math.min(full, marks?.in ?? 0));
  const b = Math.max(a + 0.04, Math.min(full, marks?.out ?? full));
  return media.type === 'image' ? ops.clipFromMedia(media, { duration: b - a }) : ops.clipFromMedia(media, { in: a, duration: b - a });
}

export function sourceEdit(media, marks, how = 'insert') {
  if (!media) return;
  const t = S().time;
  const id = S().commit((d) => {
    const track = targetTrack(d, media);
    const clip = clipFor(media, marks);
    const onTrack = () => d.clips.filter((c) => c.trackId === track.id).map((c) => c.id);
    const magnetic = track.main && d.settings.magnetic;
    // (no ids would mean every clip under the playhead, also on the other tracks)
    const cutAt = (time, ids) => ids.length && ops.splitAt(d, time, ids);
    if (how === 'overwrite') {
      const end = t + clip.duration;
      cutAt(t, onTrack());
      cutAt(end, onTrack());
      ops.letGo(d, new Set(d.clips.filter((c) => c.trackId === track.id && c.start >= t - 1e-3 && clipEnd(c) <= end + 1e-3).map((c) => c.id)), t);
      d.clips = d.clips.filter((c) => !(c.trackId === track.id && c.start >= t - 1e-3 && clipEnd(c) <= end + 1e-3));
      if (magnetic) {
        // the magnetic track closed the hole: open it again by inserting at the cut
        return ops.placeClip(d, clip, { start: t, trackId: track.id }).id;
      }
    } else {
      // the linked sound of the clip under the playhead is cut with it, and goes along
      const cut = d.settings.linkedSelection === false ? [] : d.clips.filter((c) => c.trackId === track.id && c.start < t && clipEnd(c) > t).map((c) => partnerOf(d.clips, c)?.id).filter(Boolean);
      cutAt(t, [...onTrack(), ...cut]);
      const was = placesOf(d);
      if (!magnetic) ops.shiftAfter(d, track.id, t - 1e-3, clip.duration);
      keepLinked(d, was);
    }
    return ops.placeClip(d, clip, { start: t, trackId: track.id }).id;
  });
  S().select([id]);
  S().setTime(t + (S().doc.clips.find((c) => c.id === id)?.duration || 0));
}
