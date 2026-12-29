import { HttpError } from './errors.js';

// Simple fixed-window counter kept in memory. Good enough for a single server;
// if you scale out to several instances, move this to Redis.
const hits = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of hits) {
    if (entry.resetAt < now) hits.delete(key);
  }
}, 60_000).unref();

/** Counts one use (or `by`) of `key`; false when that is over the limit. */
export function hit(key, limit, windowMs, by = 1) {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: by, resetAt: now + windowMs });
    return by <= limit;
  }
  entry.count += by;
  return entry.count <= limit;
}

/**
 * Who is asking, for a limit by address. With IPv6 every home gets at least a /64 (18 quintillion
 * addresses), so those count by their network: the first four groups.
 */
export function clientNet(req) {
  const ip = String(req.ip || '');
  if (!ip.includes(':') || ip.includes('.')) return ip.replace(/^::ffff:/i, '');
  const [head, tail] = ip.split('%')[0].split('::').map((s) => s.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

// Express middleware. `keyFn` picks what to count by (defaults to the client's address).
export function rateLimit({ name, limit, windowMs, message, keyFn = clientNet }) {
  return (req, _res, next) => {
    if (hit(`${name}:${keyFn(req)}`, limit, windowMs)) return next();
    next(new HttpError(429, message || 'Too many requests. Please slow down.'));
  };
}
