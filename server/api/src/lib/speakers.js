// Who speaks when, by Cueito's speech model with speaker labels (https://cueito.com/docs). The browser
// sends only the sound (client speakerJobs.js) and puts the names on its captions itself, so the
// user's corrections stay. Long sound takes minutes, so it goes through Cueito's queue. Credits are
// taken once, when the answer is there; the same sound again within an hour is free.
import crypto from 'node:crypto';
import { creditsInWords } from '@framity/shared';
import { MAX_SPEAKERS, SPEAKER_MAX_BYTES, SPEAKER_MAX_SECONDS, speakerCredits, turnsOf } from '@framity/shared/studio/speakers';
import { prisma } from '../db.js';
import { cueitoKey, cueitoUrl, defaultSpeechModel } from './cueito.js';
import { HttpError, badRequest } from './errors.js';
import { assertCanProcess } from './plans.js';
import { askCueito, charge, inTurns } from './speech.js';

const KEEP_MS = 60 * 60_000;
const MOST_MS = 40 * 60_000; // for the longest sound
const turn = inTurns(3); // for the whole server
const WORDS = {
  late: 'Finding the speakers took too long. Please try again in a few minutes.',
  away: 'Speaker labels are not available right now. Please try again later.',
  refused: 'This sound could not be read, so the speakers are not known.',
};
const FAILED = 'The speech engine could not tell the speakers apart in this recording. No credits were taken.';
const ENDINGS = { 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3' };
export const SPEAKER_TYPES = Object.keys(ENDINGS);

let every = 2000;
export const setSpeakerPause = (ms) => (every = ms); // checks make it short
const headers = () => ({ Authorization: `Bearer ${cueitoKey()}` });

const kept = new Map(); // "user:hash" -> { userId, at, need, paid, making | turns, seconds }
setInterval(() => {
  for (const [k, e] of kept) if (!e.making && Date.now() - e.at > KEEP_MS) kept.delete(k);
}, 5 * 60_000).unref();

/** GET at Cueito; null when there is no answer this time. */
async function look(path) {
  try {
    const res = await fetch(`${cueitoUrl()}${path}`, { headers: headers(), signal: AbortSignal.timeout(30_000) });
    if (res.ok) return await res.json();
    console.error(`speakers: Cueito ${path} answered ${res.status}`);
  } catch (err) {
    console.error('speakers: Cueito', path, err.name, err.message);
  }
  return null;
}
const drop = (id) => fetch(`${cueitoUrl()}/audio/jobs/${id}`, { method: 'DELETE', headers: headers(), signal: AbortSignal.timeout(10_000) }).catch(() => {});

async function listen(file, type, count, allowed, report) {
  const body = await askCueito('/audio/jobs', () => {
    const form = new FormData();
    form.append('file', new Blob([file], { type }), `speech.${ENDINGS[type]}`);
    form.append('model', defaultSpeechModel());
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('diarization', 'true');
    if (count) for (const k of ['min_speakers', 'max_speakers']) form.append(k, String(count));
    return { headers: headers(), body: form };
  }, { words: WORDS });
  let job = JSON.parse(body.toString('utf8'));
  const id = encodeURIComponent(job.id), seconds = Number(job.duration_seconds) || 0;
  try {
    allowed(seconds); // their measure of the length, not what the browser said
  } catch (err) {
    await drop(id);
    throw err;
  }
  const until = Date.now() + MOST_MS;
  for (let missed = 0; !['completed', 'failed', 'cancelled'].includes(job.status);) {
    if (Date.now() > until || missed > 15) {
      await drop(id);
      throw new HttpError(504, WORDS.late);
    }
    await new Promise((r) => setTimeout(r, every));
    const next = await look(`/audio/jobs/${id}`);
    missed = next ? 0 : missed + 1;
    if (next) job = next;
    report?.(0.1 + 0.85 * ((Number(job.progress) || 0) / 100), 'Listening to who speaks');
  }
  if (job.status !== 'completed') {
    console.error('speakers: Cueito could not do it:', JSON.stringify(job.error)?.slice(0, 300));
    throw new HttpError(422, FAILED);
  }
  const r = (await look(`/audio/jobs/${id}/result?response_format=verbose_json`)) || (await look(`/audio/jobs/${id}/result?response_format=verbose_json`));
  if (!r) throw new HttpError(503, WORDS.away);
  const words = r.words?.length ? r.words : (r.segments || []).flatMap((s) => (s.words?.length ? s.words : [s]).map((w) => ({ ...w, speaker: w.speaker || s.speaker })));
  const turns = turnsOf(words.filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end))).map((t) => ({ start: Math.round(t.start * 1000) / 1000, end: Math.round(t.end * 1000) / 1000, speaker: String(t.speaker).slice(0, 20) }));
  if (!turns.length) throw new HttpError(422, 'Nobody speaks in this recording. No credits were taken.');
  return { turns, seconds: seconds || turns.at(-1).end };
}

/**
 * file: the sound as a Buffer. count: how many people speak, when the user knows. Resolves to
 * { turns: [{ start, end, speaker: 'spk_1' }], seconds, credits: what this call took }.
 */
export async function findSpeakers(user, file, { type, count, title = null, report } = {}) {
  if (!cueitoKey()) {
    console.error('speakers: CUEITO_API_KEY is not set in server/.env');
    throw new HttpError(503, WORDS.away);
  }
  if (!Buffer.isBuffer(file) || file.length < 100) throw badRequest('There is no sound');
  if (!SPEAKER_TYPES.includes(type)) throw badRequest('Send the sound as OGG, M4A, MP3 or WAV');
  if (file.length > SPEAKER_MAX_BYTES) throw badRequest('This recording is too long to find its speakers');
  const n = count === undefined || count === null || count === '' ? undefined : Number(count);
  if (n !== undefined && !(Number.isInteger(n) && n >= 1 && n <= MAX_SPEAKERS)) throw badRequest(`Speakers: 1 to ${MAX_SPEAKERS}`);
  const key = `${user.id}:${n || ''}:${crypto.createHash('sha256').update(file).digest('hex')}`;
  let e = kept.get(key);
  if (!e) {
    const { role } = (await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })) || {};
    const { remaining } = role === 'admin' ? { remaining: Infinity } : await assertCanProcess(user.id);
    e = kept.get(key); // the same may have been sent meanwhile
    if (!e) {
      e = { userId: user.id, at: Date.now(), need: 0, paid: false };
      kept.set(key, e);
      const allowed = (seconds) => {
        if (seconds > SPEAKER_MAX_SECONDS) throw badRequest(`Speaker labels work on recordings of up to ${SPEAKER_MAX_SECONDS / 60} minutes`);
        const others = [...kept.values()].reduce((sum, x) => sum + (x !== e && x.userId === user.id && !x.paid ? x.need : 0), 0);
        e.need = speakerCredits(seconds);
        if (e.need > remaining - others + 1e-9) throw new HttpError(402, `Finding the speakers needs ${creditsInWords(e.need)} and you have ${Math.max(0, Math.floor(remaining - others))} left. Get more credits on the Billing page.`, { code: 'CREDITS' });
      };
      e.making = turn(() => listen(file, type, n, allowed, report)).then(
        (r) => Object.assign(e, r, { making: null, at: Date.now() }),
        (err) => { kept.delete(key); throw err; },
      );
    }
  }
  if (e.making) await e.making;
  const out = { turns: e.turns, seconds: e.seconds };
  if (e.paid) return { ...out, credits: 0 };
  e.paid = true; // first, so two calls at once can't both pay
  const credits = speakerCredits(e.seconds);
  try {
    await charge(user.id, credits, { title, kind: 'speakers' });
  } catch (err) {
    e.paid = false;
    throw err;
  }
  return { ...out, credits };
}
