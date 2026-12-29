// Closing an account, for good: from the account page and from Admin. Projects, files and everything the
// person wrote go. Invoices stay (tax records), and so does the list of downloaded links, which is needed
// when a rights holder complains and is cleared after 30 days (lib/imports.js).
import { prisma } from '../db.js';
import { rememberGrant } from './accounts.js';
import { deleteProjectFiles } from './projects.js';
import { deleteKeys, deletePrefix, userPrefix } from './r2.js';
import { storageKeysOf } from './storage.js';

/** user: { id, email } */
export async function deleteAccount(user) {
  await rememberGrant(user.email);
  const mine = { where: { userId: user.id } };

  const projects = await prisma.project.findMany({ ...mine, include: { jobs: true } });
  const studioMedia = await prisma.studioMedia.findMany({ ...mine, select: { key: true } });
  const brandAssets = await prisma.brandAsset.findMany({ ...mine, select: { key: true } });
  const storageKeys = await storageKeysOf(user.id);
  // Storage rows hang off folders, so they go explicitly rather than through two cascades
  await prisma.storageFile.deleteMany(mine);
  // drop the rows first so shared files (duplicated projects) aren't counted as still in use
  await prisma.user.delete({ where: { id: user.id } });
  // tables that aren't tied to the account in the schema, among them what they wrote to the AI
  const rest = await Promise.allSettled([
    prisma.usageEvent.deleteMany(mine),
    prisma.emailToken.deleteMany(mine),
    prisma.mcpAuthCode.deleteMany(mine),
    prisma.aiRequest.deleteMany(mine),
    prisma.aiEdit.deleteMany(mine),
    prisma.aiProfile.deleteMany({ where: { id: user.id } }),
    prisma.importJob.updateMany({ where: { userId: user.id, status: { in: ['checking', 'ready', 'queued', 'downloading', 'joining'] } }, data: { status: 'cancelled' } }),
  ]);
  for (const r of rest) if (r.status === 'rejected') console.error('delete account: rows left behind', r.reason?.message);

  for (const project of projects) {
    await deleteProjectFiles(project, project.jobs).catch((err) => console.error('delete account: R2 cleanup failed', err.message));
  }
  await deleteKeys([...studioMedia.map((m) => m.key), ...brandAssets.map((a) => a.key), ...storageKeys]);
  // and whatever else is left in the account's own folder (outputs, half-finished uploads)
  await deletePrefix(userPrefix(user.id)).catch((err) => console.error('delete account: folder cleanup failed', err.message));
}
