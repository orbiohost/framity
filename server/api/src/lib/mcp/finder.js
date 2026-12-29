// find_tools: from a goal in the user's words to the tools that do it. Plain word matching over what
// about.js says of each tool: no model, no network, the same answer every time.
import { ABOUT } from './about.js';
import { JOBS } from './guides.js';

const STOP = new Set('a an and the to of in on at for with my me i it is are this that some can you please want need how do does make add put get have be as so then when from into by or all more very like would could should will video clip project framity ko ka ki ke mein me hai karo kar do lagao lagado lagana laga daalo daal dalo dal chahiye mera meri mere thoda kuch isme fit fits suit suits something someone'.split(' '));
/** Hinglish words for what to do, as the English ones the tools are described with. */
const SAME = { hatao: 'remove', hatana: 'remove', hata: 'remove', nikalo: 'remove', kato: 'cut', kaato: 'cut', gaana: 'song', gana: 'song', gaane: 'song', geet: 'song', sangeet: 'music', awaz: 'voice', aawaz: 'voice', awaaz: 'voice', silent: 'silence', badlo: 'change', ghumao: 'spin', bada: 'bigger', chota: 'smaller', bolo: 'speak', likho: 'write' };
/** What a request is about, in one word, and the tools that are made for it: a rare word next to it must not win. */
const MAIN = {
  music: ['add_music', 'add_ai_music'], song: ['add_ai_music', 'add_music'], sing: ['add_ai_music'], lyric: ['add_ai_music'], subtitl: ['make_captions'], caption: ['make_captions', 'update_captions'], title: ['add_text'],
  viral: ['review_video'], engaging: ['review_video'], better: ['review_video'], improve: ['review_video'], professional: ['review_video'], good: ['review_video'], animation: ['animate_clips'], 'बेहतर': ['review_video'], 'वायरल': ['review_video'],
  silence: ['remove_silence'], voiceover: ['add_voiceover'], logo: ['apply_brand_kit'], brand: ['apply_brand_kit'],
};
const ABOUT_IT = 9; // points for them
/** "zooming" and "zooms" are "zoom": enough for short lists of words. */
export const stem = (w) => {
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3).replace(/(.)\1$/, '$1');
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w.length > 4 && w.endsWith('e') ? w.slice(0, -1) : w;
};
export const wordsOf = (s) => (String(s).toLowerCase().replace(/voice[- ]over/g, 'voiceover').replace(/colou?r/g, 'color').replace(/b-roll/g, 'broll').match(/[\p{L}\p{M}\p{N}]+/gu) || []);
const keysOf = (s) => wordsOf(s).filter((w) => !STOP.has(w)).map((w) => stem(SAME[w] || w));
const MAIN_BY_STEM = new Map(Object.entries(MAIN).map(([w, t]) => [stem(w), t]));

const WEIGHTS = [['name', 4], ['for', 4], ['also', 3], ['title', 2], ['does', 1]];

function indexOf(tools) {
  const rows = tools.map((t) => {
    const a = ABOUT[t.name] || {};
    const text = { name: t.name.replace(/_/g, ' '), for: a.for || '', also: a.also || '', title: t.title || '', does: String(t.plain ?? t.description).slice(0, 500) };
    const words = new Map();
    for (const [field, weight] of WEIGHTS) for (const w of new Set(keysOf(text[field]))) words.set(w, Math.max(words.get(w) || 0, weight));
    return { tool: t, words, pairs: ` ${keysOf(`${a.for} . ${a.also} . ${text.name}`).join(' ')} ` };
  });
  const seen = new Map();
  for (const r of rows) for (const w of r.words.keys()) seen.set(w, (seen.get(w) || 0) + 1);
  return { rows, rare: (w) => Math.log(1 + rows.length / (seen.get(w) || rows.length)) };
}

const cache = new WeakMap();
/** The best tools for a goal, best first: [{ tool, score }]. first: names that come before all others (what a fitting skill uses). */
export function searchTools(tools, goal, limit = 6, first = []) {
  if (!cache.has(tools)) cache.set(tools, indexOf(tools));
  const { rows, rare } = cache.get(tools);
  const list = keysOf(goal), keys = [...new Set(list)], meant = new Set(keys.flatMap((k) => MAIN_BY_STEM.get(k) || []));
  const found = rows.map(({ tool, words, pairs }) => {
    let score = 0;
    for (const k of keys) {
      const whole = words.get(k);
      if (whole) score += whole * rare(k);
      else if (k.length > 3) {
        const near = [...words].find(([w, weight]) => weight > 1 && w.length > 3 && (w.startsWith(k) || k.startsWith(w)));
        if (near) score += near[1] * 0.5 * rare(near[0]);
      }
    }
    // words that belong together ("slow motion", "lower third") count more
    for (let i = 1; i < list.length; i++) if (pairs.includes(` ${list[i - 1]} ${list[i]} `)) score += 5;
    if (meant.has(tool.name)) score += ABOUT_IT;
    if (first.includes(tool.name)) score += 100 - first.indexOf(tool.name);
    return { tool, score };
  });
  return found.filter((f) => f.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** (Kept for the check: find_tools uses the skills, which hold these jobs too.) The job whose words fit the goal best, or null. */
export function jobFor(goal) {
  const text = ` ${wordsOf(goal).join(' ')} `;
  let best = null, most = 0;
  for (const job of JOBS) {
    const n = job.words.reduce((sum, w) => sum + (text.includes(` ${wordsOf(w).join(' ')} `) ? wordsOf(w).length : 0), 0);
    if (n > most) [best, most] = [job, n];
  }
  return best;
}
