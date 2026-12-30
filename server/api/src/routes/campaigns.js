// Projects as the screens call them: a campaign, client or series with many videos (lib/campaigns.js).
//   GET    /api/campaigns                    all, with their number of videos, and which video is where
//   POST   /api/campaigns                    { name, kind, brief, kitId, skillIds }
//   POST   /api/campaigns/move               { to: id | null, videos: [{ kind, id }] }
//   GET    /api/campaigns/:id                its videos, styles, brief and credits
//   PATCH  /api/campaigns/:id                { name, kind, brief, kitId, styleId, skillIds }
//   DELETE /api/campaigns/:id                the videos stay
//   POST   /api/campaigns/:id/videos         { name, aspect } a new empty video in it, in its colours
//   POST   /api/campaigns/:id/folder         the Storage folder of its shared files, made the first time
//   POST   /api/campaigns/:id/styles         { projectId | editId, name }; PATCH, DELETE /styles/:styleId
import { Router } from 'express';
import { ASPECTS, newProject } from '@framity/shared/studio/model';
import { prisma } from '../db.js';
import { createCampaign, campaignPage, deleteCampaign, deleteStyle, listCampaigns, moveVideos, ownCampaign, saveStyle, updateCampaign, updateStyle } from '../lib/campaigns.js';
import { rateLimit } from '../lib/rate-limit.js';
import { cleanFolderName } from '../lib/storage.js';
import { saveProject } from '../lib/studioProjects.js';

const router = Router();
const limit = rateLimit({ name: 'campaigns', limit: 600, windowMs: 3600_000, keyFn: (req) => req.user.id });

router.get('/', async (req, res) => res.json(await listCampaigns(req.user.id)));
router.post('/', limit, async (req, res) => res.status(201).json({ campaign: await createCampaign(req.user.id, req.body || {}) }));
router.post('/move', limit, async (req, res) => res.json(await moveVideos(req.user.id, req.body?.to || null, req.body?.videos)));
router.get('/:id', async (req, res) => res.json(await campaignPage(req.user.id, req.params.id)));
router.patch('/:id', limit, async (req, res) => res.json({ campaign: await updateCampaign(req.user.id, req.params.id, req.body || {}) }));
router.delete('/:id', limit, async (req, res) => { await deleteCampaign(req.user.id, req.params.id); res.json({ ok: true }); });

router.post('/:id/videos', limit, async (req, res) => {
  const c = await ownCampaign(req.user.id, req.params.id), { name, aspect } = req.body || {};
  const doc = newProject({ name: String(name || '').trim().slice(0, 200) || 'Untitled project', aspect: ASPECTS[aspect] ? aspect : '9:16', magnetic: false });
  await saveProject(req.user.id, doc.id, doc, { campaignId: c.id });
  res.status(201).json({ id: doc.id });
});

router.post('/:id/folder', limit, async (req, res) => {
  const c = await ownCampaign(req.user.id, req.params.id), userId = req.user.id;
  const have = c.folderId && (await prisma.folder.findFirst({ where: { id: c.folderId, userId } }));
  const folder = have || (await prisma.folder.create({ data: { userId, name: cleanFolderName(c.name), kind: 'custom', projectId: null, studioId: null, removedMediaIds: [] } }));
  if (!have) await updateCampaign(userId, c.id, { folderId: folder.id });
  res.json({ folderId: folder.id });
});

router.post('/:id/styles', limit, async (req, res) => res.status(201).json({ style: await saveStyle(req.user.id, req.params.id, req.body || {}) }));
router.patch('/:id/styles/:styleId', limit, async (req, res) => res.json({ style: await updateStyle(req.user.id, req.params.id, req.params.styleId, req.body || {}) }));
router.delete('/:id/styles/:styleId', limit, async (req, res) => { await deleteStyle(req.user.id, req.params.id, req.params.styleId); res.json({ ok: true }); });

export default router;
