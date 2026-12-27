// AI music for assistants (../aiMusic.js). The server makes it, so the editor does not have to be open.
// The first track after a quiet time can take minutes: it goes on in the background (check_work).
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AI_MUSIC_BPM, AI_MUSIC_IDS, AI_MUSIC_SECONDS, AI_MUSIC_STYLES, LYRICS_LANGUAGES, MAX_LYRICS, MAX_MUSIC_SEED, MAX_MUSIC_WORDS } from '@framity/shared/studio/aiMusic';
import { projectDuration, uid } from '@framity/shared/studio/model';
import { assertLyricsApart, cleanMusic, hasAiMusic, makeMusic } from '../aiMusic.js';
import { HttpError, badRequest } from '../errors.js';
import { assertStorageFor, currentUsage } from '../plans.js';
import { hit } from '../rate-limit.js';
import { loadProject } from '../studioProjects.js';
import { P, clipOf, num, obj, projectId, round, str } from './helpers.js';
import { storeMany, withRoom } from './mediaTools.js';
import { startWork } from './serverWork.js';
import { LATEST, answerFor, placeSound, volumeOf } from './soundTools.js';
import { remake } from './voiceTools.js';

const PER_HOUR = 30;
const WAV_BYTES = 48000 * 2 * 2; // a second of it
const CAN_CHANGE = ['prompt', 'style', 'lyrics', 'language', 'bpm', 'seed'];
const nameOf = (spec) => (spec.lyrics ? 'AI song' : `AI music: ${(spec.prompt || AI_MUSIC_STYLES.find(([id]) => id === spec.style)[1]).replace(/\s+/g, ' ').slice(0, 40)}`);

export const AI_MUSIC_TOOLS = [{
  name: 'add_ai_music',
  title: 'Make music with AI',
  description: `A new, real-sounding track from a description, or a song that sings your lyrics: genre, mood, two to four instruments and what it is for ("warm acoustic guitar with soft piano, hopeful, for a travel video"). For what add_music (free, six simple styles) can't do: singing, Indian or other real instruments, an orchestra, a certain genre. It uses the user's credits (1 for every 3 seconds), so use it when they asked for AI music, a song or such a sound, or agreed to it. By default it covers the whole video, gets quieter by itself under speech and fades out. Can take a few minutes. With clip_id it makes that AI track again: give only what changes, or another seed for another version. Never name an artist or an existing song: describe the sound.`,
  scope: 'write',
  inputSchema: obj({
    ...P,
    prompt: { type: 'string', maxLength: MAX_MUSIC_WORDS, description: 'The music in plain English words' },
    style: { type: 'string', enum: AI_MUSIC_IDS, description: `A ready description, alone or with a prompt that adds to it: ${AI_MUSIC_STYLES.map(([id, , about]) => `${id} (${about})`).join(', ')}` },
    lyrics: { type: 'string', maxLength: MAX_LYRICS, description: 'The words to sing, with [Verse], [Chorus] or [Bridge] on lines of their own. Two short verses and a chorus fill a minute. Leave it out for music without singing' },
    language: { type: 'string', enum: LYRICS_LANGUAGES.map(([id]) => id), description: 'Of the lyrics. hi for Hindi and Hinglish' },
    bpm: { type: 'integer', minimum: AI_MUSIC_BPM.min, maximum: AI_MUSIC_BPM.max, description: 'The speed to aim for. The real beats: detect_beats' },
    start: { type: 'number', minimum: 0, description: 'Timeline seconds, default 0' }, duration: { type: 'number', minimum: 3, maximum: AI_MUSIC_SECONDS.max, description: `Seconds. Default: to the end of the video, at most ${AI_MUSIC_SECONDS.max}` },
    volume: { type: 'number', minimum: 0, maximum: 4, description: '1 = the right level for music (default)' }, seed: { type: 'integer', minimum: 0, maximum: MAX_MUSIC_SEED, description: 'Another number gives another version of the same music' },
    clip_id: { type: 'string', description: 'An AI track to make again. The clip keeps its place, volume and fades' },
  }, ['project_id']),
  run: async (user, a) => {
    const id = projectId(a), { doc: now, project } = await loadProject(user.id, id);
    let clipId = null, spec, place;
    if (a.clip_id !== undefined) {
      clipId = str(a.clip_id, 'clip_id', 80);
      const clip = clipOf(now, clipId), made = now.media.find((m) => m.id === clip.mediaId)?.made;
      if (made?.tool !== 'aimusic') throw badRequest('That clip is not AI music. Leave out clip_id to add a new track, and delete the old one if it should go');
      if ([...CAN_CHANGE, 'duration'].every((k) => a[k] === undefined)) throw badRequest('Say what should be different: prompt, style, lyrics, bpm, duration, or another seed');
      spec = cleanMusic({ ...Object.fromEntries(CAN_CHANGE.map((k) => [k, a[k] ?? made[k]])), seconds: a.duration === undefined ? made.seconds : num(a.duration, 'duration', { min: 3, max: AI_MUSIC_SECONDS.max }) });
    } else {
      const start = a.start === undefined ? 0 : num(a.start, 'start', { min: 0, max: LATEST }), left = projectDuration(now) - start;
      if (a.duration === undefined && left < 3) throw badRequest('There is nothing on the timeline to cover from there. Give duration (seconds)');
      const length = a.duration === undefined ? Math.min(AI_MUSIC_SECONDS.max, left) : num(a.duration, 'duration', { min: 3, max: AI_MUSIC_SECONDS.max });
      spec = cleanMusic({ ...a, seconds: length });
      place = { start, length, role: 'music', duck: true, volume: volumeOf(a), fade_in: spec.lyrics ? 0 : 0.5, fade_out: Math.min(2, length / 4) };
    }
    assertLyricsApart(spec);
    if (!hasAiMusic()) throw new HttpError(503, 'AI music is not available right now. add_music makes simple background music for free.');
    await assertStorageFor(user.id, (await currentUsage(user.id)).plan, spec.seconds * WAV_BYTES); // before it is made and paid for
    if (!hit(`mcp-ai-music:${user.id}`, PER_HOUR, 3600_000)) throw new HttpError(429, `At most ${PER_HOUR} AI tracks an hour. Try again later, or use add_music.`);
    const work = await startWork(user.id, id, (report) => withRoom(user.id, async (folder) => {
      report(0.05, 'Waking up the music');
      const { file: sound, credits } = await makeMusic(user, spec, { title: project.name, report });
      report(0.85, 'Adding it to the project');
      const file = path.join(folder, 'music.wav'), name = nameOf(spec);
      await writeFile(file, sound);
      const { out } = await storeMany(user, { id, files: [{ mediaId: uid('m_'), file, name, extra: { made: { tool: 'aimusic', ...spec }, name } }], place: (doc, [media]) => {
        if (clipId) return remake(doc, clipId, media);
        const clip = placeSound(doc, media, place);
        return { clip_id: clip.id, start: round(clip.start), duration: round(clip.duration) };
      } });
      return { ...out, credits_used: credits, next: 'Cuts on its beat: detect_beats with this clip_id. The user can hear it in the editor; another version: this tool with clip_id and another seed (uses credits again).' };
    }));
    return answerFor(work, id);
  },
}];
