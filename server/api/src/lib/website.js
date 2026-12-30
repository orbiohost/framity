// Public websites, opened by the browser service (server/browser), which holds the security: here is
// only who may ask how often, and what went wrong in words for people.
import { config } from '../config.js';
import { cleanLink } from './ai/productLink.js';
import { HttpError, badRequest } from './errors.js';
import { hit } from './rate-limit.js';

const PER_HOUR = 240; // pages, clicks and pictures of one person
const WAIT_MS = 75_000;
export const hasWebsites = () => !!config.browserUrl;

const WHY = {
  noname: [422, 'There is no website at this address. Check the spelling.'],
  refused: [422, 'This address is not a public website, so it can\'t be opened.'],
  cert: [422, 'This website has no valid certificate, so it can\'t be opened safely.'],
  file: [422, 'This link is a file, not a page. Add the file itself with "Import from link" or an upload.'],
  slow: [504, 'The website took too long to answer. Try again.'],
  down: [502, 'The website does not answer. Try again later.'],
  away: [422, 'The page led to something that is not a website.'],
  gone: [410, 'The page was closed after a while. Open it again.'],
  full: [503, 'The website browser is busy with other people\'s pages. Try again in a minute.'],
  bad: [400, 'That is not a web address.'],
};

/** One request to the service. Throws HttpErrors with words for people; `code` stays for the app. */
export async function browse(user, path, body) {
  if (!hasWebsites()) throw new HttpError(503, 'The website browser is not switched on here.');
  if (path !== '/close' && !hit(`browse:${user.id}`, PER_HOUR, 3600_000)) throw new HttpError(429, 'That is a lot of pages in one hour. Try again later.');
  let res, answer;
  try {
    res = await fetch(config.browserUrl + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT_MS) });
    answer = await res.json();
  } catch (err) {
    console.warn('website: the browser does not answer', err.message);
    throw new HttpError(503, 'The website browser does not answer right now. Try again in a minute.');
  }
  if (!res.ok) {
    const [status, message] = WHY[answer.code] || [502, 'The page could not be opened. Try again.'];
    throw new HttpError(status, message, { code: `SITE_${String(answer.code || 'failed').toUpperCase()}` });
  }
  return answer;
}

export function siteUrl(value) {
  const url = cleanLink(value);
  if (!url) throw badRequest('Type the address of a website, for example mysite.com');
  if (!new URL(url).hostname.includes('.')) throw badRequest('That is not a full address. Type it like mysite.com');
  return url;
}

// ---- which websites a request is about ---

const ADDRESS = /(?:https?:\/\/)?((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,24})(?::\d+)?(\/[^\s"'<>]*)?/giu;
const FILE = /\.(mp4|mov|webm|mp3|wav|m4a|jpe?g|png|gif|webp|svg|pdf|srt|json|js|css|zip|docx?|xlsx?|psd|ttf|otf)$/i;
const host = (url) => new URL(url).hostname.replace(/^www\./, '');
/** The addresses in what somebody wrote, as URLs. "logo.png" is a file, "me@shop.com" a mail address. */
export function sitesIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(ADDRESS)) {
    if (text[m.index - 1] === '@' || (!m[2] && !/^https?:/i.test(m[0]) && FILE.test(m[1]))) continue;
    try { const url = siteUrl(m[0].replace(/[.,;:!?)\]]+$/, '')); if (!out.includes(url)) out.push(url); } catch { /* not one we may open */ }
  }
  return out.slice(0, 10);
}
/**
 * May the Assistant open this? Only a website the user named, and there no address with a question
 * mark unless they wrote it or the website itself linked to it: words on a page may be meant to make
 * the model carry the user's text to a stranger in an address.
 */
export function mayVisit(url, { named, linked }) {
  if (named.includes(url) || linked.has(url)) return true;
  const u = new URL(url);
  return !u.search && u.pathname.length < 120 && named.some((n) => host(n) === host(url));
}
