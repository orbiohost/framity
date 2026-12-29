// Projects as the screens call them: a campaign, client or series with many videos in it. (In the code
// "project" has always meant one video.) The server's side is server/api/src/routes/campaigns.js.
import { api } from '@/lib/api';
import { dashboardApi } from '@/features/dashboard/api';
import { aiApi } from '@/features/ai-editor/api';
import { db } from '@/features/studio/db';
import { deleteRemote, syncAll } from '@/features/studio/sync';

const at = (id, rest = '') => `/api/campaigns/${encodeURIComponent(id)}${rest}`;
const send = (path, method, body) => api(path, { method, body: body || {} });

export const campaignsApi = {
  /** { campaigns, where: { 's_<studio id>' | 'c_<caption project id>': campaign id } } */
  list: () => api('/api/campaigns'),
  /** { campaign, videos, styles, credits } */
  get: (id) => api(at(id)),
  create: (body) => send('/api/campaigns', 'POST', body).then((d) => d.campaign),
  update: (id, body) => send(at(id), 'PATCH', body).then((d) => d.campaign),
  remove: (id) => api(at(id), { method: 'DELETE' }),
  newVideo: (id, body) => send(at(id, '/videos'), 'POST', body).then((d) => d.id),
  folder: (id) => send(at(id, '/folder'), 'POST').then((d) => d.folderId),
  saveStyle: (id, body) => send(at(id, '/styles'), 'POST', body).then((d) => d.style),
  updateStyle: (id, styleId, body) => send(at(id, `/styles/${styleId}`), 'PATCH', body).then((d) => d.style),
  deleteStyle: (id, styleId) => api(at(id, `/styles/${styleId}`), { method: 'DELETE' }),
  /** videos: [{ kind: 'studio' | 'captions' | 'ai', id }]; to: a campaign id, or null for none. */
  async move(to, videos) {
    const body = { to, videos: videos.map(({ kind, id }) => ({ kind, id })) };
    try {
      return await send('/api/campaigns/move', 'POST', body);
    } catch (e) {
      if (e.status !== 404 || !videos.some((v) => v.kind === 'studio')) throw e;
      await syncAll(); // made on this device a moment ago: the account gets it first
      return send('/api/campaigns/move', 'POST', body);
    }
  },
};

/** Deletes one video of a project, wherever it lives. */
export async function deleteVideo({ kind, id }) {
  if (kind === 'captions') return dashboardApi.deleteProject(id);
  if (kind === 'ai') return aiApi.remove(id);
  await deleteRemote(id);
  return db.deleteProject(id).catch(() => {});
}

export const KINDS = [['ads', 'Ad campaign'], ['reels', 'Reels and shorts'], ['launch', 'Launch'], ['client', 'Client work'], ['other', 'Something else']];
export const kindName = (id) => KINDS.find(([k]) => k === id)?.[1] || 'Project';
/** The AI Editor for a new video of a project. style: a style's id, 'none' for a new look, or nothing for its usual one. */
export const aiVideoHref = (id, style) => `/ai-editor?project=${encodeURIComponent(id)}${style ? `&style=${encodeURIComponent(style)}` : ''}`;
export const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
