/*
 * AI music (server lib/aiMusic.js, routes/studio.js). The first track after a quiet time takes minutes,
 * so the work goes on at the server and this asks for it until it is there.
 */
import { api } from '@/lib/api';

/** spec: { prompt, style, lyrics, language, bpm, seed, seconds }. Resolves to { buffer, credits }. */
export async function makeAiMusic(spec, { title, signal, onProgress } = {}) {
  let r = await api('/api/studio/music', { method: 'POST', body: { ...spec, title }, signal });
  while (r.running) {
    onProgress?.(r.step);
    r = await api(`/api/studio/music/work/${encodeURIComponent(r.work_id)}`, { signal });
  }
  const res = await fetch(`/api/studio/music/${encodeURIComponent(r.id)}/file`, { credentials: 'same-origin', signal });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'The music could not be loaded');
  return { buffer: await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await res.arrayBuffer()), credits: r.credits };
}

/** Only the first seconds of a sound. */
export function firstPart(buffer, seconds) {
  const length = Math.round(seconds * buffer.sampleRate);
  if (length >= buffer.length) return buffer;
  const out = new AudioBuffer({ numberOfChannels: buffer.numberOfChannels, length, sampleRate: buffer.sampleRate });
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(0, length), c);
  return out;
}
