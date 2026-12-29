// Campaigns: what the screens call a project, one ad campaign, client or series with many videos in it.
// (In the code "project" has always meant one video.) A video belongs to at most one, by its campaignId:
// Studio edits, caption projects and AI videos alike. Its brief, brand, style and skills go along with every
// new video. Nothing old had to be converted: without a campaignId a video is in no project.
import { prisma } from '../db.js';
import { cleanStyle, styleForEditor, styleOfDoc, styleOfEdit } from './campaignStyle.js';
import { HttpError, badRequest, notFound } from './errors.js';
import { SUMMARY_FIELDS, parseJson, summary } from './studioProjects.js';

export const CAMPAIGN_KINDS = ['ads', 'reels', 'launch', 'client', 'other'];
export const MAX_CAMPAIGNS = 200, MAX_STYLES = 20, MAX_SKILLS = 3; // (as many as go along with one request)
const BRIEF = { about: 1500, audience: 300, offer: 300, link: 500, language: 20, notes: 1000 };
const str = (v, max) => String(v ?? '').trim().slice(0, max);

export const cleanBrief = (b = {}) => Object.fromEntries(Object.entries(BRIEF).map(([k, max]) => [k, str(b?.[k], max)]).filter(([, v]) => v));
const NAMES = { about: 'What it is about', audience: 'Who it is for', offer: 'Offer', link: 'Link', language: 'Language', notes: 'Notes' };
export const briefText = (b = {}) => Object.entries(NAMES).filter(([k]) => b[k]).map(([k, name]) => `${name}: ${b[k]}`).join('\n');

const own = async (userId, id) => {
  const row = await prisma.campaign.findFirst({ where: { id: String(id || ''), userId } });
  if (!row) throw notFound('That project was not found');
  return row;
};
export const ownCampaign = own;

const read = (c) => ({ id: c.id, name: c.name, kind: c.kind, brief: parseJson(c.brief, {}), kitId: c.kitId || '', folderId: c.folderId || '', styleId: c.styleId || '', skillIds: c.skillIds || [], createdAt: c.createdAt, updatedAt: c.updatedAt });
export const readStyle = (s) => ({ id: s.id, name: s.name, ...cleanStyle(parseJson(s.data, {})) });

/** A brand kit or folder of somebody else is as good as none. */
async function cleanFields(userId, b) {
  const out = {};
  if (b.name !== undefined) { out.name = str(b.name, 80); if (!out.name) throw badRequest('Give the project a name'); }
  if (b.kind !== undefined) out.kind = CAMPAIGN_KINDS.includes(b.kind) ? b.kind : 'other';
  if (b.brief !== undefined) out.brief = JSON.stringify(cleanBrief(b.brief));
  if (b.kitId !== undefined) out.kitId = b.kitId && (await prisma.brandKit.findFirst({ where: { id: String(b.kitId), userId } })) ? String(b.kitId) : null;
  if (b.folderId !== undefined) out.folderId = b.folderId && (await prisma.folder.findFirst({ where: { id: String(b.folderId), userId } })) ? String(b.folderId) : null;
  if (b.skillIds !== undefined) out.skillIds = [...new Set((Array.isArray(b.skillIds) ? b.skillIds : []).map((x) => str(x, 80)).filter(Boolean))].slice(0, MAX_SKILLS);
  return out;
}

export async function createCampaign(userId, b) {
  if ((await prisma.campaign.count({ where: { userId } })) >= MAX_CAMPAIGNS) throw badRequest(`At most ${MAX_CAMPAIGNS} projects`);
  const data = await cleanFields(userId, { ...b, name: b.name ?? '' });
  return read(await prisma.campaign.create({ data: { kind: 'other', skillIds: [], ...data, userId } }));
}

export async function updateCampaign(userId, id, b) {
  await own(userId, id);
  const data = await cleanFields(userId, b);
  if (b.styleId !== undefined) data.styleId = b.styleId && (await prisma.campaignStyle.findFirst({ where: { id: String(b.styleId), userId, campaignId: String(id) } })) ? String(b.styleId) : null;
  return read(await prisma.campaign.update({ where: { id: String(id) }, data }));
}

const TABLES = { studio: 'studioProject', captions: 'project', ai: 'aiEdit' };

/** The videos stay (in no project), or go with it when the page has deleted them one by one before. */
export async function deleteCampaign(userId, id) {
  const { id: campaignId } = await own(userId, id);
  for (const t of Object.values(TABLES)) await prisma[t].updateMany({ where: { userId, campaignId }, data: { campaignId: null } });
  await prisma.campaignStyle.deleteMany({ where: { userId, campaignId } });
  await prisma.campaign.delete({ where: { id: campaignId } });
}

/**
 * Put videos into a campaign, or into none (id null). videos: [{ kind: 'studio' | 'captions' | 'ai', id }]; the
 * id of a Studio edit is the one the editor knows. An AI video and its Studio edit are one video: both move.
 */
export async function moveVideos(userId, id, videos) {
  const campaignId = id ? (await own(userId, id)).id : null, list = (Array.isArray(videos) ? videos : []).slice(0, 200);
  let moved = 0;
  for (const v of list) {
    const vid = str(v?.id, 80), data = { campaignId };
    if (!vid || !TABLES[v?.kind]) throw badRequest('Which video?');
    if (v.kind === 'captions') { moved += (await prisma.project.updateMany({ where: { userId, id: vid }, data })).count; continue; }
    const clientId = v.kind === 'studio' ? vid : (await prisma.aiEdit.findFirst({ where: { userId, id: vid } }))?.projectId;
    if (!clientId) continue;
    const a = await prisma.studioProject.updateMany({ where: { userId, clientId }, data }), e = await prisma.aiEdit.updateMany({ where: { userId, projectId: clientId }, data });
    moved += a.count || e.count ? 1 : 0;
  }
  if (campaignId && moved) await prisma.campaign.update({ where: { id: campaignId }, data: { updatedAt: new Date() } });
  if (list.length && !moved) throw notFound('The video is not in your account yet. Open it once so that it syncs, then try again');
  return { moved };
}

/** The campaign a new Studio edit belongs to: the one of the AI video or the caption project it began as. */
export async function campaignForNew(userId, clientId, capflowIds) {
  try {
    const ai = await prisma.aiEdit.findFirst({ where: { userId, projectId: clientId } });
    if (ai?.campaignId) return ai.campaignId;
    return capflowIds.length ? (await prisma.project.findMany({ where: { userId, id: { in: capflowIds } } })).find((p) => p.campaignId)?.campaignId || null : null;
  } catch (err) {
    console.warn('campaigns: not known for a new video', err.message);
    return null;
  }
}

const AI_FIELDS = { id: true, projectId: true, title: true, status: true, step: true, progress: true, note: true, error: true, credits: true, charged: true, input: true, createdAt: true, updatedAt: true, campaignId: true };
const modelOf = (e) => (e ? parseJson(e.input, {}).model || 'high' : null);

/** Everything about one, for its page. */
export async function campaignPage(userId, id) {
  const c = await own(userId, id), where = { userId, campaignId: c.id };
  const [studio, captions, ai, styles] = await Promise.all([
    prisma.studioProject.findMany({ where, select: SUMMARY_FIELDS, orderBy: { docUpdatedAt: 'desc' } }),
    prisma.project.findMany({ where, select: { id: true, title: true, status: true, duration: true, thumbnailPath: true, language: true, createdAt: true, updatedAt: true }, orderBy: { createdAt: 'desc' } }),
    prisma.aiEdit.findMany({ where: { ...where, hidden: false }, select: AI_FIELDS, orderBy: { createdAt: 'desc' } }),
    prisma.campaignStyle.findMany({ where, orderBy: { createdAt: 'desc' } }),
  ]);
  const byProject = new Map(ai.map((e) => [e.projectId, e])), have = new Set(studio.map((p) => p.clientId)), inStudio = new Set(studio.flatMap((p) => p.capflowIds || []));
  // the credits of the videos: AI videos by their price, the Assistant by what it took
  const asked = studio.length ? await prisma.aiRequest.findMany({ where: { userId, projectId: { in: studio.map((p) => p.clientId) } }, select: { projectId: true, credits: true } }) : [];
  const took = new Map();
  for (const r of asked) took.set(r.projectId, (took.get(r.projectId) || 0) + (r.credits || 0));
  const credits = (e, projectId) => Math.round(((e?.charged ? e.credits || 0 : 0) + (took.get(projectId) || 0)) * 10) / 10;
  const videos = [
    ...studio.map((p) => { const e = byProject.get(p.clientId), s = summary(p); return { kind: 'studio', id: s.id, title: s.name, thumb: s.thumb, aspect: s.settings?.aspect || '', updatedAt: s.updatedAt, model: modelOf(e), editId: e?.id || '', status: e && e.status !== 'ready' ? e.status : 'ready', credits: credits(e, p.clientId) }; }),
    ...ai.filter((e) => !have.has(e.projectId) && e.status !== 'draft').map((e) => ({ kind: 'ai', id: e.id, title: e.title || 'AI video', thumb: null, aspect: parseJson(e.input, {}).options?.shape || '', updatedAt: new Date(e.updatedAt).getTime(), model: modelOf(e), editId: e.id, status: e.status, note: e.note || '', error: e.error || '', credits: credits(e, e.projectId) })),
    ...captions.filter((p) => !inStudio.has(p.id)).map((p) => ({ kind: 'captions', id: p.id, title: p.title, thumb: p.thumbnailPath, aspect: '', updatedAt: new Date(p.updatedAt).getTime(), model: null, editId: '', status: p.status, duration: p.duration || 0, credits: 0 })),
  ].sort((a, b) => b.updatedAt - a.updatedAt);
  return { campaign: read(c), videos, styles: styles.map(readStyle), credits: Math.round(videos.reduce((n, v) => n + v.credits, 0) * 10) / 10 };
}

/** The list, newest work first, each with its styles, its number of videos and up to three pictures; and which video is where. */
export async function listCampaigns(userId) {
  const some = { where: { userId, campaignId: { not: null } } };
  const [rows, styles, studio, captions, ai] = await Promise.all([
    prisma.campaign.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
    prisma.campaignStyle.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.studioProject.findMany({ ...some, select: { clientId: true, campaignId: true, thumb: true, capflowIds: true, docUpdatedAt: true }, orderBy: { docUpdatedAt: 'desc' } }),
    prisma.project.findMany({ ...some, select: { id: true, campaignId: true, thumbnailPath: true } }),
    prisma.aiEdit.findMany({ where: { ...some.where, hidden: false }, select: { id: true, projectId: true, campaignId: true, status: true } }),
  ]);
  const have = new Set(studio.map((p) => p.clientId)), inStudio = new Set(studio.flatMap((p) => p.capflowIds || []));
  const where = { ...Object.fromEntries(captions.filter((p) => p.campaignId).map((p) => [`c_${p.id}`, p.campaignId])), ...Object.fromEntries(ai.filter((e) => e.campaignId).map((e) => [`s_${e.projectId}`, e.campaignId])), ...Object.fromEntries(studio.filter((p) => p.campaignId).map((p) => [`s_${p.clientId}`, p.campaignId])) };
  return {
    campaigns: rows.map((c) => {
      const s = studio.filter((p) => p.campaignId === c.id), k = captions.filter((p) => p.campaignId === c.id && !inStudio.has(p.id)), a = ai.filter((e) => e.campaignId === c.id && !have.has(e.projectId) && e.status !== 'draft');
      return { ...read(c), styles: styles.filter((x) => x.campaignId === c.id).map(readStyle).map(({ id, name, look, options }) => ({ id, name, colors: look.colors, options })), videos: s.length + k.length + a.length, thumbs: [...s.map((p) => p.thumb), ...k.map((p) => p.thumbnailPath)].filter(Boolean).slice(0, 3), working: a.some((e) => e.status === 'working') };
    }),
    where,
  };
}

// ---- styles ---

/** Keeps the look of a video as a style of its campaign, and makes it the one new videos get. from: { projectId } or { editId }; reuse: the one kept from it before will do. */
export async function saveStyle(userId, campaignId, { projectId, editId, name, reuse }) {
  const c = await own(userId, campaignId);
  if ((await prisma.campaignStyle.count({ where: { userId, campaignId: c.id } })) >= MAX_STYLES) throw badRequest(`At most ${MAX_STYLES} styles. Delete one first`);
  const row = await prisma.aiEdit.findFirst({ where: { userId, ...(editId ? { id: String(editId) } : { projectId: String(projectId || '') }) }, orderBy: { createdAt: 'desc' } });
  const edit = row && { plan: parseJson(row.plan), input: parseJson(row.input, {}), result: parseJson(row.result, {}) };
  const clientId = String(projectId || row?.projectId || ''), video = clientId && (await prisma.studioProject.findUnique({ where: { userId_clientId: { userId, clientId } } })), doc = video && parseJson(video.doc);
  if (!edit?.plan && !doc) throw notFound('That video was not found');
  if (!edit?.plan && !doc.clips.length) throw badRequest('There is nothing in this video yet');
  const data = edit?.plan ? styleOfEdit(edit, doc) : styleOfDoc(doc);
  const before = reuse && (await prisma.campaignStyle.findMany({ where: { userId, campaignId: c.id } })).find((s) => parseJson(s.data, {}).video === clientId);
  const style = before || await prisma.campaignStyle.create({ data: { userId, campaignId: c.id, name: str(name, 60) || str(video?.name || row?.title, 60) || 'First video', data: JSON.stringify({ ...data, video: clientId }) } });
  await prisma.campaign.update({ where: { id: c.id }, data: { styleId: style.id } });
  return readStyle(style);
}

export async function updateStyle(userId, campaignId, id, b) {
  const row = await prisma.campaignStyle.findFirst({ where: { id: String(id), userId, campaignId: String(campaignId) } });
  if (!row) throw notFound('That style was not found');
  const was = cleanStyle(parseJson(row.data, {})), look = { ...was.look, ...Object.fromEntries(['colors', 'font', 'art', 'motion'].filter((k) => b.look?.[k] !== undefined).map((k) => [k, b.look[k]])) };
  // what was measured in the first video no longer holds for what the user changed
  const facts = was.facts.filter((f) => !(b.look?.colors && /^- Colours/.test(f)) && !(b.look?.font && /^- Fonts/.test(f)));
  const data = cleanStyle({ ...was, look, facts, options: { ...was.options, ...b.options }, ...(b.tune !== undefined ? { tune: b.tune } : {}) });
  if (data.look.colors.length < 2) throw badRequest('A style needs at least two colours');
  return readStyle(await prisma.campaignStyle.update({ where: { id: row.id }, data: { data: JSON.stringify({ ...data, video: parseJson(row.data, {}).video }), ...(b.name !== undefined && str(b.name, 60) ? { name: str(b.name, 60) } : {}) } }));
}

export async function deleteStyle(userId, campaignId, id) {
  const { count } = await prisma.campaignStyle.deleteMany({ where: { id: String(id), userId, campaignId: String(campaignId) } });
  if (!count) throw notFound('That style was not found');
  const next = await prisma.campaignStyle.findFirst({ where: { userId, campaignId: String(campaignId) }, orderBy: { createdAt: 'desc' } });
  await prisma.campaign.updateMany({ where: { id: String(campaignId), userId, styleId: String(id) }, data: { styleId: next?.id || null } });
}

// ---- for those who make videos ---

/** What goes along with a new video: { id, name, brief, kitId, skillIds, style }, or null. styleId: another one than the usual, '' for none. */
export async function campaignFor(userId, id, styleId) {
  if (!id) return null;
  const c = read(await own(userId, id)), wanted = styleId === undefined ? c.styleId : styleId;
  const style = wanted ? await prisma.campaignStyle.findFirst({ where: { id: String(wanted), userId, campaignId: c.id } }) : null;
  return { id: c.id, name: c.name, brief: briefText(c.brief), language: c.brief.language || '', kitId: c.kitId, folderId: c.folderId, skillIds: c.skillIds, style: style ? readStyle(style) : null };
}

/** The campaign of a video that is being edited, or null. A hiccup here never stops the edit. */
export async function campaignOf(userId, clientId) {
  try {
    const row = await prisma.studioProject.findUnique({ where: { userId_clientId: { userId, clientId } }, select: { campaignId: true } });
    return row?.campaignId ? await campaignFor(userId, row.campaignId) : null;
  } catch (err) {
    if (!(err instanceof HttpError)) console.warn('campaigns: not read for a video', err.message);
    return null;
  }
}

/** As text for the Assistant. */
export const campaignNote = (c) => (c ? [`This video belongs to the project "${c.name}".`, c.brief && `<brief>\n${c.brief}\n</brief>`, c.style && styleForEditor(c.style.name, c.style)].filter(Boolean).join('\n') : '');
