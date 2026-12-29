// The skills of a user, next to those Framity has: how they want their videos edited (lib/ai/skills/mine.js).
//   GET    /api/skills                { mine, library }
//   GET    /api/skills/library/:id    the text of one, to look at or to make an own one from it
//   POST   /api/skills                { name, about, words, text, origin }; PATCH, DELETE /:id
//   POST   /api/skills/shape          { text } | { projectId } -> a draft to look over. Nothing is saved
//   POST   /api/skills/pick           { text, place, campaignId | projectId, use, off } -> what would go along
import { Router } from 'express';
import { campaignFor, campaignOf } from '../lib/campaigns.js';
import { styleForEditor, styleOfDoc } from '../lib/campaignStyle.js';
import { MAX_OWN, chooseSkills, createOwn, deleteOwn, listOwn, shapeSkill, updateOwn, usedOf } from '../lib/ai/skills/mine.js';
import { readSkillFile } from '../lib/ai/skills/libraries.js';
import { skillsFor } from '../lib/ai/skills/store.js';
import { badRequest, notFound } from '../lib/errors.js';
import { rateLimit } from '../lib/rate-limit.js';
import { cleanId, loadProject } from '../lib/studioProjects.js';

const router = Router();
const perUser = (name, limit) => rateLimit({ name: `skills-${name}`, limit, windowMs: 3600_000, keyFn: (req) => req.user.id });
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const ids = (v) => (Array.isArray(v) ? v : []).slice(0, 10).map((x) => str(x, 80)).filter(Boolean);

/** Every published skill a user can have a use for, wherever it works. */
async function library() {
  const all = new Map();
  for (const place of ['high', 'lite', 'editor', 'apps']) for (const s of await skillsFor(place)) if (s.type === 'skill') all.set(s.id, { ...all.get(s.id), ...s, places: [...(all.get(s.id)?.places || []), place] });
  return [...all.values()];
}

router.get('/', async (req, res) => {
  const [mine, all] = await Promise.all([listOwn(req.user.id), library()]);
  res.json({ mine, most: MAX_OWN, library: all.map((s) => ({ id: s.id, name: s.name, about: s.about, category: s.category, words: (s.words || []).filter((w) => !w.startsWith('-')).join(' '), places: s.places, ready: !!s.recipe })) });
});
router.get('/library/:id', async (req, res) => {
  const s = (await library()).find((x) => x.id === req.params.id);
  if (!s) throw notFound('That skill was not found');
  res.json({ skill: { id: s.id, name: s.name, about: s.about, words: (s.words || []).filter((w) => !w.startsWith('-')).slice(0, 20), text: s.text || s.lite || s.plan || '' } });
});

router.post('/shape', perUser('shape', 40), async (req, res) => {
  const b = req.body || {};
  if (b.projectId) {
    // from a video: what can be measured in it. No AI
    const { doc } = await loadProject(req.user.id, cleanId(b.projectId, 'project'));
    if (!doc?.clips?.length) throw badRequest('There is nothing in this video yet');
    const s = styleOfDoc(doc), name = `Like ${str(doc.name, 40) || 'my video'}`, rules = styleForEditor(name, s).split('\n').slice(1);
    if (!rules.length) throw badRequest('This video has no titles, colours or transitions to learn from yet');
    return res.json({ skill: { name, about: 'My usual look', words: ['my style', 'my usual style', 'mera style'], text: ['Edit in this look, unless asked for another one:', ...rules].join('\n') } });
  }
  const { meta, body } = readSkillFile(str(b.text, 40_000)), name = str(meta.name, 60);
  const skill = await shapeSkill(body, { job: { id: '', cost: 0 } });
  res.json({ skill: { ...skill, ...(name ? { name: name.replace(/[-_]+/g, ' ') } : {}), about: skill.about || str(meta.description, 200) } });
});

router.post('/pick', perUser('pick', 2000), async (req, res) => {
  const b = req.body || {}, place = ['high', 'lite', 'editor', 'apps'].includes(b.place) ? b.place : 'editor';
  const campaign = b.campaignId ? await campaignFor(req.user.id, b.campaignId) : b.projectId ? await campaignOf(req.user.id, cleanId(b.projectId, 'project')) : null;
  const skills = await chooseSkills({ userId: req.user.id, text: `${str(b.text, 2000)} ${campaign?.brief || ''}`, place, most: place === 'lite' ? 1 : 2, use: ids(b.use), off: ids(b.off), campaign });
  res.json({ skills: usedOf(skills) });
});

router.post('/', perUser('save', 120), async (req, res) => res.status(201).json({ skill: await createOwn(req.user.id, req.body || {}) }));
router.patch('/:id', perUser('save', 240), async (req, res) => res.json({ skill: await updateOwn(req.user.id, req.params.id, req.body || {}) }));
router.delete('/:id', async (req, res) => { await deleteOwn(req.user.id, req.params.id); res.json({ ok: true }); });

export default router;
