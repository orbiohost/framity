// AI music with Cueito Kyoku (https://cueito.com/docs). Used by the Studio's Sound panel and by the tool
// add_ai_music. It takes credits once the track is there, and only once: a track is kept for a while per
// user, and asking for the same again is free (another seed is another track).
import crypto from 'node:crypto';
import { AI_MUSIC_BPM, AI_MUSIC_IDS, LYRICS_LANGUAGES, MAX_LYRICS, MAX_MUSIC_SEED, MAX_MUSIC_WORDS, musicCredits, musicSeconds } from '@framity/shared/studio/aiMusic';
import { LOUDNESS_TARGETS, lufsOf } from '@framity/shared/studio/loudnessMeter';
import { prisma } from '../db.js';
import { cueitoKey } from './cueito.js';
import { HttpError, badRequest } from './errors.js';
import { assertCanProcess } from './plans.js';
import { askCueito, charge, inTurns } from './speech.js';

const KEEP_MS = 60 * 60_000;
const KEEP_BYTES = 96 * 1024 * 1024; // three minutes are 35 MB
const turn = inTurns(2); // for the whole server
const WORDS = {
  late: 'The music took too long. Please try again in a minute.',
  away: 'AI music is not available right now. Please try again later.',
  refused: 'This music could not be made. Describe the sound (genre, mood, instruments) without the name of an artist or a song.',
};

export const hasAiMusic = () => !!cueitoKey();

const whole = (value, name, min, max) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (!Number.isInteger(value) || value < min || value > max) throw badRequest(`${name} must be a whole number from ${min} to ${max}`);
  return value;
};
const text = (value, name, max) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw badRequest(`${name} must be text`);
  const v = value.replace(/\r/g, '').trim();
  if (v.length > max) throw badRequest(`${name} is ${v.length} characters, at most ${max}`);
  return v;
};

/** What to make, checked: { prompt, style, lyrics, language, bpm, seed, seconds }. What is not set is left out. */
export function cleanMusic({ prompt, style, lyrics, language, bpm, seed, seconds }) {
  const words = text(prompt, 'The description', MAX_MUSIC_WORDS), sung = text(lyrics, 'The lyrics', MAX_LYRICS);
  const kind = style && style !== 'none' ? String(style) : '';
  if (kind && !AI_MUSIC_IDS.includes(kind)) throw badRequest(`There is no music style "${kind.slice(0, 40)}". Use one of: ${AI_MUSIC_IDS.join(', ')}`);
  if (!words && !kind) throw badRequest('Describe the music (genre, mood, instruments) or choose a style');
  if (sung && language && !LYRICS_LANGUAGES.some(([id]) => id === language)) throw badRequest(`Songs can be in: ${LYRICS_LANGUAGES.map(([id]) => id).join(', ')} (hi for Hinglish)`);
  if (!Number.isFinite(seconds)) throw badRequest('Give the length in seconds');
  const set = { prompt: words, style: kind, lyrics: sung, language: sung && language, bpm: whole(bpm, 'bpm', AI_MUSIC_BPM.min, AI_MUSIC_BPM.max), seed: whole(seed, 'seed', 0, MAX_MUSIC_SEED) };
  return { ...Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined && v !== '' && v !== null)), seconds: musicSeconds(seconds) };
}

/** An assistant put the words of a song into the description: nobody would sing them. Said before it is paid for. */
export function assertLyricsApart({ prompt, lyrics }) {
  if (!lyrics && /\b(lyrics|language)\s*:|\[(verse|chorus|bridge)/i.test(prompt || '')) throw badRequest('Nothing was made. A song needs its words in "lyrics" ([Verse] and [Chorus] on lines of their own) and "language", not in "prompt". Write the words and call it again. For music without singing, leave lyrics and language out of the prompt');
}

/**
 * Brings a 16-bit WAV file to the loudness of background music, in place; its channels stay. Measured on
 * the 30 seconds in the middle: a whole track would hold up the server. Resolves to its length.
 */
export function levelMusic(buf) {
  if (buf.length < 44 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') throw new Error('not a WAV file');
  let rate = 0, count = 0;
  for (let at = 12; at + 8 <= buf.length;) {
    const id = buf.toString('latin1', at, at + 4), size = buf.readUInt32LE(at + 4), body = at + 8;
    if (id === 'fmt ') {
      [count, rate] = [buf.readUInt16LE(body + 2), buf.readUInt32LE(body + 4)];
      if (buf.readUInt16LE(body + 14) !== 16) throw new Error('not 16-bit sound');
    } else if (id === 'data') {
      if (!rate || !count) break;
      const frames = Math.floor((Math.min(buf.length, body + size) - body) / (2 * count)), part = Math.min(frames, rate * 30), from = Math.floor((frames - part) / 2);
      const channels = Array.from({ length: count }, (_, c) => Float32Array.from({ length: part }, (_x, i) => buf.readInt16LE(body + ((from + i) * count + c) * 2) / 32768));
      let top = 0;
      const end = body + frames * count * 2;
      for (let p = body; p < end; p += 2) top = Math.max(top, Math.abs(buf.readInt16LE(p)));
      const loud = lufsOf(channels, rate);
      if (!Number.isFinite(loud) || top < 4) throw new Error('the track is silent');
      const gain = Math.min(10 ** ((LOUDNESS_TARGETS.music - loud) / 20), (0.944 * 32768) / top);
      for (let p = body; p < end; p += 2) buf.writeInt16LE(Math.round(buf.readInt16LE(p) * gain), p);
      return frames / rate;
    }
    at = body + size + (size % 2);
  }
  throw new Error('a WAV file without sound');
}

const kept = new Map(); // "user:hash" -> { id, userId, at, need, paid, making | file, seconds }

function tidy() {
  let bytes = 0;
  for (const [k, e] of [...kept].reverse()) { // newest first
    if (!e.file) continue;
    bytes += e.file.length;
    if (bytes > KEEP_BYTES || Date.now() - e.at > KEEP_MS) kept.delete(k);
  }
}
setInterval(tidy, 5 * 60_000).unref();

const make = ({ seconds, ...spec }, onStart) => turn(async () => {
  onStart?.();
  const file = await askCueito('/music/generations', () => ({
    headers: { Authorization: `Bearer ${cueitoKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'kyoku', ...spec, duration: seconds, response_format: 'wav' }),
  }), { words: WORDS });
  try {
    return { file, seconds: levelMusic(file) };
  } catch (err) {
    console.error('music: Cueito sent something else than music:', err.message);
    throw new HttpError(503, WORDS.away);
  }
});

/**
 * spec: from cleanMusic(). included: part of an AI video, which pays for it itself, so nothing is taken here.
 * Resolves to { id, file: a WAV, seconds, credits: what this call took }.
 */
export async function makeMusic(user, spec, { projectId = null, title = null, included = false, report } = {}) {
  if (!hasAiMusic()) {
    console.error('music: CUEITO_API_KEY is not set in server/.env');
    throw new HttpError(503, WORDS.away);
  }
  tidy();
  const key = `${user.id}:${crypto.createHash('sha256').update(JSON.stringify(['prompt', 'style', 'lyrics', 'language', 'bpm', 'seed', 'seconds'].map((k) => spec[k]))).digest('hex')}`;
  const need = musicCredits(spec.seconds);
  let e = kept.get(key);
  if (!e?.paid && !included) {
    const { role } = (await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })) || {};
    if (role !== 'admin') {
      const { remaining } = await assertCanProcess(user.id);
      const left = remaining - [...kept.entries()].filter(([k, x]) => k !== key && x.userId === user.id && !x.paid && !x.included).reduce((sum, [, x]) => sum + x.need, 0);
      if (need > left + 1e-9) throw new HttpError(402, `This music needs ${need} credits and you have ${Math.max(0, Math.floor(left))} left. Make it shorter, or get more credits on the Billing page.`, { code: 'CREDITS' });
    }
    e = kept.get(key); // the same may have been asked for meanwhile
  }
  if (!e) {
    e = { id: crypto.randomUUID(), userId: user.id, at: Date.now(), need, paid: false, included };
    kept.set(key, e);
    e.making = make(spec, () => report?.(0.15, 'Making the music')).then(
      (r) => Object.assign(e, r, { making: null, at: Date.now() }),
      (err) => { kept.delete(key); throw err; },
    );
  }
  if (e.making) await e.making;
  e.at = Date.now();
  const track = { id: e.id, file: e.file, seconds: e.seconds };
  if (e.paid) return { ...track, credits: 0 };
  e.paid = true; // first, so two calls at once can't both pay
  if (included) return { ...track, credits: 0 };
  try {
    await charge(user.id, need, { projectId, title, kind: 'music' });
  } catch (err) {
    kept.delete(key);
    throw err;
  }
  return { ...track, credits: need };
}

/** The file of a track made a moment ago, by its id. */
export const musicFile = (userId, id) => [...kept.values()].find((e) => e.id === id && e.userId === userId && e.paid)?.file || null;
