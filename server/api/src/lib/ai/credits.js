// Credits for work whose price is only known afterwards. While it runs, the most it may take is
// held, so two things at once can't spend the same credits.
//
// Held in memory, like the work itself: the API runs as one instance, and after a restart there is
// nothing left that would need them.
import { highLimit, usagePeriod } from '@framity/shared';
import { highVideoCount } from '@framity/shared/studio/aiEditor';
import { prisma } from '../../db.js';
import { currentUsage } from '../plans.js';
import { getCosts } from '../settings.js';

const held = new Map(); // id of the work -> { userId, credits }

export const hold = (id, userId, credits) => held.set(id, { userId, credits });
export const release = (id) => held.delete(id);
export const heldOf = (userId) => [...held.values()].reduce((sum, h) => sum + (h.userId === userId ? h.credits : 0), 0);

const lines = new Map(); // userId -> the last one in line
/** One at a time for each user: look what is left, then hold it. */
export async function inLine(userId, work) {
  const turn = (lines.get(userId) || Promise.resolve()).then(work, work);
  lines.set(userId, turn);
  try {
    return await turn;
  } finally {
    if (lines.get(userId) === turn) lines.delete(userId);
  }
}

/**
 * { left, usage }: Credits nobody has spoken for. except: an AI video that is not counted. A plan that waits
 * for its user's OK holds nothing: the balance is looked at again when it is made.
 */
export async function creditsLeft(userId, except) {
  const [usage, videos] = await Promise.all([
    currentUsage(userId),
    prisma.aiEdit.findMany({ where: { userId, status: 'working', charged: false }, select: { credits: true, id: true } }),
  ]);
  const promised = videos.filter((v) => v.id !== except).reduce((sum, v) => sum + (v.credits || 0), 0);
  return { usage, left: usage.trial?.expired ? 0 : Math.max(0, usage.remaining - promised - heldOf(userId)) };
}

/**
 * AI videos with Lune High a plan has each month: { limit, left }, or null when there is no limit. Counted with
 * the time of the last one, so the worker, which starts a new month for the credits too, need not know of it.
 * Bought credits don't raise it. except: a video that is not counted.
 */
export async function highLeft(userId, plan, except) {
  const limit = highLimit(plan);
  if (!limit) return null;
  const [user, working] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { highUsed: true, highAt: true, planExpiresAt: true } }),
    prisma.aiEdit.findMany({ where: { userId, status: 'working', charged: false }, select: { id: true, free: true, input: true } }),
  ]);
  const used = user?.highAt && new Date(user.highAt) >= usagePeriod(user.planExpiresAt).start ? user.highUsed || 0 : 0;
  const promised = working.filter((e) => e.id !== except && !e.free).reduce((sum, e) => { const { model, options } = JSON.parse(e.input || '{}'); return sum + (model === 'lite' ? 0 : highVideoCount(options?.seconds)); }, 0);
  return { limit, left: Math.max(0, limit - used - promised) };
}

/** A video with Lune High is there: it counts for this month. */
export async function countHigh(userId, seconds) {
  const n = highVideoCount(seconds), highAt = new Date(), user = await prisma.user.findUnique({ where: { id: userId }, select: { planExpiresAt: true } });
  if (!user) return;
  const { count } = await prisma.user.updateMany({ where: { id: userId, highAt: { gte: usagePeriod(user.planExpiresAt).start } }, data: { highUsed: { increment: n }, highAt } });
  if (!count) await prisma.user.updateMany({ where: { id: userId }, data: { highUsed: n, highAt } });
}

/** Dollars -> whole credits, at least one. */
export const creditsFor = (dollars, { rupeesPerCredit, usdToInr }) => Math.max(1, Math.ceil((dollars * usdToInr) / rupeesPerCredit - 1e-9));
/** settings: getAiEditor(). What creditsFor needs. */
export const rateOf = async (settings) => ({ rupeesPerCredit: settings.rupeesPerCredit, usdToInr: (await getCosts()).usdToInr });

/** What an AI video and the changes to it take. model: 'lite' | 'high'. long: for more than 15 and more than 30 seconds (priceAt). */
export const videoPrices = (s, model) => (model === 'lite'
  ? { video: s.liteVideoCredits, version: s.liteVersionCredits, replan: s.liteReplanCredits, scene: s.liteSceneCredits }
  : { video: s.videoCredits, version: s.versionCredits, replan: s.replanCredits, scene: s.sceneCredits, long: { 30: { video: s.videoCredits30, version: s.versionCredits30 }, 60: { video: s.videoCredits60, version: s.versionCredits60 } } });

export const inWords = (n) => Math.floor(n + 1e-6).toLocaleString('en-IN');
