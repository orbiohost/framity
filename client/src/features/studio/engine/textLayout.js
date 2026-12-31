/* engine/textLayout.js: grapheme-safe splitting + per-line backgrounds (pure, no DOM) */
import { clusters } from '@framity/shared/studio/graphemes';

export { clusters };
export { DEVANAGARI_FONTS, devanagariMatch, hasDevanagariLetters, hasDevanagari } from '@framity/shared/studio/hindi';

/**
 * Goes up each time a font finishes loading, so layouts measured with a fallback font are
 * measured again with the real one. Part of every text layout cache key.
 */
let epoch = 0;
export const fontEpoch = () => epoch;
export function bumpFontEpoch() {
  epoch++;
}
if (typeof document !== 'undefined' && document.fonts?.addEventListener) {
  document.fonts.addEventListener('loadingdone', bumpFontEpoch);
}

/**
 * One side of a run of lines, top to bottom: [{ x, t, b }]. Every line's box has its padding above
 * and below too; where two boxes overlap, the one that sticks out more shows.
 * out: 1 (right side) or -1 (left side).
 */
function sideOf(rs, key, out, small) {
  const ys = [...new Set(rs.flatMap((q) => [q.t, q.b]))].sort((a, b) => a - b);
  const far = (list) => list.reduce((x, q) => (q[key] * out > x * out ? q[key] : x), list[0][key]);
  const near = (list) => list.reduce((x, q) => (q[key] * out < x * out ? q[key] : x), list[0][key]);
  const segs = [];
  const put = (x, t, b) => {
    const last = segs[segs.length - 1];
    if (last && last.x === x) last.b = b;
    else segs.push({ x, t, b });
  };
  for (let i = 1; i < ys.length; i++) {
    const [t, b] = [ys[i - 1], ys[i]], mid = (t + b) / 2;
    const here = rs.filter((q) => q.t < mid && q.b > mid);
    // room between two paragraphs: the shorter line's width joins them
    const next = here.length ? -1 : rs.findIndex((q) => q.t >= mid);
    put(here.length ? far(here) : near([rs[next - 1], rs[next]]), t, b);
  }
  // a slit between two longer lines looks like a glitch: close it
  for (let i = segs.length - 2; i > 0; i--) {
    const [up, q, down] = [segs[i - 1], segs[i], segs[i + 1]];
    if (!up || !down || q.b - q.t >= small || up.x * out < q.x * out || down.x * out < q.x * out) continue;
    q.x = near([{ [key]: up.x }, { [key]: down.x }]);
    if (q.x === down.x) { q.b = down.b; segs.splice(i + 1, 1); }
    if (q.x === up.x) { up.b = q.b; segs.splice(i, 1); }
  }
  return segs;
}

/**
 * One closed outline per run of non-empty lines, hugging every line's own width.
 * lines: [{ x, w, top, bottom }] (text extents); pad: { top, right, bottom, left }; r: corner radius;
 * lineH: the height of a line of text.
 */
export function fusedOutlines(lines, pad, r, lineH) {
  const runs = [];
  let run = null;
  for (const l of lines) {
    if (!(l.w > 0)) { run = null; continue; }
    if (!run) runs.push((run = []));
    run.push({ l: l.x - pad.left, r: l.x + l.w + pad.right, t: l.top - pad.top, b: l.bottom + pad.bottom });
  }
  // steps this small look like a glitch: the shorter line gets the longer one's width. (Never more
  // than a part of the line height: with big round corners every line became as wide as the widest)
  const step = Math.min(Math.max(2 * r, lineH * 0.1), lineH * 0.3);
  return runs.map((rs) => {
    for (let pass = 0; pass < rs.length; pass++) for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1], c = rs[i];
      if (a.r !== c.r && Math.abs(a.r - c.r) < step) a.r = c.r = Math.max(a.r, c.r);
      if (a.l !== c.l && Math.abs(a.l - c.l) < step) a.l = c.l = Math.min(a.l, c.l);
    }
    const right = sideOf(rs, 'r', 1, lineH * 0.3), left = sideOf(rs, 'l', -1, lineH * 0.3);
    return [
      ...right.flatMap((q) => [[q.x, q.t], [q.x, q.b]]),
      ...left.reverse().flatMap((q) => [[q.x, q.b], [q.x, q.t]]),
    ];
  });
}

/** Trace an outline with rounded corners: arcTo rounds outer AND inner corners. */
export function traceRounded(ctx, p, r) {
  const n = p.length;
  const len = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  ctx.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
    ctx.arcTo(b[0], b[1], c[0], c[1], Math.min(r, len(a, b) / 2, len(b, c) / 2));
  }
  ctx.closePath();
}
