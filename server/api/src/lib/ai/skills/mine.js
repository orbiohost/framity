// The skills users make for themselves (UserSkill), and which skills go along with a request: what the user
// chose, what belongs to the project, their own that fit, then the library. A skill is advice as text: it can't
// give anybody a tool, and it is only ever read for the user it belongs to.
import { SKILL_LIMITS, skillTokens } from '@framity/shared/studio/aiSkills';
import { prisma } from '../../../db.js';
import { badRequest, notFound } from '../../errors.js';
import { AiBusy } from '../gemini.js';
import { askLune, hasLune } from '../lune.js';
import { pickSkills } from './pick.js';
import { skillsFor } from './store.js';

export const MAX_OWN = 30;
export const ORIGINS = ['own', 'video', 'library', 'file', 'app'];
const line = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const long = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
/** As much as fits, ending with a whole sentence or line. */
function within(text, tokens) {
  if (skillTokens(text) <= tokens) return text;
  let out = '';
  for (const part of String(text).split(/(?<=[.!?।]\s|\n)/)) { if (skillTokens(out + part) > tokens) break; out += part; }
  return (out || String(text).slice(0, tokens * 1.5)).trim();
}

export function cleanOwn(v = {}) {
  const text = long(v.text, 12_000), out = {
    name: line(v.name, 60), about: line(v.about, 200), text, lite: long(v.lite, 4000), plan: long(v.plan, 4000),
    words: [...new Set((Array.isArray(v.words) ? v.words : String(v.words || '').split(/[,\n]/)).map((w) => line(w, 60).toLowerCase()).filter((w) => w.replace(/^-/, '').length >= (/[a-z]/.test(w) ? 3 : 2)))].slice(0, 40),
  };
  if (out.name.length < 2) throw badRequest('Give the skill a name');
  if (text.length < 10) throw badRequest('Write what the AI should do');
  const size = skillTokens(text);
  if (size > SKILL_LIMITS.text) throw badRequest(`This is ${Math.round((size / SKILL_LIMITS.text) * 100 - 100) || 1}% too long. Keep the most important rules`);
  return { ...out, lite: within(out.lite || text, SKILL_LIMITS.lite), plan: within(out.plan || text, SKILL_LIMITS.plan) };
}

export const readOwn = (r) => ({ id: r.id, name: r.name, about: r.about, words: r.words || [], text: r.text, enabled: r.enabled, origin: r.origin, used: r.used || 0, updatedAt: r.updatedAt });
const asSkill = (r) => ({ id: r.id, type: 'skill', name: r.name, about: r.about, category: 'mine', words: r.words || [], text: r.text, lite: r.lite || r.text, plan: r.plan || r.text, liteTools: [], recipe: null, on: ['high', 'lite', 'editor', 'apps'], mine: true });

const own = async (userId, id) => {
  const row = await prisma.userSkill.findFirst({ where: { id: String(id), userId } });
  if (!row) throw notFound('That skill was not found');
  return row;
};
export const listOwn = async (userId) => (await prisma.userSkill.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } })).map(readOwn);
export async function createOwn(userId, v) {
  const data = cleanOwn(v);
  if ((await prisma.userSkill.count({ where: { userId } })) >= MAX_OWN) throw badRequest(`You have ${MAX_OWN} skills already. Delete one first`);
  return readOwn(await prisma.userSkill.create({ data: { enabled: true, used: 0, ...data, origin: ORIGINS.includes(v.origin) ? v.origin : 'own', userId } }));
}
export async function updateOwn(userId, id, v) {
  const row = await own(userId, id), text = ['name', 'about', 'words', 'text'].some((k) => v[k] !== undefined);
  // (the short forms belong to the text they were made from)
  const data = text ? cleanOwn({ ...readOwn(row), lite: v.text === undefined || v.text === row.text ? row.lite : '', plan: v.text === undefined || v.text === row.text ? row.plan : '', ...v }) : {};
  if (v.enabled !== undefined) data.enabled = v.enabled === true;
  return readOwn(await prisma.userSkill.update({ where: { id: row.id }, data }));
}
export async function deleteOwn(userId, id) {
  const row = await own(userId, id);
  await prisma.userSkill.delete({ where: { id: row.id } });
  const at = await prisma.campaign.findMany({ where: { userId, skillIds: { has: row.id } } });
  for (const c of at) await prisma.campaign.update({ where: { id: c.id }, data: { skillIds: c.skillIds.filter((x) => x !== row.id) } });
}

/** The user's own that are switched on. When they can't be read a request goes on without them. */
async function mineOf(userId) {
  if (!userId) return [];
  try {
    return (await prisma.userSkill.findMany({ where: { userId, enabled: true } })).map(asSkill);
  } catch (err) {
    console.warn('ai: own skills not read', err.message);
    return [];
  }
}
export const mineFor = mineOf;
/** For the page: what goes along, and why. */
export const usedOf = (skills) => skills.map((s) => ({ id: s.id, name: s.name, why: s.why || (s.mine ? 'mine' : 'library') }));

/** Counts a use, for the page. */
export const countUse = (skills) => Promise.allSettled(skills.filter((s) => s.mine).map((s) => prisma.userSkill.update({ where: { id: s.id }, data: { used: { increment: 1 }, usedAt: new Date() } })));

/**
 * The skills for a request, best first, each with `why`: 'chosen' | 'project' | 'mine' | 'library'.
 * use: ids the user chose; off: ids they took away; campaign: { skillIds }. (words in quotes are for the screen)
 */
export async function chooseSkills({ userId, text = '', place, most = 2, use = [], off = [], campaign = null }) {
  const [mine, library] = await Promise.all([mineOf(userId), skillsFor(place)]), all = new Map([...library, ...mine].map((s) => [s.id, s]));
  const said = String(text).replace(/["“][^"”]*["”]/g, ' '), out = [], cap = most + 1; // (their own never push out the one of the library that fits)
  const add = (list, why) => { for (const s of list) if (s && s.type === 'skill' && out.length < cap && !off.includes(s.id) && !out.some((o) => o.id === s.id)) out.push({ ...s, why }); };
  add(use.map((id) => all.get(id)), 'chosen');
  add((campaign?.skillIds || []).map((id) => all.get(id)), 'project');
  add(pickSkills(mine, said, most).map((f) => f.skill), 'mine');
  // (a direction, a job or a guide of the library can be picked by its words too)
  for (const { skill } of pickSkills(library.filter((s) => !off.includes(s.id)), said, most)) if (out.length < cap && !out.some((o) => o.id === skill.id)) out.push({ ...skill, why: 'library' });
  // "make it go viral", "accha banao": no words of a skill, but what they want is a better opening and better movement
  if (VAGUE.test(said) && !out.some((s) => s.why === 'library')) add(['hook', 'smooth-motion'].map((id) => library.find((s) => s.id === id)), 'library');
  return out;
}
const VAGUE = /\b(viral|engag\w+|better|improve|attractive|professional|catchy|boring|eye-?catching|accha|acha|achha|behtar|badhiya|mast|zabardast)\b|वायरल|बेहतर|अच्छ|बढ़िया/i;

/** By what a request means: Lune reads the names and chooses. [] when it is away: a skill is a help, not a need. */
export async function skillsByMeaning(all, text, { job, most = 1, patience = 4000, timeout = 12_000 } = {}) {
  if (!hasLune() || text.trim().length < 8 || !all.length) return [];
  try {
    const { json } = await askLune({
      job, spare: true, maxTokens: 120, timeout, patience, schema: { type: 'object', additionalProperties: false, required: ['numbers'], properties: { numbers: { type: 'array', items: { type: 'integer' }, maxItems: 3 } } },
      system: 'You choose what knowledge helps with a request to a video editor. Give the numbers of the entries that help most, best first, at most three. An entry for one kind of video (a sale, a festival, a year in review) only when the request is exactly that. None fits: an empty list.',
      input: [{ type: 'text', text: `The request: ${text.slice(0, 1500)}\n\n${all.map((s, i) => `${i + 1}. ${s.name}: ${s.about}`).join('\n')}` }],
    });
    return [...new Set((Array.isArray(json.numbers) ? json.numbers : []).map((n) => all[n - 1]).filter(Boolean))].slice(0, most);
  } catch (err) {
    if (!(err instanceof AiBusy)) console.warn('ai: skills not chosen by meaning', err.message);
    return [];
  }
}

/** What somebody wrote in their own words, as a skill they can look over: { name, about, words, text }. Without Lune: as it is. */
export async function shapeSkill(raw, { job } = {}) {
  const text = long(raw, 8000), plain = { name: line(text.split(/[.\n]/)[0].replace(/^#+\s*/, ''), 50), about: '', words: [], text: within(text, SKILL_LIMITS.text) };
  if (text.length < 10) throw badRequest('Write a little more: what should the AI do?');
  if (!hasLune()) return plain;
  const S = (description) => ({ type: 'string', description });
  try {
    const { json } = await askLune({
      job, maxTokens: 1400, timeout: 40_000, patience: 8000, temperature: 0.2,
      schema: { type: 'object', additionalProperties: false, required: ['name', 'about', 'words', 'rules'], properties: { name: S('2 to 5 words'), about: S('What it is good for, one short sentence'), words: { type: 'array', maxItems: 14, items: { type: 'string' }, description: 'Phrases of 1 to 3 words a person would write when they want this, in English, Hinglish and the language of the text' }, rules: { type: 'array', maxItems: 12, items: { type: 'string' }, description: 'Each one short, exact instruction. Numbers, colours, fonts and order kept as they are' } } },
      system: 'Somebody describes how they like their videos edited. Write it as a skill: a short list of instructions for a video editor. Keep all they say, add nothing of your own, leave out chat. Facts of one single video (a price, a date, a name) stay out, unless they say it is always so. Write in the language of the text.',
      input: [{ type: 'text', text }],
    });
    const rules = (json.rules || []).map((r) => line(r, 400).replace(/^[-•\d.)\s]+/, '')).filter(Boolean);
    return rules.length ? { name: line(json.name, 60) || plain.name, about: line(json.about, 200), words: (json.words || []).map((w) => line(w, 60).toLowerCase()).filter((w) => w.length > 2).slice(0, 14), text: within(rules.map((r) => `- ${r}`).join('\n'), SKILL_LIMITS.text) } : plain;
  } catch (err) {
    if (!(err instanceof AiBusy)) console.warn('ai: skill not shaped', err.message);
    return plain;
  }
}
