// The Website panel in the Studio: public websites, opened on the server (lib/website.js).
//
//   GET  /api/browse            is it on
//   POST /api/browse/open       { url, size }           -> a view: { url, title, width, height, screen, image (JPEG, base64) }
//   POST /api/browse/do         { action, x, y, size }  click | back | forward | reload | size -> a view
//   POST /api/browse/capture    { what, y, area }       screen | page | area -> the picture itself
//   POST /api/browse/close
import { Router } from 'express';
import { rateLimit } from '../lib/rate-limit.js';
import { browse, hasWebsites, siteUrl } from '../lib/website.js';

const router = Router();
router.use(rateLimit({ name: 'browse', limit: 60, windowMs: 60_000, keyFn: (req) => req.user.id }));

const owner = (req) => `${req.user.id}:panel`;
const size = (v) => (v === 'phone' ? 'phone' : 'computer');
const number = (v) => (Number.isFinite(v) ? v : 0);

router.get('/', (_req, res) => res.json({ on: hasWebsites() }));
router.post('/open', async (req, res) => res.json(await browse(req.user, '/open', { owner: owner(req), url: siteUrl(req.body?.url), size: size(req.body?.size) })));
router.post('/do', async (req, res) => {
  const { action, x, y } = req.body || {};
  res.json(await browse(req.user, '/do', { owner: owner(req), action: String(action).slice(0, 20), x: number(x), y: number(y), size: size(req.body?.size) }));
});
router.post('/capture', async (req, res) => {
  const { what, y, area } = req.body || {};
  const got = await browse(req.user, '/capture', { owner: owner(req), what: ['page', 'area'].includes(what) ? what : 'screen', y: number(y), area: { x: number(area?.x), y: number(area?.y), width: number(area?.width), height: number(area?.height) } });
  res.type(got.type === 'image/png' ? 'png' : 'jpeg').set('Cache-Control', 'no-store').send(Buffer.from(got.image, 'base64'));
});
router.post('/close', async (req, res) => {
  if (hasWebsites()) await browse(req.user, '/close', { owner: owner(req) }).catch(() => {});
  res.json({});
});

export default router;
