/*
 * What the single AI tools do. The AI tools panel (components/panels/AiPanel.jsx) and the tools of the
 * selected clip above the timeline (components/timeline/ClipTools.jsx) both use these.
 */
import { useOpenStudio as useStudio } from './store';
import { clipEnd, frameSize, makeClip, newProject, setAspect, sourceTimeAt, uid, valueAt } from './model';
import { intoClip, sourceRange } from '@framity/shared/studio/transcript';
import * as ops from './ops';
import { edit, runTask, selectedClip } from './actions';
import { getAudioBuffer, getImage } from './media';
import { detectBeats } from './engine/audio';
import { analyzeShake, autoColor, detectScenes, loadSegmenter, scoreHighlights, trackFaces, trackObject } from './engine/ai';
import { getPlayer } from './engine/player';
import { db } from './db';
import { FILLER_WORDS } from './subtitles';
import { timelineSegments } from './captions';
import { silentRanges } from './engine/silence';
import { toFrame } from './layoutSpace';
import { translate } from './i18n';

const S = () => useStudio.getState();
const t = (text) => translate(S().prefs.lang, text);
export const SILENCE = { db: -38, min: 0.6 }; // quieter than this many dB, for at least this many seconds

/** Selected clip of one of `kinds`, else the clip of that kind under the playhead. */
function targetClip(kinds) {
  const sel = selectedClip();
  if (sel && kinds.includes(sel.kind)) return sel;
  const { doc, time } = S();
  return doc.clips.find((c) => kinds.includes(c.kind) && time >= c.start && time < clipEnd(c)) || null;
}


export function needClip(kinds, what) {
  const c = targetClip(kinds);
  if (!c) S().notify(`Select ${what} (or put the playhead over one)`, 'error');
  return c;
}

export function removeSilence({ db: silenceDb = SILENCE.db, min: silenceMin = SILENCE.min } = {}) {
  const clips = S().selection.length
    ? S().doc.clips.filter((c) => S().selection.includes(c.id) && ['video', 'audio'].includes(c.kind))
    : S().doc.clips.filter((c) => S().doc.tracks.find((x) => x.id === c.trackId)?.main && c.kind === 'video');
  if (!clips.length) return S().notify('Select clips with speech (or put them on the main track)', 'error');
  runTask(t('Remove silence'), async (progress) => {
    const ranges = await silentRanges(clips, { db: silenceDb, min: silenceMin, onProgress: progress });
    progress(1);
    if (!ranges.length) return S().notify('No silent parts found at this threshold');
    const total = ranges.reduce((acc, [x, y]) => acc + y - x, 0);
    S().commit((d) => ops.cutRanges(d, ranges));
    S().notify(`Removed ${ranges.length} silent parts (${total.toFixed(1)} s)`);
  });
}

export function removeFillers(fillers = FILLER_WORDS.join(', ')) {
  const list = new Set(fillers.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean));
  const ranges = [];
  const lines = timelineSegments(S().doc);
  for (const s of lines) {
    for (const w of s.words || []) {
      if (list.has(w.word.toLowerCase().replace(/[^\p{L}\p{N}'-]/gu, ''))) ranges.push([w.start - 0.02, w.end + 0.02]);
    }
  }
  if (!lines.some((s) => s.words?.length)) return S().notify('Run Auto captions first: filler words are found from the word timings', 'error');
  if (!ranges.length) return S().notify('No filler words found');
  S().commit((d) => ops.cutRanges(d, ranges));
  S().notify(`Removed ${ranges.length} filler word${ranges.length > 1 ? 's' : ''}`);
}

export async function cutout() {
  const c = needClip(['video', 'image', 'gif'], 'a video or image');
  if (!c) return;
  S().commit((d) => (d.clips.find((x) => x.id === c.id).cutout = !c.cutout));
  if (!c.cutout) {
    await runTask('Loading background removal model', async () => {
      await loadSegmenter();
      getPlayer()?.invalidate();
    });
  }
}

export function reframe(reframeTo = '9:16') {
  const clips = S().selection.length
    ? S().doc.clips.filter((c) => S().selection.includes(c.id) && c.kind === 'video')
    : S().doc.clips.filter((c) => c.kind === 'video' && S().doc.tracks.find((x) => x.id === c.trackId)?.main);
  if (!clips.length) return S().notify('Select video clips to reframe', 'error');
  runTask(t('Auto reframe'), async (progress) => {
    S().commit((d) => setAspect(d.settings, reframeTo));
    const { width: W, height: H } = frameSize(S().doc.settings);
    let found = 0;
    for (const [i, clip] of clips.entries()) {
      const media = S().doc.media.find((m) => m.id === clip.mediaId);
      const faces = await trackFaces(clip.mediaId, ...sourceRange(clip), (p) => progress((i + p) / clips.length));
      progress((i + 1) / clips.length);
      const k = Math.max(W / media.width, H / media.height);
      const dw = media.width * k, dh = media.height * k;
      const maxX = Math.max(0, (dw - W) / 2 / W), maxY = Math.max(0, (dh - H) / 2 / H);
      let lastU = 0.5, lastV = 0.5;
      const pts = intoClip(clip, faces).map(([lt, list]) => {
        if (list[0]) {
          found++;
          lastU = list[0].x + list[0].w / 2;
          lastV = list[0].y + list[0].h * 0.45;
        }
        return [lt, lastU, lastV];
      });
      // smooth the path so the camera doesn't jitter
      const smooth = pts.map((p, j) => {
        const win = pts.slice(Math.max(0, j - 3), j + 4);
        return [p[0], win.reduce((s, q) => s + q[1], 0) / win.length, win.reduce((s, q) => s + q[2], 0) / win.length];
      });
      S().commit((d) => {
        const c = d.clips.find((x) => x.id === clip.id);
        c.fit = 'cover';
        c.transform = { ...c.transform, scale: 1, scaleY: undefined };
        delete c.keyframes?.scaleY;
        const xs = [], ys = [];
        let prevX = null, prevY = null;
        for (const [lt, u, v] of smooth) {
          const x = Math.max(-maxX, Math.min(maxX, (-(u - 0.5) * dw) / W));
          const y = Math.max(-maxY, Math.min(maxY, (-(v - 0.5) * dh) / H));
          if (prevX === null || Math.abs(x - prevX) > 0.004) (xs.push({ t: lt, v: x, ease: 'easeInOut' }), (prevX = x));
          if (prevY === null || Math.abs(y - prevY) > 0.004) (ys.push({ t: lt, v: y, ease: 'easeInOut' }), (prevY = y));
        }
        if (xs.length) c.keyframes.x = xs;
        if (ys.length && maxY > 0) c.keyframes.y = ys;
      });
    }
    S().notify(found ? 'Reframed to follow the subject' : 'No faces found: clips were centre-cropped');
  });
}

export function scenes() {
  const clip = needClip(['video'], 'a video clip');
  if (!clip) return;
  runTask(t('Scene detection'), async (progress) => {
    const cuts = intoClip(clip, (await detectScenes(clip.mediaId, ...sourceRange(clip), progress)).map((src) => [src]));
    progress(1);
    if (!cuts.length) return S().notify('No scene changes found');
    S().commit((d) => {
      for (const [lt] of cuts) {
        const tt = clip.start + lt;
        const piece = d.clips.find((c) => c.trackId === clip.trackId && c.mediaId === clip.mediaId && tt > c.start + 0.1 && tt < clipEnd(c) - 0.1);
        if (piece) ops.splitAt(d, tt, [piece.id]);
      }
    });
    S().notify(`Split into ${cuts.length + 1} scenes`);
  });
}

export function stabilize() {
  const clip = needClip(['video'], 'a video clip');
  if (!clip) return;
  runTask(t('Stabilize'), async (progress) => {
    const { offsets, zoom } = await analyzeShake(clip.mediaId, ...sourceRange(clip), progress);
    progress(1);
    const moves = intoClip(clip, offsets.filter((_, i) => i % 2 === 0));
    const media = S().doc.media.find((m) => m.id === clip.mediaId);
    const { width: W, height: H } = frameSize(S().doc.settings);
    const k =
      clip.fit === 'cover' ? Math.max(W / media.width, H / media.height)
      : clip.fit === 'width' ? W / media.width
      : clip.fit === 'height' ? H / media.height
      : Math.min(W / media.width, H / media.height);
    S().commit((d) => {
      const c = d.clips.find((x) => x.id === clip.id);
      const base = { x: c.transform.x, y: c.transform.y };
      c.keyframes.x = moves.map(([lt, dx]) => ({ t: lt, v: base.x + (dx * media.width * k * zoom) / W, ease: 'linear' }));
      c.keyframes.y = moves.map(([lt, , dy]) => ({ t: lt, v: base.y + (dy * media.height * k * zoom) / H, ease: 'linear' }));
      if (c.transform.scaleY != null) c.transform.scaleY = Math.max(c.transform.scaleY, zoom);
      c.transform.scale = Math.max(c.transform.scale, zoom);
      delete c.keyframes.scale;
      delete c.keyframes.scaleY;
    });
    S().notify(`Stabilised (zoomed ${Math.round((zoom - 1) * 100)}% to hide the edges)`);
  });
}

export function trackMotion() {
  const target = selectedClip();
  if (!target || !['text', 'sticker', 'shape', 'motion', 'image', 'gif', 'lottie'].includes(target.kind)) return S().notify('Select the text or sticker that should follow the object', 'error');
  const { doc, time } = S();
  const video = doc.clips.find((c) => c.kind === 'video' && time >= c.start && time < clipEnd(c) && c.id !== target.id);
  if (!video) return S().notify('Put the playhead over the video that contains the object', 'error');
  S().notify('Draw a box around the object on the preview');
  S().setCanvasTool({
    type: 'box',
    clipId: video.id,
    onDone: (box) =>
      runTask(t('Track motion'), async (progress) => {
        const drawn = S().time; // the box is where the object is now, wherever the playhead goes meanwhile
        const points = await trackObject(video.mediaId, sourceTimeAt(video, drawn - video.start), sourceRange(video)[1], box, progress);
        progress(1);
        const player = getPlayer();
        const entry = player?.layout.find((e) => e.id === video.id);
        if (!entry || !points.length) throw new Error('Tracking failed: keep the video visible on the preview');
        const { width: PW, height: PH } = player.size();
        const c = video.crop;
        const onFrame = (u, v) => {
          const lx = entry.x0 + ((u - c.l) / (1 - c.l - c.r)) * (entry.x1 - entry.x0);
          const ly = entry.y0 + ((v - c.t) / (1 - c.t - c.b)) * (entry.y1 - entry.y0);
          const [X, Y] = toFrame(entry, lx, ly);
          return [(X - PW / 2) / PW, (Y - PH / 2) / PH];
        };
        const tgt = S().doc.clips.find((x) => x.id === target.id);
        const [fx0, fy0] = onFrame(points[0][1], points[0][2]);
        const lt0 = drawn - tgt.start;
        const offX = valueAt(tgt, 'x', lt0) - fx0, offY = valueAt(tgt, 'y', lt0) - fy0;
        S().commit((d) => {
          const c2 = d.clips.find((x) => x.id === target.id);
          const xs = [], ys = [];
          intoClip(video, points.filter((_, i) => i % 2 === 0)).forEach(([at, u, v]) => {
            const lt = video.start + at - c2.start;
            if (lt < 0 || lt > c2.duration) return;
            const [fx, fy] = onFrame(u, v);
            xs.push({ t: lt, v: fx + offX, ease: 'linear' });
            ys.push({ t: lt, v: fy + offY, ease: 'linear' });
          });
          if (xs.length) (c2.keyframes.x = xs), (c2.keyframes.y = ys);
        });
        S().notify(`Tracked ${points.length} frames`);
      }),
  });
}

export function beats(split) {
  const clip = needClip(['audio', 'video'], 'a music clip');
  if (!clip) return;
  runTask(t('Detect beats'), async (progress) => {
    const buf = await getAudioBuffer(clip.mediaId);
    if (!buf) throw new Error('No audio in this clip');
    progress(1);
    const times = intoClip(clip, detectBeats(buf).map((s) => [s])).map(([lt]) => clip.start + lt);
    S().commit((d) => {
      for (const tt of times) d.markers.push({ id: uid('mk_'), time: tt, label: 'Beat', color: '#ffd60a' });
      if (split) {
        const main = d.tracks.find((x) => x.main);
        for (const tt of times) {
          const piece = d.clips.find((c) => c.trackId === main.id && tt > c.start + 0.15 && tt < clipEnd(c) - 0.15);
          if (piece) ops.splitAt(d, tt, [piece.id]);
        }
      }
    });
    S().notify(`${times.length} beats${split ? ' (main track cut on the beat)' : ''}`);
  });
}

export function highlights(highlightLen, open) {
  const clip = needClip(['video'], 'a long video clip');
  if (!clip) return;
  runTask(t('Highlights reel'), async (progress) => {
    const media = S().doc.media.find((m) => m.id === clip.mediaId);
    const scores = await scoreHighlights(clip.mediaId, media.duration, await getAudioBuffer(clip.mediaId), progress);
    progress(1);
    const win = 3;
    const windows = [];
    for (let s = 0; s + win <= scores.length; s++) windows.push([s, scores.slice(s, s + win).reduce((x, y) => x + y, 0)]);
    windows.sort((x, y) => y[1] - x[1]);
    const picked = [];
    for (const [s] of windows) {
      if (picked.length * win >= highlightLen) break;
      if (picked.every((p) => Math.abs(p - s) >= win)) picked.push(s);
    }
    picked.sort((x, y) => x - y);
    // a new project; its media points at the same stored file (no second copy)
    const doc = newProject({ name: `${media.name} highlights`, ...S().doc.settings });
    const id = uid('m_');
    await db.linkMedia(id, clip.mediaId);
    doc.media.push({ ...media, id });
    const main = doc.tracks.find((x) => x.main);
    let at = 0;
    picked.forEach((s, i) => {
      const c = makeClip('video', { mediaId: id, in: s, duration: win, start: at, trackId: main.id, name: `Highlight ${i + 1}`, fit: clip.fit });
      if (i) c.transitionIn = { type: 'dissolve', duration: 0.3 };
      doc.clips.push(c);
      at += win;
    });
    await db.saveProject(doc);
    S().notify(`Made a ${at}s highlights project`);
    open(`/studio/${doc.id}`);
  });
}

export async function autoColorClip() {
  const clip = needClip(['video', 'image'], 'a video or image');
  if (!clip) return;
  let src = getPlayer()?.sourceFor(clip);
  if (!src && clip.kind === 'image') src = await getImage(clip.mediaId);
  if (!src) return S().notify('Move the playhead over the clip so its frame is visible', 'error');
  edit.updateClip(clip.id, (c) => Object.assign(c.color, autoColor(src, true)));
  S().notify('Auto enhance applied');
}

export function blurFaces() {
  const clip = needClip(['video'], 'a video clip');
  if (!clip) return;
  S().select([clip.id]);
  S().setPref('showRight', true);
  S().notify('In the inspector, open Mask and choose Blur faces');
}
