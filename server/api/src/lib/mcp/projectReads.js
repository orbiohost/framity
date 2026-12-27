// Reading a project for less: its summary (lib/projectSummary.js), one part of it, or only what changed
// since the version an app has read.
import crypto from 'node:crypto';

const seen = new Map(); // "user:project:version" -> Map id -> a short print of the clip as get_project showed it
const MOST = 400;
const print = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('base64').slice(0, 12);
const others = ({ tracks, version: _v, uploads: _u, ...rest }) => ({ ...rest, tracks: tracks.map(({ clips: _c, ...t }) => t) });
const printsOf = (full) => new Map([['project', print(others(full))], ...full.tracks.flatMap((t) => t.clips.map((c) => [c.id, print([t.id, c])]))]);

/** Remembers what an app has read, so it can ask for the difference later. */
export function remember(user, id, full) {
  const key = `${user.id}:${id}:${full.version}`;
  seen.delete(key);
  seen.set(key, printsOf(full));
  if (seen.size > MOST) seen.delete(seen.keys().next().value);
}

/** What is different since `version`, or null when that version is not known here any more. */
export function sinceVersion(user, id, full, version) {
  if (version === full.version) return { version, unchanged: true, note: 'Nothing changed since that version.' };
  const old = seen.get(`${user.id}:${id}:${version}`);
  if (!old) return null;
  const now = printsOf(full), clips = full.tracks.flatMap((t) => t.clips.filter((c) => old.get(c.id) !== now.get(c.id)).map((c) => ({ ...c, track_id: t.id, ...(old.has(c.id) ? {} : { new: true }) })));
  const gone = [...old.keys()].filter((k) => k !== 'project' && !now.has(k));
  return { version: full.version, since_version: version, duration: full.duration, changed_clips: clips, ...(gone.length ? { removed_clips: gone } : {}), ...(old.get('project') !== now.get('project') ? others(full) : {}), note: 'Only what changed. All else is as you read it.' };
}

/** Only the clips in a stretch of time; the tracks without any stay as a line. */
export const partOf = (full, from, to) => ({ ...full, only: { from, to }, tracks: full.tracks.map((t) => ({ ...t, clips: t.clips.filter((c) => c.start < to && c.end > from) })) });
