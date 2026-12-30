/*
 * How the big library of sound effects is made: one function per maker, called with the kit (sfxKit.js)
 * and the settings of one sound (sfxFamilies.js). `h.a` and `h.b` are the settings of its "what" and its
 * "way" apart, where both use the same letter.
 */
import { RATE } from './sfxKit.js';
import { air, bell, clapAt, cymbal, kick, sparkles, thump, tick, wood } from './sfxParts.js';

const list = (v) => (Array.isArray(v) ? v : [v]);
const times = (v, n) => list(v).map((x) => x * n);
/** Seconds between two events that come r times a second, r may move over the length. */
const every = (r, p) => 1 / (Array.isArray(r) ? r[0] * (r[1] / r[0]) ** p : r);

/** A plucked string: a short noise that runs round a loop and loses its brightness. */
function string(k, f, d, { bright = 0.5, buzz = 0 } = {}) {
  const out = new Float32Array(Math.max(2, Math.round(d * RATE))), n = Math.max(2, Math.round(RATE / f)), loop = new Float32Array(n);
  for (let i = 0, last = 0; i < n; i++) loop[i] = last = last * (1 - bright) + (k.random() * 2 - 1) * bright;
  const keep = 0.001 ** (1 / (f * d)); // silent at its end
  for (let i = 0, j = 0; i < out.length; i++) {
    const next = j + 1 === n ? 0 : j + 1, x = loop[j];
    out[i] = buzz ? Math.tanh(x * (1 + buzz * 3)) : x;
    loop[j] = (x * (0.5 + bright * 0.45) + loop[next] * (0.5 - bright * 0.45)) * keep;
    j = next;
  }
  const end = Math.min(out.length, 960);
  for (let i = 0; i < end; i++) out[out.length - 1 - i] *= i / end;
  return out;
}
/** One note of an instrument. */
function note(k, v, n, at, { d = 0.5, gain = 0.5, pan = 0, bend } = {}) {
  const f = k.midi(n), to = (x) => (bend ? bend.map((b) => b * x) : x);
  if (v === 'wood') return wood(k, n, at, { d, gain, pan });
  if (v === 'glass') return bell(k, n, at, { d: d * 1.3, gain: gain * 0.8, pan, index: 1.1 });
  if (v === 'electric') return bell(k, n - 12, at, { d: d * 1.2, gain: gain * 0.9, pan, index: 2.2, ratio: 1 });
  if (v === 'sine') { k.add(k.swell(k.osc(d * 1.1, to(f * 0.5)), 0.3, 1, 1.6), at, gain, pan); return k.add(k.swell(k.osc(d * 1.1, to(f)), 0.35, 1.2, 1.6), at, gain * 0.5, pan); }
  if (v === 'kalimba') return k.add(k.ring([[f, 1, d], [f * 5.4, 0.2, d * 0.25], [f * 0.5, 0.25, d * 0.6]], 0.002), at, gain * 0.8, pan);
  if (v === 'retro') return k.add(k.hit(k.filt(k.osc(d * 0.7, to(f), 'square'), 'low', 5200), 0.002, 0.7), at, gain * 0.45, pan);
  if (v === 'bubble') return k.add(k.hit(k.osc(Math.min(d, 0.13), [f * 0.62, f * 1.25]), 0.004), at, gain, pan);
  if (v === 'piano') return k.add(k.ring([[f, 1, d * 1.6], [f * 2.003, 0.5, d], [f * 3.01, 0.28, d * 0.7], [f * 4.03, 0.14, d * 0.5], [f * 5.06, 0.08, d * 0.3]], 0.003), at, gain * 0.6, pan);
  if (v === 'pluck') return k.add(string(k, f, d, { bright: 0.55 }), at, gain * 1.2, pan);
  if (v === 'harp') return k.add(string(k, f, d, { bright: 0.35 }), at, gain * 1.5, pan);
  if (v === 'sitar') { k.add(string(k, f, d, { bright: 0.9, buzz: 1 }), at, gain * 0.7, pan); return k.add(string(k, f * 1.003, d * 1.1, { bright: 0.8, buzz: 0.6 }), at + 0.006, gain * 0.35, -pan); }
  if (v === 'santoor') { for (const [c, o] of [[1, 0], [1.004, 0.004], [2, 0.002]]) k.add(string(k, f * c, d, { bright: 0.75 }), at + o, gain * 0.5, pan); return undefined; }
  if (v === 'flute') { k.add(k.vol(k.osc(d, f, 'sine', { vib: { rate: 5, depth: 0.006 } }), [0.02, 1, 0.9, 0.8, 0.01]), at, gain * 0.8, pan); return k.add(k.vol(k.filt(k.noise(d), 'band', f * 2, 6), [0.05, 0.6, 0.4, 0.01]), at, gain * 0.35, pan); }
  if (v === 'brass') { for (const c of [0.997, 1.003]) k.add(k.vol(k.filt(k.osc(d, f * c, 'saw', { vib: { rate: 5.5, depth: 0.003 } }), 'low', [f * 1.5, f * 7, f * 5, f * 3], 1), [0.02, 1, 0.85, 0.7, 0.01]), at, gain * 0.55, c > 1 ? pan + 0.2 : pan - 0.2); return undefined; }
  if (v === 'synth') { for (const c of [0.994, 1.006]) k.add(k.hit(k.filt(k.osc(d, f * c, 'saw'), 'low', [7000, 900], 1.6), 0.004, 0.8), at, gain * 0.5, c > 1 ? 0.5 : -0.5); return undefined; }
  if (v === 'organ') return [1, 2, 3, 4, 6].forEach((m, i) => k.add(k.vol(k.osc(d, f * m), [0.05, 1, 1, 1, 0.02]), at, (gain * 0.5) / (i + 1), pan));
  for (const c of [0.995, 1, 1.006]) k.add(k.vol(k.filt(k.osc(d, to(f * c), 'saw', { vib: { rate: 5, depth: 0.004 } }), 'low', 3600), [0.02, 0.9, 1, 0.7, 0.01]), at, gain * 0.35, (c - 1) * 90); // strings
  return undefined;
}
/** The same sound heard from far away: dull, and more room than sound. */
const distance = (k, h) => (h.far ? k.room(0.8, 1.6, 1500) : null);
/** Sound that sits behind a wall or far off is filtered before it is added. */
const dull = (k, h, x, f = 900) => (h.far ? k.filt(x, 'low', f) : x);
/** One stroke on a drum, plate, block or skin. */
function stroke(k, h, at, gain, p = 1, pan = 0) {
  const g = h.a?.g ?? h.g ?? 0.4, dirt = h.dirt || 1.3, aged = (x) => (h.crush ? k.crush(x, h.crush, 5) : x);
  if (h.k === 'skin') {
    k.add(aged(k.drive(k.hit(k.osc(h.d, times(h.f, p)), 0.0012, 0.9), dirt)), at, gain, pan);
    k.add(aged(k.hit(k.filt(k.noise(h.nd || Math.min(0.06, h.d)), 'band', (h.a?.n || h.n) * p, 0.7), 0.0005)), at, gain * g * 1.4, pan);
  } else if (h.k === 'ring') {
    h.p.forEach((f, i) => k.add(aged(k.drive(k.hit(h.w ? k.filt(k.osc(h.d, f * p, h.w), 'band', f * p, 1.4) : k.osc(h.d * (1 - i * 0.12), f * p), 0.0008), dirt)), at, (gain * 0.7) / (1 + i * 0.6), pan));
    if (h.tap) k.add(k.hit(k.filt(k.noise(0.012), 'band', h.tap * p, 1.2), 0.0003), at, gain * 0.7, pan);
  } else if (h.k === 'cym') {
    k.add(aged(k.drive(k.hit(cymbal(k, h.d * (h.d > 0.5 ? 2 : 1), h.f * p), 0.0008, 0.9), dirt)), at, gain * 0.8, pan);
    if (h.jingle) for (const o of [0.018, 0.05]) k.add(k.hit(cymbal(k, h.d * 0.7, h.f), 0.001), at + o, gain * 0.5, pan);
  } else if (h.k === 'shake') k.add(aged(k.swell(k.filt(k.noise(h.d), 'band', h.f * p, 1), 0.4, 1.5, 2)), at, gain * dirt * 0.6, pan);
  else { clapAt(k, at, gain * 0.9, pan, h.f * p); if (h.dirt) thump(k, at, 0.08, 500, gain); }
}

export const MAKERS = {
  // ---- whooshes ----
  air(k, h) {
    const T = k.seconds, { lo, hi, q, c } = h, mid = Math.sqrt(lo * hi), common = { q, colour: c, hiss: c === 'brown' ? 0 : 0.25 };
    if (h.m === 'up') air(k, { ...common, d: T * 0.96, top: 0.72, f: [lo, mid, hi], pan: [-0.3, 0.3] });
    else if (h.m === 'down') air(k, { ...common, d: T * 0.96, top: 0.2, f: [hi, mid, lo], up: 1.4, pan: [0.3, -0.3] });
    else if (h.m === 'lr') { air(k, { ...common, d: T * 0.96, top: 0.5, f: [mid, hi * 0.8, mid], pan: [-1, 1], up: 1.6, down: 1.6 }); }
    else if (h.m === 'twice') { air(k, { ...common, d: T * 0.45, f: [lo, hi], pan: [-0.8, 0.2], up: 3 }); air(k, { ...common, at: T * 0.42, d: T * 0.52, top: 0.4, f: [hi, lo], pan: [0.8, -0.2], gain: 1.1 }); }
    else if (h.m === 'stop') { air(k, { ...common, d: T * 0.8, top: 0.97, f: [lo, mid, hi], up: 2.6, down: 1 }); thump(k, T * 0.77, 0.12, Math.max(300, lo), 0.9); }
    else if (h.m === 'flutter') { const x = k.swell(k.filt(k.noise(T * 0.95, c), 'band', [lo, hi, mid], q), 0.5, 1.6, 1.8); k.add(k.vol(x, (p) => 0.35 + 0.65 * Math.abs(Math.sin(p * T * 44))), 0, 1.3, [-0.6, 0.6]); }
    else air(k, { ...common, d: T * 0.96, top: 0.5, f: [lo, hi, lo * 1.3], pan: [-0.5, 0.5] });
    k.room(0.1, 0.5 + T * 0.1);
  },
  rotor(k, h) {
    const T = k.seconds;
    for (let t = 0, i = 0; t < T * 0.92; i++) {
      const p = t / T, gap = every(h.r, p), d = Math.min(gap * 1.25, 0.5), g = Math.min(1, p * 7 + 0.35) * Math.min(1, (1 - p) * 5);
      k.add(k.swell(k.filt(k.noise(d, h.c), 'band', [h.lo, h.hi, h.lo], h.q), 0.45, 1.8, 1.8), t, g, i % 2 ? [0.8, -0.8] : [-0.8, 0.8]);
      t += gap;
    }
    k.room(0.1, 0.5);
  },
  synthwhoosh(k, h) {
    const T = k.seconds;
    h.n.forEach((n, i) => {
      for (const c of [0.996, 1.004]) {
        let x = k.osc(T * 0.95, times(h.m, k.midi(n) * c), h.w);
        x = h.vowel ? k.filt(k.filt(x, 'band', [500, 1100], 2.5), 'low', 3000) : k.filt(x, 'low', times(h.m, h.f * 0.7), 1.4);
        k.add(k.swell(x, 0.55, 1.8, 1.8), 0, (h.vowel ? 0.9 : 0.35) / Math.sqrt(h.n.length), c > 1 ? 0.7 - i * 0.1 : -0.7 + i * 0.1);
      }
    });
    air(k, { d: T * 0.95, f: times(h.m, 1500), gain: 0.35, pan: [-0.5, 0.5] });
    k.room(0.15, 0.7);
  },

  // ---- hits ----
  impact(k, h) {
    const T = k.seconds, one = (at, g) => {
      k.add(k.drive(k.hit(k.osc(h.d, (p) => h.to + (h.f - h.to) * Math.exp(-p * h.d * 30)), 0.001, 0.85), h.dirt), at, g);
      k.add(k.hit(k.filt(k.noise(Math.min(0.3, h.d * 0.6), 'pink'), 'low', [h.n, h.n * 0.25]), 0.0006), at, g * h.g * 1.3);
      if (h.m) k.add(k.ring(h.m.map((f, i) => [f, 0.6 / (i + 1), h.d * (1 - i * 0.2)])), at, g * 0.8);
    };
    if (h.back) {
      k.add(k.reverse(k.drive(k.hit(k.osc(T * 0.9, [h.f, h.to]), 0.002), h.dirt)), 0, 0.9);
      k.add(k.reverse(k.hit(k.filt(k.noise(T * 0.85, 'pink'), 'low', [h.n, h.n * 0.3]), 0.001)), T * 0.05, h.g);
      return;
    }
    for (const [i, at] of (h.at || [0]).entries()) one(at, 1 - i * 0.08);
    if (h.sub) k.add(k.drive(k.hit(k.osc(T * 0.95, [h.to * 1.6, h.to, h.to * 0.8]), 0.01, 1.2), 2), 0, 0.9);
    if (h.r) k.room(h.r, h.l, 2600);
  },
  metal(k, h) {
    const T = k.seconds, body = (at, g, damp = 1) => k.add(k.ring(h.p.slice(0, h.h < 0.4 ? 2 : 9).map((p, i) => [Math.min(h.f * p, 15000), (h.h > 1 ? 0.9 : 0.9 / (1 + i * 0.55)), Math.max(0.03, h.a.d * damp * (1 - i * 0.13))]), h.h < 0.4 ? 0.006 : 0.001), at, g * 0.5);
    if (h.scrape) {
      const d = T * 0.8, x = k.noise(d);
      for (const p of h.p.slice(0, 4)) k.add(k.vol(k.filt(x.slice(), 'band', [h.f * p, h.f * p * 1.06, h.f * p * 0.98], 22), (q) => Math.sin(Math.PI * q) * (0.5 + 0.5 * Math.abs(Math.sin(q * d * 90)))), 0, 1.4, [-0.4, 0.4]);
      k.room(0.2, 0.9);
      return;
    }
    if (h.roll) for (let t = 0, gap = 0.17, g = 1; t < T * 0.7 && gap > 0.012; t += gap, gap *= 0.86, g *= 0.93) body(t, h.h * g, 0.35);
    else {
      body(0, 0.5 + h.h * 0.5, h.damp || 1);
      k.add(k.hit(k.filt(k.noise(0.05), 'high', 900 + h.h * 1500), 0.0004), 0, h.h * 0.8);
      if (h.h > 1) thump(k, 0, 0.12, 500, 0.8);
    }
    k.room(h.r || 0.12, h.l || 0.6, 6000);
  },
  wood(k, h) {
    for (const [i, at] of h.at.entries()) {
      const g = h.fall ? 0.62 ** i : 0.95 ** (i % 2), p = h.fall ? 1 + i * 0.06 : 1;
      k.add(dull(k, h, k.ring(h.m.map((f, j) => [f * p, 0.9 / (1 + j * 0.5), h.d * (1 - j * 0.15)]), 0.0008)), at, g);
      k.add(dull(k, h, k.hit(k.filt(k.noise(h.hard ? 0.14 : 0.04, 'pink'), 'low', h.n * (h.hard ? 1.8 : 1)), 0.0005)), at, g * (h.hard ? 1.8 : 0.8));
      if (h.hard) kick(k, { at, d: 0.35, from: 170, to: 52, gain: 0.9 });
      if (h.loose) for (let j = 0; j < 4; j++) tick(k, { at: at + 0.03 + k.random() * 0.12, f: k.between(700, 2200), body: 260, gain: g * 0.25, pan: k.between(-0.4, 0.4) });
    }
    k.room(h.far ? 0.7 : 0.14, h.far ? 0.9 : 0.4, h.far ? 900 : 3000);
  },
  shatter(k, h) {
    const n = Math.round(h.a.n * h.b.n), T = k.seconds;
    if (!h.soft) { k.add(k.hit(k.filt(k.noise(h.slow ? 0.5 : 0.09), 'high', h.lo * 0.7), 0.0003), 0, 1); if (h.body) k.add(k.ring([[h.body, 0.8, 0.12], [h.body * 1.9, 0.5, 0.08]]), 0, 0.7); }
    for (let i = 0; i < n; i++) {
      const at = Math.min(T * 0.9, (h.sweep ? k.random() : k.random() ** 2) * h.spread), f = k.between(h.lo, h.hi) * (h.slow ? 0.45 : 1), d = k.between(0.04, 0.24) * (h.slow ? 2.6 : 1);
      k.add(k.ring([[f, 1, d], [Math.min(16000, f * 1.52), 0.5, d * 0.6], [Math.min(17000, f * 2.13), 0.25, d * 0.4]], 0.0004), at, k.between(0.08, 0.34) * (1 - (at / T) * 0.5), k.between(-0.85, 0.85));
    }
    if (h.sweep) air(k, { d: T * 0.8, f: [1500, 3200, 1800], q: 0.8, gain: 0.35 });
    k.room(h.slow ? 0.35 : 0.13, h.slow ? 1.6 : 0.6, 8000);
  },
  sub(k, h) {
    const T = k.seconds;
    k.add(k.drive(k.hit(k.osc(T * 0.97, h.f, 'sine', h.wob ? { vib: { rate: h.wob, depth: 0.16 } } : {}), 0.006, 1.35), h.dirt), 0, 1);
    if (h.click) tick(k, { f: 1900, body: 240, gain: 0.7 });
    if (h.r) k.room(h.r, 2.6, 900);
  },

  // ---- risers ----
  rise(k, h) {
    const T = k.seconds, d = T - (h.gap || 0) - 0.03, trem = h.stutter ? (x) => k.vol(x, (p) => (Math.sin(p * d * (10 + p * 34) * 3) > -0.2 ? 1 : 0.06)) : h.trem ? (x) => k.vol(x, (p) => 0.55 + 0.45 * Math.sin(p * d * h.trem * (1 + p) * 2)) : (x) => x;
    if (h.k === 'noise') air(k, { d, top: 0.985, f: [200, 1000, 7500], q: h.q, up: 2.1, down: 1, gain: h.q > 4 ? 2 : 1, hiss: h.stutter ? 0 : 0.3 });
    else for (const n of h.n) for (const c of [0.996, 1.005]) {
      let x = k.filt(k.osc(d, [k.midi(n) * c, k.midi(n + 5) * c, k.midi(n + 24) * c], h.w, h.vib ? { vib: { rate: h.vib, depth: 0.06 } } : {}), 'low', [h.f ? h.f * 0.08 : 900, h.f || 9000]);
      if (h.crush) x = k.crush(x, [26, 3], 4);
      k.add(k.swell(trem(x), 0.985, 2.2, 1), 0, 0.42 / Math.sqrt(h.n.length), c > 1 ? 0.6 : -0.6);
    }
    if (h.k === 'noise' && h.stutter) for (let t = 0; t < d; t += Math.max(0.04, 0.2 * (1 - t / d))) k.add(k.hit(k.filt(k.noise(0.05), 'band', 800 + (t / d) * 5000, 2), 0.002), t, 0.2 + t / d);
    if (h.drums) for (let t = 0; t < d; t += Math.max(0.06, 0.34 * (1 - t / d))) kick(k, { at: t, d: 0.12, from: 160 + (t / d) * 120, to: 62, gain: 0.2 + (t / d) * 0.5 });
    if (!h.gap) k.room(0.1, 0.5);
  },
  backwards(k, h) {
    const d = k.seconds * 0.97, soft = (x) => (h.dark ? k.filt(x, 'low', 380) : x);
    const back = (x, gain, pan) => k.add(soft(k.reverse(x)), 0, gain, pan);
    if (h.k === 'cymbal') { back(k.hit(cymbal(k, d, 2500), 0.002, 0.85), 0.6, -0.3); back(k.hit(cymbal(k, d, 4600), 0.002, 0.7), 0.5, 0.3); }
    else if (h.k === 'snare') { back(k.hit(k.filt(k.noise(d), 'band', 2200, 0.6), 0.001, 0.8), 1); back(k.hit(k.osc(d, [230, 170], 'triangle'), 0.001), 0.5); }
    else if (h.k === 'gong') back(k.ring([96, 142, 202, 256, 326, 451, 640].map((f, i) => [f, 0.8 / (1 + i * 0.4), d * (1 - i * 0.05)])), 0.7);
    else h.n.forEach((n, i) => {
      const f = k.midi(n), pan = (i / h.n.length - 0.4) * 0.9;
      const x = h.v === 'pluck' ? string(k, f, d, { bright: 0.6 }) : h.v === 'glass' ? k.hit(k.osc(d, f, 'sine', { fm: { ratio: 3.5, index: (p) => 1.8 * Math.exp(-p * 6) } }), 0.002) : k.ring([[f, 1, d], [f * 2.003, 0.5, d * 0.8], [f * 3.01, 0.3, d * 0.6], [f * 4.03, 0.15, d * 0.4]], 0.003);
      back(x, 0.5, pan);
    });
    if (h.r) k.room(h.r, 1.4, 2600);
  },
  drop(k, h) {
    const T = k.seconds, d = T * 0.96, cut = h.stutter ? (x) => k.vol(x, (p) => (Math.sin(p * d * (44 - p * 36) * 1.6) > -0.1 ? 1 : 0.05)) : (x) => x;
    if (h.k === 'noise') k.add(cut(k.swell(k.filt(k.noise(d, 'pink'), 'band', [8000, 1700, 260, 110], h.q), 0.03, 1, 1.6)), 0, 1.3, [0.4, -0.4]);
    else for (const n of h.n) for (const c of [0.996, 1.005]) {
      let x = k.filt(k.osc(d, [k.midi(n + 24) * c, k.midi(n) * c, k.midi(n - 14) * c], h.w, h.vib ? { vib: { rate: h.vib, depth: 0.06 } } : {}), 'low', [h.f || 9000, (h.f || 4000) * 0.06]);
      if (h.crush) x = k.crush(x, [3, 34], 4);
      k.add(cut(k.swell(x, 0.02, 1, 1.5)), 0, 0.42 / Math.sqrt(h.n.length), c > 1 ? 0.6 : -0.6);
    }
    k.room(h.r || 0.12, h.r ? 2 : 0.6);
  },

  // ---- app and interface ----
  press(k, h) {
    for (const [at, g, up = 1] of h.at) {
      k.add(k.hit(k.filt(k.noise(h.d), 'band', Math.min(14000, h.f * up), 1.4), 0.0003), at, g);
      if (h.a.b) k.add(k.hit(k.osc(h.d * 1.7, [h.a.b * 1.35 * up, h.a.b * up]), 0.0006), at, g * 0.5);
      if (h.ring) k.add(k.ring(h.ring.map((f) => [f * up, 0.35, 0.05])), at, g * 0.6);
      if (h.thump) thump(k, at, 0.09, 420, 1.1);
    }
    if (h.echo) k.echo(h.echo, 0.4); else k.room(0.03, 0.12);
  },
  motif(k, h) {
    const last = h.n.length - 1;
    h.n.forEach((n, i) => note(k, h.v, n + (h.t || 0), i * h.g, { d: h.d * (i === last ? 1.5 : 1), gain: 0.5, pan: last ? (i / last - 0.5) * 0.7 : 0 }));
    k.room(h.r || 0.07, h.r ? 1 : 0.35, 6500);
  },
  slide(k, h) {
    const T = k.seconds, f = h.m === 'up' ? [h.lo, h.hi] : h.m === 'down' ? [h.hi, h.lo] : [h.lo, h.hi, h.lo];
    air(k, { d: T * 0.85, top: h.m === 'down' ? 0.25 : 0.6, f, q: h.q, up: 1.4, down: 1.6, pan: h.m === 'pass' ? [-0.7, 0.7] : 0, hiss: 0.15 });
    if (h.end) { thump(k, T * 0.78, 0.05, h.end * 2, 0.6); k.add(k.hit(k.osc(0.05, [h.end * 1.3, h.end]), 0.001), T * 0.78, 0.35); }
  },

  // ---- success and alerts ----
  alarm(k, h) {
    const T = k.seconds, r = h.r * (h.rate || 1), d = T * 0.94;
    const put = (x, at, g) => k.add(dull(k, h, x), at, g);
    if (h.k === 'siren') put(k.vol(k.filt(k.osc(d, (p) => h.f + (h.to - h.f) * (0.5 - 0.5 * Math.cos(p * d * r * 2 * Math.PI)), h.w), 'low', 3000), (p) => Math.min(1, p * 30, (1 - p) * 30)), 0, 0.6);
    else if (h.k === 'beep') for (let t = 0; t < d - 0.03; t += 1 / r) put(k.vol(k.filt(k.osc(Math.min(d - t, (h.duty || 0.5) / r), h.f, h.w), 'low', h.f * 6), [0.02, 1, 1, 1, 0.02]), t, 0.6);
    else if (h.k === 'clock') for (let t = 0; t < d - 0.05; t += 1 / r) for (const o of [0, 0.1, 0.2]) put(k.vol(k.filt(k.osc(0.06, h.f, h.w), 'low', 7000), [0.02, 1, 1, 0.02]), t + (o / h.r) * 2 / (h.rate || 1), 0.45);
    else for (let t = 0, i = 0; t < d; i++) { // bells struck in turn, two seconds of ringing and a rest
      const step = 1 / r;
      if ((t * (h.rate || 1)) % 1.5 < 1) { const f = i % 2 ? h.to : h.f; put(h.k === 'bells' ? k.ring([[f, 0.7, 0.16], [f * 2.4, 0.4, 0.09], [f * 4.1, 0.2, 0.05]]) : k.vol(k.osc(step, f), [0.3, 1, 1, 0.3]), t, 0.5); }
      t += step;
    }
    if (h.far) distance(k, h); else k.room(0.1, 0.5);
  },

  // ---- typing and writing ----
  keys(k, h) {
    for (let i = 0, t = 0.005; i < h.n && t < k.seconds - 0.12; i++) {
      const p = k.between(0.9, 1.12) * (h.big ? 0.62 : 1), pan = h.n > 1 ? k.between(-0.35, 0.35) : 0, g = k.between(0.65, 1);
      k.add(k.hit(k.filt(k.noise(h.d), h.soft ? 'low' : 'band', h.f * p, 1.4), 0.0004), t, g, pan);
      k.add(k.hit(k.osc(h.d * 2, [h.low * 1.25 * p, h.low * p]), 0.0007), t, g * 0.4, pan);
      if (!h.soft) thump(k, t + 0.003, h.big ? 0.08 : 0.04, 520 * p, g * 1.2, pan);
      if (h.two) k.add(k.hit(k.filt(k.noise(h.d * 0.7), 'band', h.f * 1.35 * p, 1.8), 0.0003), t + k.between(0.05, 0.075), g * 0.45, pan);
      if (h.ring) k.add(k.ring([[h.low * 2.1 * p, 0.4, 0.08]]), t, g * 0.5, pan);
      t += (h.gap || 0) * k.between(0.6, 1.45);
    }
    k.room(0.04, 0.2, 3500);
  },
  write(k, h) {
    let t = 0.01;
    for (const [i, d] of h.l.entries()) {
      const f = h.f * k.between(0.85, 1.15), way = h.turn ? [f, f * 1.5, f * 0.8, f] : i % 2 ? [f, f * 1.3] : [f * 1.25, f];
      k.add(k.vol(k.swell(k.filt(k.noise(d), 'band', way, h.q), 0.35, 0.7, 0.9), (p) => 0.6 + 0.4 * Math.sin(p * d * h.g * 2 * Math.PI)), t, (h.hard ? 1.3 : 1) * k.between(0.8, 1), i % 2 ? 0.15 : -0.15);
      if (h.squeak) k.add(k.swell(k.osc(d, [h.squeak, h.squeak * k.between(1.05, 1.25)]), 0.4, 1.5, 1.5), t, 0.05);
      if (h.tap) tick(k, { at: t, f: 1900, body: 700, gain: 0.8, d: 0.015 });
      t += d + (h.hard ? 0.02 : k.between(0.01, 0.05));
    }
    k.room(0.04, 0.2);
  },

  // ---- pops and cartoon ----
  pops(k, h) {
    h.at.forEach((at, i) => {
      const p = h.p * (h.step || 1) ** i, d = h.d / Math.sqrt(h.p);
      k.add(k.hit(k.osc(d, times(h.f, p)), 0.0025), at, 0.9, h.at.length > 2 ? (i / 4 - 0.5) * 0.8 : 0);
      if (h.n) k.add(k.hit(k.filt(k.noise(h.loud ? 0.05 : 0.014), 'band', h.n * p, 0.8), 0.0004), at, h.loud ? 1.6 : 0.5);
    });
    if (h.echo) k.echo(h.echo, 0.45);
  },
  spring(k, h) {
    const T = k.seconds, boing = (at, d, g) => {
      const m = h.m || [1, 1], x = k.osc(d, (p) => h.f * m[0] * (m[1] / m[0]) ** p * (1 + 0.32 * Math.exp(-p * 3.2) * Math.sin(p * d * h.w * 6.28)), 'triangle', { fm: { ratio: h.r, index: (p) => h.i * Math.exp(-p * 3) } });
      k.add(k.hit(h.buzz ? k.drive(x, 3) : x, 0.002, 0.9), at, g);
      tick(k, { at, f: 1500, body: 260, gain: 0.35 });
    };
    if (h.twice) { boing(0, T * 0.45, 0.9); boing(T * 0.42, T * 0.55, 0.75); } else boing(0, T * 0.95, 0.9);
    k.room(0.06, 0.3);
  },
  cartoon(k, h) {
    const T = k.seconds, voice = (at, d, f) => {
      let x = k.osc(d, f, h.w, { vib: { rate: h.vib || 6, depth: h.vib ? 0.05 : 0.012 } });
      if (h.buzz) x = k.filt(x, 'band', h.buzz, 0.8);
      if (h.rough) x = k.vol(x, (p) => 0.6 + 0.4 * Math.sin(p * d * 300));
      k.add(k.vol(x, [0.04, 1, 1, 0.9, 0.03]), at, 0.7);
      if (h.air) k.add(k.vol(k.filt(k.noise(d), 'band', Array.isArray(f) ? times(f, 2) : f * 2, 3), [0.04, 1, 1, 0.03]), at, h.air);
    };
    if (h.m === 'sad') { const root = Math.sqrt(h.lo * h.hi); [1, 0.944, 0.891].forEach((c, i) => voice(i * T * 0.19, T * 0.17, root * c)); voice(T * 0.57, T * 0.4, [root * 0.841, root * 0.82, root * 0.78]); }
    else voice(0, T * 0.95, h.m.map((p) => h.lo * (h.hi / h.lo) ** p));
    k.room(0.1, 0.4);
  },

  // ---- shine and reveal ----
  stardust(k, h) {
    const T = k.seconds, d = h.quick ? 0.12 : T * 0.6;
    if (h.m) for (let i = 0; i < h.n; i++) {
      const p = i / h.n, up = h.m > 0 ? p : 1 - p, steps = h.scale.length * 2, at = Math.floor(up * steps);
      bell(k, 79 + Math.floor(at / h.scale.length) * 12 + h.scale[at % h.scale.length], p * d * (h.n < 10 ? 1.25 : 1), { d: k.between(0.5, 0.9), gain: 0.28, pan: k.between(-0.8, 0.8), index: 0.9, ratio: 2.76 });
    } else sparkles(k, { d, count: h.n, scale: h.scale, gain: h.n > 30 ? 0.18 : 0.28 });
    k.room(0.3, 1.2, 9000);
  },
  bloom(k, h) {
    const T = k.seconds, d = T * 0.95;
    h.n.forEach((n, i) => { for (const c of [0.996, 1.004]) k.add(k.swell(k.filt(k.osc(d, k.midi(n - (h.low || 0)) * c, 'saw'), 'low', h.top > 0.9 ? [200, h.f] : [h.f * 0.2, h.f, h.f * 0.25], 0.9), h.top, 1.7, h.top > 0.9 ? 0.8 : 1.7), 0, 0.5 / Math.sqrt(h.n.length), (c > 1 ? 0.6 : -0.6) * (i % 2 ? 1 : 0.7)); });
    if (h.f > 5000) sparkles(k, { at: T * 0.2, d: T * 0.5, count: 9, gain: 0.07 });
    k.room(0.25, 1.4);
  },
  bells(k, h) {
    const ringIt = (at, t, g) => {
      const f = k.midi(72 + h.o + t);
      for (let i = 0; i < (h.many || 1); i++) k.add(k.ring(h.p.map((p, j) => [Math.min(16500, f * p * (h.many ? k.between(0.94, 1.06) : 1)), h.a.g[j], h.d * (1 - j * 0.12)]), h.a.a || 0.0015), at + (h.many ? i * 0.028 * k.between(0.6, 1.4) : 0), (g * 0.5) / Math.sqrt(h.many || 1), h.many ? k.between(-0.7, 0.7) : 0);
    };
    ringIt(0, h.t, 1);
    if (h.then !== undefined) ringIt(0.24, h.then, 0.9);
    if (h.last !== undefined) ringIt(0.48, h.last, 0.95);
    k.room(h.r || 0.14, h.r ? 2.4 : 1, 6500);
  },

  // ---- tech and glitch ----
  bits(k, h) {
    const T = k.seconds, part = (d, p) => {
      const at = (lo, hi) => (h.m ? lo * (hi / lo) ** (h.m > 0 ? p : 1 - p) : lo * (hi / lo) ** k.random()), f = h.lo && at(h.lo, h.hi);
      if (h.k === 'square') return k.crush(k.osc(d, f, 'square'), at(...h.hold), 4);
      if (h.k === 'noise') return k.crush(k.noise(d), h.m ? h.hold[0] * (h.hold[1] / h.hold[0]) ** (h.m > 0 ? 1 - p : p) : at(...h.hold), 3);
      if (h.k === 'radio') { const x = k.filt(k.noise(d), 'band', f, 5), y = k.osc(d, [f, f * 1.4]); return x.map((v, i) => v * 1.6 + y[i] * 0.3); }
      if (h.k === 'tape') return k.filt(k.osc(d, [f * 1.9, f * 0.6, f * 1.3], 'saw'), 'low', 2400);
      if (h.k === 'fm') return k.osc(d, f, 'sine', { fm: { ratio: 1.73, index: 5 } });
      if (h.k === 'hum') { const x = k.osc(d, f, 'saw'), y = k.noise(d); return k.drive(x.map((v, i) => v + (Math.abs(y[i]) > 0.93 ? y[i] * 2 : 0)), 4); }
      if (h.k === 'robot') return k.crush(k.filt(k.osc(d, f, 'saw'), 'band', [k.between(400, 1100), k.between(900, 2600)], 4), 7, 5);
      return k.hit(k.osc(d, [f, f * 0.12], 'square'), 0.0005);
    };
    for (let t = 0; t < T * 0.92;) {
      const d = k.between(...h.d), x = part(d, t / T), n = h.repeat || (k.random() < 0.25 ? 3 : 1), g = k.between(0.35, 0.7), pan = k.between(-0.8, 0.8);
      for (let i = 0; i < n && t < T * 0.95; i++, t += d) k.add(k.vol(x.slice(), [0.6, 1, 1, 0.5]), t, g, h.repeat ? (i % 2 ? 0.6 : -0.6) : pan);
      t += k.random() < 0.3 ? k.between(0.01, 0.05) : 0.002;
    }
  },
  signal(k, h) {
    const T = k.seconds, P = h.b.p || 1;
    let dots = 0;
    for (let t = 0, i = 0; t < T * 0.95; i++) {
      const p = t / T, gap = every(h.r, p) * (h.every || 1);
      const tone = (f, d, g = 0.5, pan = 0) => k.add(k.vol(k.filt(k.osc(d, f * P, h.w), 'low', 7000), [0.2, 1, 1, 0.1]), t, g, pan);
      if (h.k === 'random') { if (k.random() > 0.18) tone(k.midi(h.n[Math.floor(k.random() * h.n.length)]), h.d, k.between(0.25, 0.55), k.between(-0.8, 0.8)); }
      else if (h.k === 'fsk') tone(h.f[k.random() < 0.5 ? 0 : 1], Math.min(gap, T - t), 0.4);
      else if (h.k === 'ping') k.add(k.hit(k.osc(Math.min(h.d, T - t), h.f[0] * P), 0.003, 0.8), t, 0.7);
      else if (h.k === 'tick') { tick(k, { at: t, f: h.f[0] * P * k.between(0.9, 1.1), body: 300 * P, gain: k.between(0.6, 1), pan: k.between(-0.3, 0.3) }); thump(k, t, 0.03, 700, 0.6); }
      else if (h.k === 'same') tone(h.f[0], h.d, 0.4);
      else if (h.k === 'climb') tone(k.midi(h.n[0] + (h.n[1] - h.n[0]) * p), h.d, 0.55);
      else { const long = k.random() < 0.4; tone(h.f[0], h.d * (long ? 3 : 1), 0.5); t += h.d * (long ? 3 : 1) * 0.8; if (++dots % 4 === 0) t += gap; }
      t += gap;
    }
    k.room(h.k === 'ping' ? 0.4 : 0.05, h.k === 'ping' ? 1.6 : 0.3, 6000);
  },
  power(k, h) {
    const T = k.seconds, d = T * 0.97;
    for (const [c, side] of [[1, -0.5], [1.006, 0.5], [h.c, 0]]) {
      let x = k.filt(k.osc(d, times(h.m, h.f * c), h.w), 'low', times(h.m, h.hi * 0.6), 1.6);
      if (h.flick || h.stutter) { let on = 1; x = k.vol(x, (p) => { if (k.random() < 0.02) on = on === 1 ? 0.12 : 1; return h.stutter || p < 0.5 ? on : 1; }); }
      k.add(k.vol(x, h.v), 0, side ? 0.4 : 0.25, side);
    }
    if (h.air) k.add(k.vol(k.filt(k.noise(d, 'pink'), 'band', times(h.m, 1600), 0.8), h.v), 0, h.air);
    if (h.m[0] !== h.m.at(-1)) tick(k, { at: 0, f: 1700, body: 280, gain: 0.6 });
    k.room(0.12, 0.7);
  },

  // ---- space and science fiction ----
  zap(k, h) {
    if (h.charge) k.add(k.swell(k.osc(h.charge, [h.f[0] * 0.2, h.f[0] * 0.8], h.w === 'square' ? 'triangle' : h.w), 0.97, 2, 1), 0, 0.35);
    h.at.forEach((at, i) => {
      const x = k.osc(h.d, h.f.length === 2 ? (p) => h.f[1] + (h.f[0] - h.f[1]) * Math.exp(-p * 6) : h.f, h.w, h.fm ? { fm: { ratio: h.fm[0], index: [h.fm[1], 0.3] } } : {}), g = h.fade ? 0.6 ** i : 1;
      k.add(k.hit(k.filt(x, 'low', [9000, 1800]), 0.001), at, 0.6 * g, h.at.length > 2 ? (i % 2 ? 0.4 : -0.4) : 0);
      if (h.n) k.add(k.hit(k.filt(k.noise(h.d * 0.8, 'pink'), 'band', [3000, 300], 0.7), 0.001), at, h.n * g);
    });
    if (h.echo) k.echo(h.echo, 0.5); else k.room(0.1, 0.5);
  },
  craft(k, h) {
    const T = k.seconds, d = T * 0.97, bend = (p) => 0.62 + 0.76 / (1 + Math.exp((p - 0.5) * 14));
    const f = { pass: bend, up: (p) => 0.5 + p * p * 1.9, down: (p) => 2.2 - 1.75 * Math.sqrt(p), stay: () => 1, jump: (p) => (p < 0.6 ? 0.6 + p : 1.2 + ((p - 0.6) / 0.4) ** 2 * 9) }[h.m];
    const v = { pass: (p) => Math.exp(-(((p - 0.5) * 4.2) ** 2)), up: (p) => Math.min(1, p * 5) * (1 - p) ** 0.7, down: (p) => p ** 0.6 * Math.min(1, (1 - p) * 6), stay: (p) => Math.min(1, p * 6, (1 - p) * 6), jump: (p) => (p < 0.88 ? 0.2 + p * 0.9 : ((1 - p) / 0.12) ** 2) }[h.m];
    const pan = h.m === 'pass' ? [-1, 1] : 0, shake = h.trem ? (x) => k.vol(x, (p) => 0.6 + 0.4 * Math.sin(p * d * h.trem * 6.28)) : (x) => x;
    for (const c of [1, 1.007, 1.5]) k.add(k.vol(shake(k.filt(k.osc(d, (p) => h.f * c * f(p), h.w, h.wob ? { vib: { rate: h.trem, depth: h.wob } } : {}), 'low', (p) => h.hi * Math.min(3, f(p)), 1.2)), v), 0, c === 1.5 ? 0.2 : 0.4, pan);
    k.add(k.vol(k.filt(k.noise(d, 'pink'), 'band', (p) => Math.min(9000, h.hi * f(p)), 0.8), v), 0, h.air, pan);
    if (h.m === 'jump') { thump(k, T * 0.86, 0.3, 2000, 1.6); }
    k.room(0.2, 1);
  },
  field(k, h) {
    const T = k.seconds, d = T * 0.97, trem = h.trem ? (x) => k.vol(x, (p) => 0.5 + 0.5 * Math.sin(p * d * h.trem * 6.28)) : (x) => x;
    for (const [c, side] of [[1, -0.7], [1.01, 0.7]]) k.add(k.vol(trem(k.osc(d, times(h.m, h.f * c), 'sine', { fm: { ratio: h.r, index: [h.i * 0.4, h.i, h.i * 0.5] } })), h.v), 0, 0.45, side);
    k.add(k.vol(trem(k.filt(k.noise(d), 'band', times(h.m, h.n), 3)), h.v), 0, 0.7, [-0.6, 0.6]);
    k.room(0.28, 1.2);
  },

  // ---- retro games ----
  arcade(k, h) {
    const P = h.b.p || 1, S = h.t || 1, tidy = (x) => (h.crush ? k.crush(x, h.crush, 4) : x);
    let t = 0;
    const seq = h.n || h.f || h.noise;
    if (h.noise) { const d = h.d[0] * S; k.add(tidy(k.hit(k.crush(k.noise(d), h.noise.map((x) => x / P), 3), 0.001, 0.7)), 0, 0.7); if (h.w !== 'square') k.add(k.hit(k.osc(d, [160 * P, 40 * P], h.w), 0.001), 0, 0.6); }
    else seq.forEach((v, i) => {
      const d = (h.d[i] ?? h.d.at(-1)) * S, last = i === seq.length - 1, f = Array.isArray(v) ? times(v, P) : k.midi(v) * P;
      k.add(tidy(k.hit(k.filt(k.osc(last ? d * 1.6 : d, f, h.w), 'low', 6500), 0.001, last ? 0.8 : 0.45)), t, h.w === 'triangle' ? 0.7 : 0.4);
      t += d;
    });
    if (h.n2) k.add(k.hit(k.crush(k.noise(0.2 * S), 12, 3), 0.001), 0, 0.35);
    if (h.echo) k.echo(h.echo, 0.4);
  },

  // ---- drums ----
  drum(k, h) {
    stroke(k, h, 0, 0.9);
    if (h.dirt) { kick(k, { d: 0.16, from: 260, to: 70, gain: 1, dirt: 4 }); k.add(k.hit(k.noise(0.012), 0.0003), 0, 0.9); }
    if (h.r) k.room(h.r, h.l, 3800);
  },
  fill(k, h) {
    const gap = h.b.g, n = h.b.n, one = { ...h, g: h.a.g };
    for (let i = 0, t = 0; i < n; i++) {
      const p = i / Math.max(1, n - 1), last = i === n - 1, accent = last ? 1 : h.beat ? (i % h.beat === 0 ? 0.9 : 0.5) : n > 12 ? 0.35 + p * 0.5 : 0.85;
      stroke(k, one, t, accent * k.between(0.93, 1), h.fall ? 1.2 - p * 0.55 : h.alt && i % 2 ? h.alt : 1, h.fall ? -0.5 + p : i % 2 ? 0.15 : -0.15);
      t += Array.isArray(gap) ? gap[0] * (gap[1] / gap[0]) ** p : gap;
    }
    k.room(0.14, 0.6);
  },

  // ---- everyday ----
  steps(k, h) {
    for (let i = 0; i < h.n0; i++) {
      const at = i * (h.gap || 0) * k.between(0.96, 1.04) + 0.01, p = (h.low || 1) * k.between(0.92, 1.08), g = (h.hard || 1) * (i % 2 ? 0.92 : 1), pan = i % 2 ? 0.16 : -0.16;
      for (const [o, share] of h.hard > 1 ? [[0, 1]] : [[0, 0.7], [0.075 / (h.low || 1), 1]]) { // heel, then toe
        k.add(k.hit(k.filt(k.noise(h.d * 0.6, 'pink'), 'low', h.n * p * (h.quiet ? 0.6 : 1)), h.soft ? 0.006 : 0.0008), at + o, g * share * h.g * 1.2, pan);
        k.add(k.hit(k.osc(0.07, [h.f * p * 0.6, h.f * p * 0.3]), 0.001), at + o, g * share * (h.soft ? 0.35 : 0.6), pan);
        if (h.m) k.add(k.ring(h.m.map((f, j) => [f * p, 0.5 / (j + 1), h.ring || 0.07])), at + o, g * share * 0.45, pan);
      }
      for (let j = 0; j < (h.grit || 0); j++) k.add(k.hit(k.filt(k.noise(k.between(0.004, 0.014)), 'band', k.between(h.n * 0.6, h.n * 1.8), 1.3), 0.0004), at + k.random() ** 1.3 * h.d * 1.3, g * k.between(0.1, 0.45), pan + k.between(-0.2, 0.2));
      if (h.wet) for (let j = 0; j < 5; j++) k.add(k.hit(k.osc(0.03, [k.between(700, 1500), k.between(1500, 3000)]), 0.002), at + 0.03 + k.random() * 0.13, g * 0.13, pan);
    }
    k.room(h.quiet ? 0.03 : 0.09, 0.35, 3000);
  },
  paper(k, h) {
    const T = k.seconds, bit = (at, g, d = h.d) => { const x = k.hit(k.filt(k.noise(k.between(d * 0.5, d * 1.6)), 'band', k.between(h.lo, h.hi), 1.1), 0.0005); k.add(x, at, g, k.between(-0.4, 0.4)); };
    if (h.k === 'crumple') { for (let i = 0; i < h.n; i++) { const at = k.random() * T * 0.88; bit(at, k.between(0.15, 0.8) * (0.45 + 0.55 * Math.sin((at / T) * 9) ** 2) * (h.soft ? 0.6 : 1)); } if (h.soft) air(k, { d: T * 0.9, f: [h.lo, h.hi, h.lo], q: 0.6, gain: 0.3, colour: 'white', hiss: 0 }); }
    else if (h.k === 'tear') { k.add(k.vol(k.filt(k.noise(T * 0.85), 'band', [h.lo, h.hi], 0.8), (p) => Math.min(1, p * 12) * (0.35 + 0.65 * Math.abs(Math.sin(p * T * 170))) * (1 - p) ** 0.35), 0, 0.7, [-0.4, 0.4]); for (let i = 0; i < h.n; i++) bit((i / h.n) * T * 0.8, k.between(0.2, 0.6), h.d * 0.5); }
    else if (h.k === 'flip') { air(k, { d: T * 0.75, top: 0.55, f: [h.lo, h.hi], q: 0.6, colour: 'white', hiss: 0, pan: [0.5, -0.5] }); for (let i = 0; i < 12; i++) bit(0.05 + k.random() * T * 0.6, k.between(0.15, 0.4)); thump(k, T * 0.72, 0.06, h.lo, 0.8, -0.4); }
    else k.add(k.vol(k.filt(k.noise(T * 0.92, 'pink'), 'band', [h.lo, h.lo * 1.7, h.lo * 1.2], 0.7), (p) => Math.min(1, p * 9, (1 - p) * 7) * (0.7 + 0.3 * Math.sin(p * T * 60))), 0, 1.2, [-0.5, 0.5]);
    if (h.tone) k.add(k.vol(k.osc(T * 0.6, [380, 900], 'saw'), [0.02, 0.6, 1, 0.02]), 0.02, 0.12);
    if (h.body) thump(k, T * 0.1, 0.12, h.body * 2, 0.9);
    k.room(0.05, 0.25);
  },
  mechanism(k, h) {
    const P = h.b.p || 1, S = h.t2 || 1, start = 0.005;
    for (const at0 of h.at) {
      const click = (at, f, g) => { tick(k, { at: start + at0 + at * S, f: f * P, body: f * P * 0.22, gain: g, d: h.heavy ? 0.05 : 0.026 }); if (h.low) thump(k, start + at0 + at * S, 0.05, h.low * 3 * P, g * 0.8); };
      if (Array.isArray(h.t)) h.t.forEach(([at, f, g]) => click(at, f, g));
      else if (h.t === 'zip') { const n = h.few ? 9 : 44, d = 0.3 * S; for (let i = 0; i < n; i++) k.add(k.hit(k.filt(k.noise(0.008), 'band', h.f * P * (0.8 + (i / n) * 0.6), 2.4), 0.0003), start + at0 + (i / n) * d, k.between(0.6, 1), -0.3 + (i / n) * 0.6); }
      else if (h.t === 'rail') { k.add(k.vol(k.filt(k.noise(0.26 * S, 'pink'), 'band', [h.f * P, h.f * P * 1.6], 1.2), (p) => Math.min(1, p * 8, (1 - p) * 8) * (0.7 + 0.3 * Math.sin(p * S * 80))), start + at0, 1); click(0.27, 900, 1.2); }
      else { air(k, { at: start + at0, d: 0.13 * S, top: 0.7, f: [h.f * 0.7 * P, h.f * 1.4 * P], q: 3, colour: 'white', hiss: 0 }); click(0.12, h.f, 1); }
      if (h.hiss) air(k, { at: start + at0 + 0.09 * S, d: 0.3 * S, top: 0.15, f: [h.hiss, h.hiss * 0.6], q: 0.6, gain: 0.35, hiss: 0 });
    }
    if (h.heavy) kick(k, { at: start, d: 0.2, from: 120, to: 60, gain: 0.7 });
    k.room(h.heavy ? 0.2 : 0.07, 0.35, 3500);
  },
  clock(k, h) {
    const T = k.seconds, until = T * (h.n < 1 ? h.n : 0.97), r = h.r * (h.b.k || 1);
    for (let t = 0.004, i = 0; t < until - 0.05; i++) {
      const p = i % 2 ? h.alt : 1, g = h.first && i % 4 === 0 ? h.first : 0.9;
      if (h.beep) k.add(k.vol(k.filt(k.osc(h.d, h.f, 'square'), 'low', 6000), [0.05, 1, 1, 0.05]), t, 0.5);
      else { k.add(k.ring([[h.f * p, 0.7, h.d], [h.f * 1.6 * p, 0.4, h.d * 0.7], [h.f * 0.52 * p, 0.4, h.d * 1.3]], 0.0004), t, g); k.add(k.hit(k.filt(k.noise(0.006), 'high', 2500), 0.0003), t, g * 0.4); }
      if (h.low) thump(k, t, 0.08, h.low * 2, 0.9);
      t += h.up ? (1 / r) * 0.12 ** (t / until) : 1 / r;
    }
    if (h.bell) for (const o of [0, 0.28]) k.add(k.ring([[1760, 0.7, 1.1], [3520 * 1.02, 0.35, 0.7], [5900, 0.15, 0.3]]), until + o, 0.55);
    if (h.stop) tick(k, { at: until, f: 900, body: 200, gain: 1 });
    k.room(h.room ? 0.35 : 0.1, h.room ? 1.2 : 0.4, 5000);
  },
  crowd(k, h) {
    const T = k.seconds, many = h.n > 20;
    for (let who = 0; who < h.n; who++) {
      const pan = h.n > 1 ? k.between(-0.95, 0.95) : 0, f = k.between(850, 2100), r = h.r0 * (h.sync ? 1 : k.between(0.8, 1.25)), late = h.sync ? k.between(0, many ? 0.05 : 0.02) : k.random() / r, near = h.n > 1 ? k.between(0.3, 1) : 1;
      for (let t = late; t < T * 0.94; t += (1 / r) * (h.sync ? 1 : k.between(0.88, 1.12))) {
        const p = t / T, g = Math.min(1, p * 8 + (h.n < 6 ? 1 : 0.15)) * Math.min(1, (1 - p) * (h.sync ? 8 : 2.6)) * near * h.g;
        k.add(k.hit(k.filt(k.noise(0.03), 'band', f * k.between(0.94, 1.06), 1.4), 0.0006), t, g * (many ? 0.6 : 1), pan);
      }
    }
    if (h.cheer) k.add(k.vol(k.filt(k.noise(T * 0.96, 'pink'), 'band', [700, 1300, 900], 1), (p) => Math.min(1, p * 6, (1 - p) * 2.4) * (0.75 + 0.25 * Math.sin(p * T * 5))), 0, 2.4);
    k.room(h.r || 0.1, 0.5 + (h.r || 0) * 3, 4200);
  },

  // ---- nature ----
  rain(k, h) {
    const T = k.seconds, v = (p) => (h.v ? h.v[0] + (h.v[1] - h.v[0]) * p : 1) * Math.min(1, p * T * 2.5, (1 - p) * T * 1.6), wall = (x) => (h.muffled ? k.filt(x, 'low', h.muffled) : x);
    for (const side of [-0.7, 0.7]) k.add(k.vol(wall(k.filt(k.noise(T, 'pink'), 'band', h.f * (side > 0 ? 1.12 : 0.9), 0.5)), v), 0, h.g * 1.6, side);
    const drops = Math.min(2600, Math.round(h.n * T));
    for (let i = 0; i < drops; i++) {
      const at = k.random() * T * 0.98, f = k.between(h.f * 0.6, h.f * 2), g = k.between(0.04, 0.3) * v(at / T);
      if (g < 0.01) continue;
      k.add(h.ring ? k.ring([[f, 1, h.d], [f * 1.7, 0.4, h.d * 0.6]], 0.0004) : k.hit(k.filt(k.noise(h.d), 'band', f, 2), 0.0004), at, g, k.between(-0.9, 0.9));
    }
    if (h.thunder) { for (let i = 0; i < 6; i++) k.add(k.swell(k.filt(k.noise(1.6, 'brown'), 'low', 190), 0.2, 1, 1.6), T * 0.35 + i * 0.3 * k.random(), 7, k.between(-0.5, 0.5)); }
    k.room(0.06, 0.4, 5000);
  },
  wind(k, h) {
    const T = k.seconds, a = k.between(0.5, 1.1), b = k.between(1.4, 2.2), edge = (p) => Math.min(1, p * T * 1.4, (1 - p) * T * 1.1) * (h.v ? h.v[0] + (h.v[1] - h.v[0]) * p : 1);
    const move = (p) => (h.gust ? Math.sin(Math.PI * p) ** 2 : 0.5 + 0.28 * Math.sin(p * T * a + 1) + 0.22 * Math.sin(p * T * b));
    for (const side of [-0.6, 0.6]) k.add(k.vol(k.filt(k.noise(T, 'pink'), 'band', (p) => h.f * (0.6 + move(p) * (0.4 + h.w)) * (side > 0 ? 1.07 : 0.95), h.q), (p) => edge(p) * (0.3 + 0.7 * move(p))), 0, h.q > 4 ? 2.6 : 1.4, side);
    if (h.howl) for (const c of [1, 1.51]) k.add(k.vol(k.filt(k.noise(T), 'band', (p) => 420 * c * (0.8 + move(p) * 0.7), 30), (p) => edge(p) * move(p) ** 2), 0, 16, c > 1 ? 0.4 : -0.4);
    if (h.a.low) k.add(k.vol(k.filt(k.noise(T, 'brown'), 'low', 140), (p) => edge(p) * move(p)), 0, 1.5);
    if (h.room) k.room(0.5, 1.8, 1400);
  },
  thunder(k, h) {
    const T = k.seconds, P = h.p || 1, clapOf = (t0, g) => {
      if (h.crack) { k.add(k.hit(k.filt(k.noise(0.35), 'band', [4200 * P, 500 * P], 0.6), 0.001), t0, h.crack * g); for (let i = 0; i < 9; i++) k.add(k.hit(k.noise(0.012), 0.0004), t0 + k.random() * 0.16, h.crack * g * 0.6, k.between(-0.6, 0.6)); }
      for (let i = 0; i < h.n; i++) { const at = t0 + (i / h.n) * T * 0.5 * k.between(0.7, 1.2), d = k.between(0.6, 1.5); k.add(k.swell(k.filt(k.noise(d, 'brown'), 'low', [h.f * P * k.between(0.7, 1.3), h.f * P * 0.35]), 0.12, 1, 1.8), at, g * 2 * (1 - (i / h.n) * 0.55), k.between(-0.7, 0.7)); }
    };
    clapOf(0, 1);
    if (h.twice) clapOf(T * 0.42, 0.8);
    if (h.echo) k.echo(h.echo, 0.45);
    if (h.rain) k.add(k.vol(k.filt(k.noise(T, 'pink'), 'band', 2600, 0.5), (p) => Math.min(1, p * 5, (1 - p) * 5)), 0, 0.35);
    k.room(0.35, 2.4, 900);
  },
  fire(k, h) {
    const T = k.seconds, v = (p) => (h.v ? h.v[0] * (h.v[1] / h.v[0]) ** p : h.flare ? Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 1.5 : 1) * Math.min(1, p * T * 3, (1 - p) * T * 2);
    k.add(k.vol(k.filt(k.noise(T, 'brown'), 'low', h.flare ? [h.f, h.f * 5, h.f] : h.f), (p) => v(p) * (0.6 + 0.25 * Math.sin(p * T * 9) + 0.15 * Math.sin(p * T * 23))), 0, h.g * 2.6);
    for (let i = 0; i < h.n * T; i++) { const at = k.random() * T * 0.96, f = k.between(900, 5200) * (h.muffled ? 0.45 : 1); k.add(k.hit(k.filt(k.noise(k.between(0.003, 0.018)), 'band', f, 1.3), 0.0003), at, k.random() ** 2 * 1.1 * v(at / T) + 0.02, k.between(-0.6, 0.6)); }
    if (h.hiss) k.add(k.swell(k.filt(k.noise(T * 0.7), 'band', Math.max(1500, 9000 - h.f * 10), 0.7), 0.12, 1, 2), T * 0.05, 0.5);
    k.room(0.05, 0.3, 3000);
  },
  animal(k, h) {
    const T = k.seconds, call = (t0, P, g, pan) => {
      const f = times(h.f, P), n = h.n || 1, gap = h.k === 'hoot' ? h.d * 1.5 : h.k === 'chirp' ? h.d * 1.6 : h.d * 1.35;
      for (let i = 0; i < n; i++) {
        const at = t0 + i * gap, q = i && h.a.g ? h.a.g : 1;
        if (at > T - 0.05) break;
        let x;
        if (h.k === 'chirp') x = k.swell(k.osc(h.d, times(f, k.between(0.94, 1.08))), 0.4, 0.8, 1);
        else if (h.k === 'trill') x = k.vol(k.osc(h.d, (p) => (Math.sin(p * h.d * h.a.r * 6.28) > 0 ? f[1] : f[0])), (p) => Math.sin(Math.PI * p) ** 0.6 * (0.35 + 0.65 * Math.abs(Math.sin(p * h.d * h.a.r * 3.14))));
        else if (h.k === 'hoot') x = k.vol(k.osc(h.d, times(f, q), 'sine', { vib: { rate: 6, depth: 0.008 } }), [0.03, 0.9, 1, 0.8, 0.02]);
        else if (h.k === 'cry') x = k.vol(k.filt(k.osc(h.d, f, 'saw'), 'band', times(f, 2.2), 1.4), [0.05, 1, 0.9, 0.02]);
        else x = k.vol(k.filt(k.osc(h.d, f, 'saw'), 'band', f[0] * 2.6, 1.6), (p) => Math.sin(Math.PI * p) ** 0.5 * (0.4 + 0.6 * Math.abs(Math.sin(p * h.d * (h.a.r || 70) * 3.14))));
        k.add(dull(k, h, x, h.f[0] * 1.3), at, g, pan);
      }
    };
    if (h.many) for (let i = 0; i < h.t; i++) call(k.random() * T * 0.75, k.between(0.82, 1.2), k.between(0.15, 0.6), k.between(-1, 1));
    else for (let i = 0; i < h.t; i++) call(0.01 + (i * T) / h.t, i && h.other ? h.other : 1, i && h.other ? 0.45 : 0.8, i && h.other ? 0.8 : h.other ? -0.4 : 0);
    k.room(h.far ? 0.7 : 0.14, h.far ? 1.8 : 0.8, 5000);
  },

  // ---- water ----
  drip(k, h) {
    h.at.forEach((at, i) => {
      const f = h.f * (h.step ? h.step ** i : k.between(0.92, 1.1));
      k.add(k.hit(k.osc(h.d, (p) => f * (1 + (h.up - 1) * p ** 1.5)), 0.004), at + 0.012, 0.9, h.at.length > 1 ? k.between(-0.35, 0.35) : 0);
      if (h.n) k.add(k.hit(k.filt(k.noise(0.02), 'band', h.n, 1), 0.0005), at, 0.4);
    });
    k.room(h.r || 0.15, h.l || 0.5, 5000);
  },
  liquid(k, h) {
    const T = k.seconds, P = h.p || 1, f = h.f * P, drop = (at, g, lo = 0.6, hi = 2.6) => { const x = f * k.between(lo, hi), d = k.between(0.02, 0.08) / Math.sqrt(P); k.add(k.hit(k.osc(d, [x, x * k.between(1.3, 2.2)]), 0.003), at, g, k.between(-0.8, 0.8)); };
    const N = Math.round(h.n * (h.k === 'splash' ? Math.sqrt(T / 2) : T / 2)), edge = (p) => Math.min(1, p * T * 6, (1 - p) * T * 3);
    if (h.k === 'splash') {
      k.add(k.swell(k.filt(k.noise(T * 0.6, 'pink'), 'band', [f * 2.2, f], 0.6), 0.06, 1, 2), 0, 1.6);
      if (h.body) k.add(k.hit(k.osc(0.3, [h.body * 1.8, h.body]), 0.003), 0, 0.9);
      for (let i = 0; i < N; i++) { const at = 0.03 + k.random() ** 1.6 * T * 0.85; drop(at, k.between(0.08, 0.3) * (1 - at / T)); }
    } else if (h.k === 'waves') {
      const n = Math.max(1, Math.round(T / 2.6));
      for (let i = 0; i < n; i++) k.add(k.swell(k.filt(k.noise((T / n) * 0.98, 'pink'), 'band', [f * 0.5, f * 2.6, f * 1.4], 0.5), 0.4, 1.6, 1.4), (i * T) / n, 1.4, i % 2 ? [0.6, -0.4] : [-0.6, 0.4]);
    } else {
      if (h.k !== 'bubbles') k.add(k.vol(k.filt(k.noise(T, 'pink'), h.k === 'under' ? 'low' : 'band', h.k === 'pour' ? [f, f * 1.8] : f, 0.6), edge), 0, h.k === 'under' ? 1.8 : 0.7);
      if (h.hiss) k.add(k.vol(k.filt(k.noise(T, 'pink'), 'band', 2600, 0.5), edge), 0, h.hiss);
      for (let i = 0; i < N; i++) { const at = k.random() * T * 0.93, lift = h.k === 'pour' ? 1 + (at / T) * 0.8 : 1; drop(at, k.between(0.12, 0.5), 0.6 * lift, 2 * lift); }
    }
    k.room(h.k === 'under' ? 0.4 : 0.12, h.k === 'under' ? 1.4 : 0.5, h.k === 'under' ? 900 : 5000);
  },

  // ---- vehicles and machines ----
  engine(k, h) {
    const T = k.seconds, d = T * 0.97, bend = (p) => 0.86 + 0.3 / (1 + Math.exp((p - 0.5) * 16));
    const f = { start: (p) => (p < 0.35 ? 0.42 : 1 + 0.9 * Math.exp(-(((p - 0.48) * 9) ** 2))), idle: () => 1, rev: (p) => 1 + p ** 1.4 * 2.3, pass: (p) => 2.3 * bend(p), stop: (p) => 1.8 - 1.45 * p }[h.m];
    const v = { start: (p) => (p < 0.35 ? 0.35 + 0.35 * Math.max(0, Math.sin(p * T * 30)) : 1) * Math.min(1, (1 - p) * 8), idle: (p) => Math.min(1, p * 12, (1 - p) * 8), rev: (p) => Math.min(1, p * 8 + 0.2) * (0.6 + p * 0.4) * Math.min(1, (1 - p) * 14), pass: (p) => Math.exp(-(((p - 0.5) * 4.4) ** 2)), stop: (p) => (1 - p) ** 0.7 }[h.m];
    const pan = h.m === 'pass' ? [-1, 1] : 0, fire = (x) => k.vol(x, (p) => 1 - h.r * 0.6 + h.r * 0.6 * Math.sin(p * d * h.f * 0.5 * 6.28 * 0.25));
    for (const [c, g] of [[1, 0.6], [0.502, 0.5], [1.51, 0.22]]) k.add(k.vol(fire(k.drive(k.filt(k.osc(d, (p) => h.f * 2 * c * f(p), 'saw', { vib: { rate: 13, depth: 0.012 } }), 'low', (p) => h.a.h * (0.5 + f(p) * 0.5), 1), 1 + h.r * 4)), v), 0, g, pan);
    k.add(k.vol(k.filt(k.noise(d, 'pink'), 'band', (p) => h.a.h * f(p), 0.7), v), 0, h.air ? 1 : 0.4, pan);
    if (h.wet) k.add(k.vol(k.filt(k.noise(d, 'pink'), 'band', 700, 0.6), v), 0, 0.9);
    k.room(0.08, 0.4, 2400);
  },
  tool(k, h) {
    const T = k.seconds, d = T * 0.97;
    const parts = h.burst ? Array.from({ length: h.burst }, (_, i) => [(i * d) / h.burst, (d / h.burst) * 0.72]) : [[0, d]];
    for (const [at, len] of parts) {
      const v = h.burst ? [0.03, 1, 1, 0.02] : h.v, trem = h.trem ? (x) => k.vol(x, (p) => 0.6 + 0.4 * Math.sin(p * len * h.trem * 6.28)) : (x) => x;
      for (const [c, side] of [[1, -0.3], [1.012, 0.3], [2.01, 0]]) k.add(k.vol(trem(k.filt(k.osc(len, times(h.m, h.f * c), h.w), 'low', times(h.m, h.h), 1)), v), at, side ? 0.35 : 0.18, side);
      k.add(k.vol(trem(k.filt(k.noise(len, 'pink'), 'band', times(h.m, h.h * 0.7), 0.7)), v), at, h.n * 0.7);
      if (h.tick) for (let t = 0.02, i = 0; t < len - 0.03; t += 1 / h.tick, i++) tick(k, { at: at + t, f: i % 2 ? 2100 : 1600, body: 260, gain: h.burst ? 0.8 : 0.8 * Math.min(1, list(h.v)[Math.min(h.v.length - 1, Math.floor((t / len) * h.v.length))] + 0.1) });
    }
    k.room(0.08, 0.35, 3500);
  },
  horn(k, h) {
    for (const [at, d] of h.at) {
      if (h.ring) { for (let i = 0; i < Math.max(1, Math.round(d / 0.12)); i++) k.add(dull(k, h, k.ring(h.ring.map((f, j) => [f, 0.7 / (j + 1), 0.4 - j * 0.1]))), at + i * 0.12, 0.6); continue; }
      for (const f of h.f) k.add(dull(k, h, k.vol(k.filt(k.osc(d, h.bend ? [f, f * 1.08, f * h.bend] : f, h.w, { vib: { rate: 5, depth: 0.002 } }), 'low', h.h), h.slow ? [0.02, 0.7, 1, 1, 0.02] : (p) => Math.min(1, p * d * 60, (1 - p) * d * 40))), at, 0.8 / h.f.length);
      if (h.air) k.add(k.vol(k.filt(k.noise(d), 'band', 1700, 1), [0.05, 1, 1, 0.03]), at, h.air);
    }
    if (h.far) distance(k, h); else k.room(0.12, 0.6, 3500);
  },

  // ---- scary and tense ----
  drone(k, h) {
    const T = k.seconds, edge = (p) => Math.min(1, p * T * 1.2, (1 - p) * T * 1.2) * (h.v ? h.v[0] * (h.v[1] / h.v[0]) ** p : 1) * (h.trem ? 0.3 + 0.7 * (0.5 - 0.5 * Math.cos(p * T * h.trem * 6.28)) : 1);
    h.n.forEach((n, i) => { for (const c of [0.996, 1.005]) k.add(k.vol(k.filt(k.osc(T, k.midi(n) * c, h.w, h.vib ? { vib: { rate: h.vib + i * 0.7, depth: 0.012 } } : {}), 'low', (p) => h.f * (1 + 0.5 * Math.sin(p * T * (0.7 + i * 0.3) + i)), h.q || 1), edge), 0, 0.5 / Math.sqrt(h.n.length), c > 1 ? 0.7 : -0.7); });
    k.add(k.vol(k.filt(k.noise(T, 'brown'), 'low', 160), edge), 0, 0.5);
    if (h.hiss) for (let t = 0.3; t < T - 1; t += k.between(0.35, 0.9)) k.add(k.swell(k.filt(k.noise(k.between(0.2, 0.6)), 'band', k.between(1900, 5200), 3), 0.4, 1.5, 1.8), t, 1.7, k.between(-1, 1));
    k.room(0.3, 1.8, 2600);
  },
  scare(k, h) {
    const T = k.seconds, hits = h.at || [0], d = h.at ? 0.26 : T * 0.85, m = h.m || [1, 1];
    for (const at of hits) {
      if (h.k === 'tones') for (const n of h.n) k.add(k.vol(k.filt(k.osc(d, times(m, k.midi(n) * k.between(0.99, 1.01)), h.w, { vib: { rate: 8, depth: 0.012 } }), 'low', h.f), [0.3, 1, 0.9, 0.7, 0.01]), at, 0.3, k.between(-0.8, 0.8));
      else if (h.k === 'piano') for (const n of h.n) for (const [c, g] of [[1, 1], [2.01, 0.6], [3.03, 0.4], [4.1, 0.25]]) k.add(k.hit(k.osc(d, times(m, k.midi(n) * c)), 0.002, 0.9), at, 0.24 * g, k.between(-0.5, 0.5));
      else if (h.k === 'scrape') for (const c of [1, 1.31, 1.83, 2.4]) k.add(k.vol(k.filt(k.noise(d), 'band', times(h.f, c * m[0]).map((x, i, all) => (i === all.length - 1 ? (x * m[1]) / m[0] : x)), 18), (p) => Math.sin(Math.PI * p) * (0.4 + 0.6 * Math.abs(Math.sin(p * d * 130)))), at, 2.2, k.between(-0.5, 0.5));
      else if (h.k === 'ring') for (const [i, f] of h.p.entries()) k.add(k.hit(k.osc(d * (1 - i * 0.08), times(m, f)), 0.001), at, 0.4 / (1 + i * 0.3), i % 2 ? 0.4 : -0.4);
      else k.add(k.vol(k.filt(k.osc(d, [h.f[0] * m[0], h.f[1], h.f[1] * m[1]], 'saw', { vib: { rate: 26, depth: 0.05 }, fm: { ratio: 1.03, index: 2 } }), 'band', [1500, 3600, 2600], 0.9), [0.05, 1, 1, 0.6, 0.01]), at, 1);
      thump(k, at, 0.2, 700, 0.8);
    }
    k.room(0.3, 1.4, 4200);
  },
  pulse(k, h) {
    const T = k.seconds, until = T * (h.stop || 0.95);
    for (let t = 0.005, i = 0; t < until - 0.1; i++) {
      const p = t / until, gap = every(h.r, p), near = Array.isArray(h.r) ? 0.6 + p * 0.4 : 1;
      if (h.k === 'heart') for (const [o, g] of [[0, 1], [Math.min(0.24, gap * 0.3), 0.7]]) { k.add(k.hit(k.osc(0.2, [h.f * 1.5, h.f * 0.75]), 0.006), t + o, g * near); thump(k, t + o, 0.09, 190, g * 1.3 * near); }
      else if (h.k === 'bass') k.add(k.hit(k.filt(k.osc(Math.min(0.5, gap * 0.9), h.f, 'saw'), 'low', [420, 90], 2), 0.006, 0.8), t, near);
      else if (h.k === 'drum') { k.add(k.hit(k.osc(0.35, [h.f * 1.7, h.f]), 0.002), t, near); thump(k, t, 0.06, 900, 0.5 * near); }
      else if (h.k === 'tick') k.add(k.ring([[h.f * (i % 2 ? 0.86 : 1), 0.8, 0.03], [h.f * 1.6, 0.4, 0.02]], 0.0004), t, near);
      else if (h.k === 'breath') k.add(k.swell(k.filt(k.noise(gap * 0.75, 'pink'), 'band', i % 2 ? [h.f * 1.1, h.f * 0.7] : [h.f * 0.8, h.f * 1.5], 1.4), 0.45, 1.4, 1.6), t, i % 2 ? 1 : 0.75);
      else k.add(string(k, h.f * (i % 4 === 3 ? 1.189 : 1), 0.16, { bright: 0.3 }), t, 1.6 * near);
      t += gap;
    }
    k.room(h.stop ? 0.3 : 0.12, h.stop ? 1.6 : 0.6, 1800);
  },

  // ---- short melodies and stings ----
  chord(k, h) {
    h.n.forEach((n, i) => note(k, h.v, h.v === 'glass' ? n + 12 : n, i * (h.g || 0.004), { d: h.v === 'pluck' || h.v === 'piano' ? 1.5 : 2, gain: 0.8 / Math.sqrt(h.n.length), pan: (i / (h.n.length - 1) - 0.5) * 0.9 }));
    k.room(0.24, 1.5, 5200);
  },
};
