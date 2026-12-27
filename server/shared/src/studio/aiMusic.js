// "AI music" (Cueito Kyoku): a new track from a description, with or without singing. The music the app
// calculates by itself (catalog.js MUSIC) stays free; this one uses credits.

/** Ready descriptions: [id, name, what it sounds like]. The ids are Cueito's words. */
export const AI_MUSIC_STYLES = [
  ['upbeat', 'Upbeat', 'happy pop with claps and a bouncy bass'], ['saas', 'App or software', 'clean, light electronic beat for a product demo'], ['cinematic', 'Cinematic', 'orchestra that builds up: strings, brass, drums'],
  ['corporate', 'Corporate', 'confident guitar, piano and strings'], ['lofi', 'Lo-fi', 'relaxed hip hop beat with electric piano'], ['ambient', 'Ambient', 'slow pads and soft piano, no drums'],
  ['festive', 'Indian festive', 'dhol, tabla, shehnai and flute'], ['podcast', 'Podcast intro', 'short and catchy, funky bass guitar'],
];
export const AI_MUSIC_IDS = AI_MUSIC_STYLES.map(([id]) => id);

/** What it can sing in. Hinglish is sung as Hindi. */
export const LYRICS_LANGUAGES = [
  ['hi', 'Hindi, Hinglish'], ['en', 'English'], ['pa', 'Punjabi'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ur', 'Urdu'], ['ne', 'Nepali'], ['es', 'Spanish'], ['fr', 'French'],
  ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'], ['ja', 'Japanese'], ['ko', 'Korean'], ['zh', 'Chinese'], ['ar', 'Arabic'],
];

export const AI_MUSIC_SECONDS = { min: 10, max: 180 };
export const AI_MUSIC_BPM = { min: 40, max: 220 };
export const MAX_MUSIC_WORDS = 500; // characters of the description
export const MAX_LYRICS = 3000;
export const MAX_MUSIC_SEED = 2147483647;

/** Cueito asks $0.04 a minute, about 20 paise for 3 seconds: what a credit may cost us (billing.js). */
export const MUSIC_SECONDS_PER_CREDIT = 3;
/** Seconds as Cueito makes them: whole ones, at least ten. A shorter clip shows only the start of its track. */
export const musicSeconds = (seconds) => Math.min(AI_MUSIC_SECONDS.max, Math.max(AI_MUSIC_SECONDS.min, Math.ceil((Number(seconds) || 0) - 1e-6)));
export const musicCredits = (seconds) => Math.ceil(musicSeconds(seconds) / MUSIC_SECONDS_PER_CREDIT);
