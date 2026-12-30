/* Parts that many sound effects are built from (sfxSounds.js, sfxMakers.js), made with the kit (sfxKit.js). */

/** Moving air: a band of noise that sweeps, with a lighter layer above it. */
export function air(k, { at = 0, d, top = 0.5, f, q = 1.1, gain = 1, pan = 0, up = 2.4, down = 1.8, colour = 'pink', hiss = 0.35 }) {
  k.add(k.swell(k.filt(k.noise(d, colour), 'band', f, q), top, up, down), at, gain, pan);
  if (hiss) k.add(k.swell(k.filt(k.noise(d), 'band', f.map((x) => Math.min(15000, x * 2.6)), 0.8), top, up * 1.3, down * 1.3), at, gain * hiss * 0.4, pan);
}
/** A low drum: the pitch falls fast, then stays. */
export function kick(k, { at = 0, d = 0.8, from = 180, to = 45, gain = 1, dirt = 1.5 }) {
  k.add(k.drive(k.hit(k.osc(d, (p) => to + (from - to) * Math.exp(-p * d * 28)), 0.001, 0.8), dirt), at, gain);
}
export const thump = (k, at, d, f, gain, pan = 0) => k.add(k.hit(k.filt(k.noise(d, 'pink'), 'low', f), 0.001), at, gain, pan);
/** A short click with a body: a switch, a key. */
export function tick(k, { at = 0, f = 2600, body = 420, gain = 1, pan = 0, d = 0.03 }) {
  k.add(k.hit(k.filt(k.noise(d), 'band', f, 1.6), 0.0003), at, gain, pan);
  k.add(k.hit(k.osc(d * 1.6, [body * 1.3, body]), 0.0005), at, gain * 0.35, pan);
}
/** One key of a keyboard: down, the bottom, and a quieter way up. */
export function key(k, at, gain = 1, big = false) {
  const pan = k.between(-0.35, 0.35), low = big ? 0.72 : 1;
  tick(k, { at, f: k.between(2300, 3600) * low, body: k.between(280, 420) * low, gain, pan, d: 0.022 });
  thump(k, at + 0.004, 0.045, 620 * low, gain * 1.1, pan);
  tick(k, { at: at + k.between(0.055, 0.085), f: k.between(3000, 4400) * low, body: 520, gain: gain * 0.28, pan, d: 0.014 });
}
/** A soft electric bell: the sound of modern apps. */
export const bell = (k, note, at, { d = 0.9, gain = 0.5, pan = 0, index = 1.6, ratio = 3.5 } = {}) => {
  const f = k.midi(note);
  k.add(k.hit(k.osc(d, f, 'sine', { fm: { ratio, index: (p) => index * Math.exp(-p * 9) } }), 0.002), at, gain, pan);
  k.add(k.hit(k.osc(d * 0.6, f * 2.001), 0.002), at, gain * 0.18, pan);
};
/** A soft wooden bar (marimba): friendly, never sharp. */
export const wood = (k, note, at, { d = 0.5, gain = 0.6, pan = 0 } = {}) => {
  const f = k.midi(note);
  k.add(k.ring([[f, 1, d], [f * 3.93, 0.22, d * 0.3], [f * 9.2, 0.06, d * 0.12]], 0.0015), at, gain, pan);
};
/** A held chord of slightly mistuned saws behind a filter. */
export function pad(k, notes, { at = 0, d, gain = 0.2, f = [600, 3000], top = 0.5, up = 1.5, down = 1.5, wave = 'saw' }) {
  notes.forEach((n, i) => {
    for (const [cents, side] of [[-7, -0.7], [6, 0.7]]) {
      k.add(k.swell(k.filt(k.osc(d, k.midi(n + cents / 100), wave), 'low', f, 0.8), top, up, down), at, gain / Math.sqrt(notes.length), side * (i % 2 ? 1 : 0.6));
    }
  });
}
export function sparkles(k, { at = 0, d, count, low = 84, high = 108, gain = 0.25, rise = false, scale = [0, 2, 4, 7, 9] }) {
  for (let i = 0; i < count; i++) {
    const p = i / count, span = high - low;
    const n = low + (rise ? p * span * 0.8 + k.random() * span * 0.2 : k.random() * span);
    const tuned = Math.floor(n / 12) * 12 + scale[Math.floor(k.random() * scale.length)];
    bell(k, tuned, at + (p + k.random() / count) * d, { d: k.between(0.35, 0.8), gain: gain * k.between(0.4, 1), pan: k.between(-0.9, 0.9), index: 0.9, ratio: 2.76 });
  }
}
/** Brushed metal: many notes that do not fit together. */
export const cymbal = (k, d, low = 3000) => {
  const x = k.noise(d);
  for (const f of [317, 461, 551, 743, 967, 1187]) {
    const y = k.osc(d, f * 3.1, 'square');
    for (let i = 0; i < x.length; i++) x[i] += y[i] * 0.22;
  }
  return k.filt(x, 'high', low);
};
export const clapAt = (k, at, gain, pan = 0, f = 1300) => {
  for (const o of [0, 0.009, 0.019]) k.add(k.hit(k.filt(k.noise(0.018), 'band', f, 1.1), 0.0004), at + o, gain * 0.7, pan);
  k.add(k.hit(k.filt(k.noise(0.16), 'band', f * 0.95, 1), 0.0005), at + 0.027, gain, pan);
};
