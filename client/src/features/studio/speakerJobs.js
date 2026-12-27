/*
 * Who says what: the sound of a captioned file goes to the server as a small voice recording, the answer
 * says who speaks when (server lib/speakers.js), and the names go on the captions that are here now, so
 * corrections to the words stay. Used by the Captions panel and by an AI assistant (agent/work.js).
 */
import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, OggOutputFormat, Output, WavOutputFormat, canEncodeAudio } from 'mediabunny';
import { SPEAKER_MAX_BYTES, SPEAKER_MAX_SECONDS, applyTurns, nameTurns, speakersOf } from '@framity/shared/studio/speakers';
import { transcripts } from '@framity/shared/studio/transcript';
import { api } from '@/lib/api';
import { notifyUsageChanged } from '@/components/AuthProvider';
import { useStudio } from './store';
import { getBlob } from './media';
import { transcriptOf } from './captions';
import { done, fail, work } from './advanced/job';

const S = useStudio.getState;
const TOO_LONG = `Speaker labels work on recordings of up to ${SPEAKER_MAX_SECONDS / 60} minutes`;

/** Only the voice, one channel: OGG Opus (15 MB an hour), or WAV where the browser can't write that. */
async function voiceOnly(media, blob, onProgress, signal) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    if (!(await input.getPrimaryAudioTrack().catch(() => null))) throw new Error(`${media.name} has no sound`);
    const opus = await canEncodeAudio('opus', { numberOfChannels: 1, sampleRate: 48000, bitrate: 32000 }).catch(() => false);
    const output = new Output({ format: opus ? new OggOutputFormat() : new WavOutputFormat(), target: new BufferTarget() });
    const audio = opus ? { codec: 'opus', bitrate: 32000, numberOfChannels: 1, sampleRate: 48000, forceTranscode: true } : { codec: 'pcm-s16', numberOfChannels: 1, sampleRate: 16000, forceTranscode: true };
    const conv = await Conversion.init({ input, output, video: { discard: true }, audio });
    if (!conv.isValid) throw new Error(`The sound of ${media.name} could not be read in this browser`);
    conv.onProgress = (p) => onProgress(p);
    const stop = () => conv.cancel();
    signal?.addEventListener('abort', stop);
    try {
      await conv.execute();
    } finally {
      signal?.removeEventListener('abort', stop);
    }
    const file = new Blob([output.target.buffer], { type: opus ? 'audio/ogg' : 'audio/wav' });
    if (file.size > SPEAKER_MAX_BYTES) throw new Error(opus ? TOO_LONG : 'This recording is too long for this browser. Try Chrome or Edge');
    return file;
  } finally {
    input.dispose?.();
  }
}

/** The names on the captions of `mediaId`, as one undo step. Resolves to the speakers. */
export async function labelSpeakers(mediaId, { count } = {}, progress, signal) {
  const media = S().doc.media.find((m) => m.id === mediaId), project = S().doc.id;
  if (media?.duration > SPEAKER_MAX_SECONDS) throw new Error(TOO_LONG);
  progress(0.02, 'preparing audio');
  const blob = await getBlob(mediaId);
  if (!blob) throw new Error('This file is not on this device yet');
  const sound = await voiceOnly(media, blob, (p) => progress(0.02 + 0.2 * p, 'preparing audio'), signal);
  progress(0.25, 'finding the speakers');
  const query = new URLSearchParams({ title: S().doc.name || '', ...(count ? { count: String(count) } : {}) });
  let r = await api(`/api/studio/speakers?${query}`, { method: 'POST', headers: { 'Content-Type': sound.type }, body: sound, signal });
  while (r.running) {
    signal?.throwIfAborted();
    progress(0.25 + 0.73 * ((r.progress || 0) / 100), 'finding the speakers');
    r = await api(`/api/studio/speakers/work/${encodeURIComponent(r.work_id)}`, { signal });
  }
  notifyUsageChanged();
  if (S().doc?.id !== project) throw new Error('Another project was opened meanwhile. Open the first one and find the speakers again: it is free within an hour');
  const now = transcriptOf(S().doc.captions, mediaId);
  if (!now) throw new Error('The captions of this file were removed meanwhile');
  const taken = transcripts(S().doc.captions).filter((t) => t.mediaId !== mediaId).flatMap((t) => speakersOf(t.segments));
  const segments = applyTurns(now.segments, nameTurns(r.turns, { before: now.segments, taken }));
  const speakers = speakersOf(segments);
  S().commit((d) => {
    const cap = d.captions;
    if (cap.mediaId === mediaId) cap.segments = segments;
    else cap.others = cap.others.map((t) => (t.mediaId === mediaId ? { ...t, segments } : t));
    // shown on the video from the start; what the user chose before stays
    cap.speakers ||= { names: true, colors: true };
  });
  return { speakers, credits: r.credits };
}

const people = (n) => (n === 1 ? 'One person speaks here' : `${n} speakers found. Click a name in the Captions panel to change it`);

/** `job`: an AI assistant asked for it, so a problem is thrown instead of shown. */
export function findSpeakers(mediaId, options = {}, job = null) {
  const media = S().doc.media.find((m) => m.id === mediaId);
  if (!media) return job && fail(job, 'That file is not in the project');
  if (!transcriptOf(S().doc.captions, mediaId)) return fail(job, 'Make captions of this file first');
  return work(`Speakers · ${media.name}`, job, async (progress, signal) => {
    const { speakers, credits } = await labelSpeakers(mediaId, options, progress, signal);
    return done(job, people(speakers.length), { speakers, credits_used: credits });
  }, { mediaId, kind: 'captions' });
}
