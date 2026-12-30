/*
 * The big library of ready-made animations, next to the 100 of moves.js: built from parts. An entrance
 * is a way to travel, grow, turn or be uncovered, with something that goes along (blur, a spin, a glitch).
 * The same parts backwards are the exits. Loops are a path or a rhythm on one property; moments are a
 * kind of beat on one property. Every id is made from its parts, so it never changes; npm run check:moves
 * makes sure that no two look the same.
 *
 * f is written like in moves.js: in and out f(q, s, d, p), loops f(a, s, d, n, k), moments f(p, s, d).
 */
const TAU = Math.PI * 2, { abs, cos, floor, max, min, pow, sin } = Math;
const noise = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return (v - floor(v)) * 2 - 1; };
const quick = (p, n = 5) => min(1, p * n);
const frac = (n) => n - floor(n);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Several parts at once: what they add is added, what they scale is multiplied. */
const both = (...parts) => (...a) => {
  const out = {};
  for (const part of parts) {
    const v = part(...a);
    for (const k in v) {
      if (k === 'size' || k === 'sx' || k === 'sy' || k === 'o') out[k] = (out[k] ?? 1) * v[k];
      else if (k === 'cut' || k === 'hx' || k === 'hy' || k === 'phase') out[k] = v[k];
      else out[k] = (out[k] || 0) + v[k];
    }
  }
  return out;
};

// ---- in and out ----------------------------------------------------------------------------------
// the way it moves -> where it comes from (parts of the frame) and its name
const WAYS = [['Up', 0, 1], ['Down', 0, -1], ['Left', 1, 0], ['Right', -1, 0], ['UpLeft', 1, 1], ['UpRight', -1, 1], ['DownLeft', 1, -1], ['DownRight', -1, -1]];
const wayName = (w) => w.replace(/([a-z])([A-Z])/, '$1 $2').toLowerCase();
const show = (n = 5) => (q, s, d, p) => ({ o: quick(p, n) });
const fade = (q) => ({ o: 1 - max(0, q) });

// what can go along: id -> [name, part(x, y): the way it travels, more settings]
const WITH = {
  turn: ['Tilted', (x, y) => (q, s) => ({ r: 28 * s * (x || y) * q })],
  spin: ['Spinning', (x, y) => (q, s) => ({ r: 360 * (x || y) * q * min(1.5, s) }), { dur: 0.9 }],
  grow: ['Growing', () => (q) => ({ size: max(0.02, 1 - 0.85 * q) })],
  land: ['Landing', () => (q, s) => ({ size: max(0.02, 1 + 1.3 * s * q) }), { dur: 0.7 }],
  blur: ['Blurry', () => (q, s) => ({ blur: 38 * s * max(0, q) })],
  rush: ['Rushing', () => (q, s) => ({ zoomBlur: 55 * s * max(0, q), size: 1 + 0.35 * q })],
  lean: ['Leaning 3D', (x, y) => (q, s) => ({ rx: 55 * s * y * q, ry: -55 * s * x * q }), { dur: 0.8 }],
  flip: ['Flipping', (x, y) => (q) => ({ rx: 180 * y * q, ry: x ? -180 * x * q : 0 }), { dur: 0.9 }],
  stretch: ['Stretchy', (x, y) => (q, s) => { const a = 1 + 0.9 * s * abs(q), b = 1 / a; return x && y ? { size: a } : { sx: x ? a : b, sy: y ? a : b }; }],
  glitch: ['Glitchy', () => (q, s, d, p) => ({ glitch: 75 * s * (1 - p), x: 0.025 * s * (1 - p) * noise(floor(p * 15)) })],
  wave: ['Wavy', () => (q, s, d, p) => ({ wave: 16 * s * (1 - p), phase: p * 540 }), { dur: 0.9 }],
  flash: ['Flashing', () => (q, s, d, p) => ({ flash: min(1, 0.9 * s) * (1 - p) })],
  shiver: ['Shivering', () => (q, s, d, p) => ({ x: 0.02 * s * (1 - p) * sin(p * TAU * 7), r: 5 * s * (1 - p) * sin(p * TAU * 7) }), { dur: 0.8 }],
};
const FEEL = { bouncy: ['Bouncy', { ease: 'bouncy', dur: 0.7 }], elastic: ['Elastic', { ease: 'elastic', dur: 1.2 }], bounce: ['Bouncing', { ease: 'bounce', dur: 1 }] };

/** Entrances (sign 1) or exits (sign -1: it goes on the way it moves). */
function travels(way) {
  const list = [], add = (id, name, cat, f, more) => list.push({ id, name, cat, f, dur: 0.6, ...more }), out = way < 0;
  const far = (x, y) => (q, s) => ({ x: way * x * max(1, s) * q, y: way * y * max(1, s) * q });
  const near = (x, y, n = 0.2) => (q, s) => ({ x: way * x * n * s * q, y: way * y * n * s * q });

  for (const [w, x, y] of WAYS) {
    const diagonal = x && y;
    if (diagonal) {
      add(`slide${w}`, `Slide ${wayName(w)}`, 'slide', far(x, y));
      add(`fade${w}`, `Fade ${wayName(w)}`, 'fade', both(near(x, y, 0.13), fade));
    }
    for (const [k, [name, part, more]] of Object.entries(WITH)) {
      add(`${k}Slide${w}`, `${name} slide ${wayName(w)}`, 'slide', both(far(x, y), part(way * x, way * y)), more);
      // close by the same things need no room: for corners the far ones are enough
      if (!diagonal && !['spin', 'flip', 'stretch'].includes(k)) add(`${k}Fade${w}`, `${name} fade ${wayName(w)}`, 'fade', both(near(x, y), part(way * x, way * y), fade), more);
    }
    for (const [k, [name, more]] of Object.entries(FEEL)) add(`${k}Slide${w}`, `${name} slide ${wayName(w)}`, 'slide', far(x, y), more);
    if (!diagonal) for (const [k, [name, more]] of Object.entries(FEEL)) add(`${k}Fade${w}`, `${name} rise ${wayName(w)}`, 'fade', both(near(x, y, 0.32), show(4)), more);
    // paths that are not straight
    const side = x || 1, up = y || 1;
    if (diagonal) add(`arc${w}`, `Swoop ${wayName(w)}`, 'path', (q, s) => { const b = 0.5 * s * sin(q * Math.PI); return { x: way * (x * q + x * b), y: way * (y * q - y * b), r: 24 * x * s * sin(q * Math.PI) }; }, { dur: 0.9 });
    else add(`arc${w}`, `Curve ${wayName(w)}`, 'path', (q, s) => ({ x: way * (x * q + (x ? 0 : 0.45 * s * sin(q * Math.PI))), y: way * (y * q + (y ? 0 : 0.45 * s * sin(q * Math.PI))), r: 20 * s * sin(q * Math.PI) }), { dur: 0.9 });
    add(`zigzag${w}`, `Zigzag ${wayName(w)}`, 'path', (q, s) => { const z = 0.13 * s * (2 * abs(2 * frac(q * 2.5) - 1) - 1) * min(1, q * 5); return { x: way * (x * q) + (y ? z : 0), y: way * (y * q) + (y ? 0 : z) }; }, { dur: 1, ease: 'even' });
    if (!diagonal) {
      add(`hop${w}`, `Hopping ${wayName(w)}`, 'path', (q, s) => { const h = abs(sin(q * Math.PI * 3)); return { x: way * x * q + (y ? 0.12 * h * s : 0), y: way * y * q - (x ? 0.16 * h * s : 0), sy: 1 + 0.12 * h }; }, { dur: 1.1, ease: 'even' });
      add(`loop${w}`, `Loop the loop ${wayName(w)}`, 'path', (q, s) => ({ x: way * x * q + 0.2 * s * sin(q * TAU), y: way * y * q - 0.17 * s * (1 - cos(q * TAU)), r: 360 * side * up * q }), { dur: 1.2 });
      add(`steps${w}`, `Stop motion ${wayName(w)}`, 'digital', (q, s) => { const k = floor(q * 7) / 7; return { x: way * x * k, y: way * y * k, r: 6 * s * noise(floor(q * 7) + 3) * min(1, k * 7) }; }, { dur: 0.9, ease: 'even' });
      add(`tear${w}`, `Signal ${wayName(w)}`, 'digital', (q, s, d, p) => { const k = floor((1 - p) * 9) / 9; return { x: way * x * 0.5 * k * abs(noise(floor(p * 9))), y: way * y * 0.5 * k * abs(noise(floor(p * 9))), glitch: 110 * s * k, o: noise(floor(p * 12) + 2) > 0.45 && p < 0.7 ? 0.1 : quick(p, 8) }; }, { dur: 0.7 });
    }
  }

  // size
  const SIZES = [['tiny', 'Tiny', 0], ['small', 'Small', 0.45], ['big', 'Big', 1.9], ['giant', 'Giant', 3.6]];
  for (const [k, name, from] of SIZES) {
    const size = (q) => ({ size: max(0.02, 1 + (from - 1) * q) }), cat = 'zoom';
    for (const [e, [feel, more]] of Object.entries(FEEL)) add(`${e}${cap(k)}`, `${feel} from ${name.toLowerCase()}`, cat, both(size, show()), more);
    for (const w of ['turn', 'spin', 'blur', 'lean', 'flip', 'glitch', 'wave', 'flash', 'shiver']) {
      const [n, part, more] = WITH[w];
      add(`${w}${cap(k)}`, `${n} from ${name.toLowerCase()}`, w === 'spin' || w === 'turn' ? 'spin' : cat, both(size, part(1, w === 'lean' ? 1 : 0), show(4)), more);
    }
    add(`steps${cap(k)}`, `Stop motion from ${name.toLowerCase()}`, 'digital', (q, s, d, p) => { const n = floor(q * 6) / 6; return { size: max(0.02, 1 + (from - 1) * n), r: 9 * s * noise(floor(q * 6)) * min(1, n * 6), o: quick(p, 8) }; }, { dur: 0.8, ease: 'even' });
  }
  add('doublePop', 'Double pop', 'zoom', (q, s, d, p) => ({ size: p < 0.4 ? 1.15 * sin((p / 0.4) * Math.PI * 0.8) : 1 + 0.35 * s * (1 - p) * sin(((p - 0.4) / 0.6) * TAU), o: quick(p, 8) }), { dur: 0.8 });
  add('balloon', 'Balloon', 'zoom', (q, s, d, p) => { const n = floor(p * 4) / 4 + min(1, frac(p * 4) * 2.4) / 4; return { size: p >= 1 ? 1 : max(0.05, n), o: quick(p, 8) }; }, { dur: 1.1 });
  add('coin', 'Coin', 'spin', (q, s) => ({ ry: 1080 * q, size: max(0.05, 1 - 0.8 * q) }), { dur: 1.4 });
  add('topple', 'Topple', 'spin', (q, s) => ({ r: 90 * q, y: way * 0.35 * q, o: 1 - max(0, q) * 0.9 }), { ease: 'bounce', dur: 1.1 });
  add('whirlwind', 'Whirlwind', 'spin', (q, s) => ({ r: 1080 * q * q, x: 0.28 * s * q * cos(q * 14), y: 0.28 * s * q * sin(q * 14), size: max(0.02, 1 - q) }), { dur: 1.3 });
  for (const [k, name, turns] of [['spiral', 'Spiral', 1], ['spiralBack', 'Spiral the other way', -1]]) add(k, name, 'path', (q, s, d, p) => ({ x: 0.55 * s * q * cos(q * TAU * 1.25 * turns), y: 0.55 * s * q * sin(q * TAU * 1.25 * turns), size: max(0.05, 1 - 0.8 * q), o: quick(p, 6) }), { dur: 1.1 });
  for (const [deg, name] of [[45, 'Slight turn'], [90, 'Quarter turn'], [180, 'Half turn'], [720, 'Two turns']]) for (const [k, side] of [['', 1], ['Back', -1]]) {
    add(`turn${deg}${k}`, `${name}${k ? ' the other way' : ''}`, 'spin', both((q) => ({ r: -deg * side * q }), fade), { dur: 0.4 + deg / 700 });
    if (deg < 720) add(`elasticTurn${deg}${k}`, `Elastic ${name.toLowerCase()}${k ? ' the other way' : ''}`, 'spin', both((q) => ({ r: -deg * side * q }), show(4)), { ease: 'elastic', dur: 1.3 });
  }

  // 3D
  const LEANS = [['Back', 1, 0], ['Forward', -1, 0], ['Left', 0, 1], ['Right', 0, -1], ['BackLeft', 1, 1], ['BackRight', 1, -1], ['ForwardLeft', -1, 1], ['ForwardRight', -1, -1]];
  for (const [w, a, b] of LEANS) {
    const nm = wayName(w), tip = (deg) => (q, s) => ({ rx: deg * a * q, ry: deg * b * q });
    add(`lean3d${w}`, `Lean ${nm}`, 'space', both(tip(38), fade), { dur: 0.8 });
    add(`tumble3d${w}`, `Tumble ${nm}`, 'space', both(tip(180), (q) => ({ size: max(0.05, 1 - 0.7 * q) }), show(6)), { dur: 1 });
    add(`far3d${w}`, `From far ${nm}`, 'space', both(tip(75), (q, s) => ({ size: max(0.03, 1 - 0.95 * q), x: way * 0.4 * b * s * q, y: -way * 0.35 * a * s * q }), show(4)), { dur: 1 });
    add(`elastic3d${w}`, `Elastic lean ${nm}`, 'space', both(tip(62), show(4)), { ease: 'elastic', dur: 1.3 });
    add(`blur3d${w}`, `Blurry lean ${nm}`, 'space', both(tip(70), (q, s) => ({ blur: 34 * s * max(0, q), size: 1 + 0.4 * q }), fade), { dur: 0.8 });
  }
  for (const [w, hx, hy] of [['Left', -1, 0], ['Right', 1, 0], ['Top', 0, -1], ['Bottom', 0, 1]]) {
    const hinge = (deg) => (q) => ({ rx: hy ? deg * -hy * q : 0, ry: hx ? deg * hx * q : 0, hx, hy });
    for (const [e, [feel, more]] of Object.entries(FEEL)) add(`${e}Hinge${w}`, `${feel} hinge ${w.toLowerCase()}`, 'space', both(hinge(92), show(6)), { ...more, dur: more.dur + 0.1 });
    add(`page${w}`, `Page turn ${w.toLowerCase()}`, 'space', both(hinge(150), (q, s) => ({ size: 1 - 0.12 * sin(max(0, q) * Math.PI) * s }), show(5)), { dur: 1 });
    add(`slam${w}`, `Slam shut ${w.toLowerCase()}`, 'space', both(hinge(-115), (q, s, d, p) => ({ flash: p > 0.55 ? 0.35 * s * (1 - p) : 0 }), show(6)), { ease: 'bounce', dur: 0.8 });
  }

  // uncovered
  const CUTS = [['Left', 'left', 1, 0], ['Right', 'right', -1, 0], ['Up', 'up', 0, 1], ['Down', 'down', 0, -1], ['Middle', 'splitX', 0, 0], ['Centre', 'splitY', 0, 0], ['Circle', 'circle', 0, 0], ['Stripes', 'blindsX', 0, 0], ['Rows', 'blindsY', 0, 0]];
  const have = new Set(out ? ['Left', 'Up', 'Circle'] : ['Left', 'Up', 'Circle', 'Middle', 'Stripes']);
  const other = { left: 'right', right: 'left', up: 'down', down: 'up' };
  for (const [w, side, x, y] of CUTS) {
    const cut = (out && other[side]) || side; // an exit is covered from the side it moves away from
    const open = (q) => ({ cut: [cut, 1 - max(0, q)] }), nm = w.toLowerCase();
    if (!have.has(w)) add(`cut${w}`, `Wipe ${nm}`, 'reveal', open, { dur: 0.7 });
    add(`cutZoom${w}`, `Zooming wipe ${nm}`, 'reveal', both(open, (q, s) => ({ size: 1 + 0.55 * s * q })), { dur: 0.8 });
    add(`cutGrow${w}`, `Growing wipe ${nm}`, 'reveal', both(open, (q) => ({ size: max(0.05, 1 - 0.6 * q) })), { dur: 0.8 });
    add(`cutBlur${w}`, `Blurry wipe ${nm}`, 'reveal', both(open, (q, s) => ({ blur: 40 * s * max(0, q) })), { dur: 0.8 });
    add(`cutTurn${w}`, `Turning wipe ${nm}`, 'reveal', both(open, (q, s) => ({ r: 24 * s * q, size: 1 + 0.15 * q })), { dur: 0.8 });
    add(`cutSwing${w}`, `3D wipe ${nm}`, 'reveal', both(open, (q, s) => ({ ry: x || !y ? 60 * (x || 1) * s * q : 0, rx: y ? 60 * y * s * q : 0 })), { dur: 0.9 });
    add(`cutFlash${w}`, `Flashing wipe ${nm}`, 'reveal', both(open, (q, s, d, p) => ({ flash: min(1, s) * (1 - p), glow: 1.6 * s * (1 - p) })), { dur: 0.6 });
    add(`cutGlitch${w}`, `Glitchy wipe ${nm}`, 'reveal', both((q) => ({ cut: [cut, 1 - floor(max(0, q) * 7) / 7] }), (q, s, d, p) => ({ glitch: 80 * s * (1 - p) })), { dur: 0.7, ease: 'even' });
    if (x || y) add(`cutRise${w}`, `Rising wipe ${nm}`, 'reveal', both(open, near(x, y, 0.35)), { dur: 0.8 });
  }

  // blur, light and shape
  for (const [k, name, part, more] of [
    ['deepBlur', 'Deep blur', (q, s) => ({ blur: 95 * s * max(0, q), o: 1 - max(0, q) ** 3 }), { dur: 1.1 }],
    ['blurBreath', 'Focus hunt', (q, s, d, p) => ({ blur: 42 * s * (1 - p) * abs(cos(p * TAU * 1.25)), o: quick(p, 4) }), { dur: 1.2 }],
    ['blurShrink', 'Blur from big', (q, s) => ({ blur: 40 * s * max(0, q), size: 1 + 1.4 * q, o: 1 - max(0, q) }), { dur: 0.8 }],
    ['blurGrow', 'Blur from small', (q, s) => ({ blur: 40 * s * max(0, q), size: max(0.05, 1 - 0.75 * q), o: 1 - max(0, q) }), { dur: 0.8 }],
    ['blurSpin', 'Blur spin', (q, s) => ({ blur: 26 * s * max(0, q), r: -200 * q, o: 1 - max(0, q) }), { dur: 0.8 }],
    ['warp', 'Warp speed', (q, s) => ({ zoomBlur: 110 * s * max(0, q), size: max(0.05, 1 - 0.9 * q), o: 1 - max(0, q) ** 2 }), { dur: 0.7 }],
    ['warpOut', 'Warp from close', (q, s) => ({ zoomBlur: 110 * s * max(0, q), size: 1 + 3 * q, o: 1 - max(0, q) ** 2 }), { dur: 0.7 }],
    ['dream', 'Dream', (q, s, d, p) => ({ blur: 30 * s * max(0, q), glow: 2.2 * s * (1 - p), wave: 7 * s * (1 - p), phase: p * 300, o: 1 - max(0, q) }), { dur: 1.4 }],
  ]) add(k, name, 'blur', part, more);
  for (const [k, name, part, more] of [
    ['neonOn', 'Neon switch-on', (q, s, d, p) => ({ glow: 2.4 * s * (1 - p), o: p < 0.05 ? 0 : p < 0.65 ? (noise(floor(p * 26)) > 0 ? 1 : 0.08) : 1 }), { dur: 1.1 }],
    ['glowUp', 'Glow up', (q, s, d, p) => ({ glow: 3.4 * s * (1 - p), o: 1 - max(0, q) }), { dur: 1 }],
    ['camera', 'Camera flash', (q, s, d, p) => ({ flash: p < 0.18 ? 1 : 0.85 * s * pow(1 - p, 2), o: p < 0.02 ? 0 : 1 }), { dur: 0.7 }],
    ['lightning', 'Lightning', (q, s, d, p) => ({ flash: min(1, s) * (1 - p) * (noise(floor(p * 13) + 9) > -0.1 ? 1 : 0), x: 0.012 * s * (1 - p) * noise(floor(p * 13)), o: quick(p, 9) }), { dur: 0.8 }],
    ['sunrise', 'Sunrise', (q, s, d, p) => ({ flash: 0.55 * s * (1 - p), glow: 2 * s * (1 - p), y: way * 0.3 * q, o: 1 - max(0, q) }), { dur: 1.2 }],
    ['strobe', 'Strobe', (q, s, d, p) => ({ o: p >= 1 ? 1 : frac(p * 6) < 0.5 ? 0.02 : 1 }), { dur: 0.7 }],
    ['oldFilm', 'Old film', (q, s, d, p) => ({ y: 0.03 * s * (1 - p) * noise(floor(p * 18)), flash: 0.3 * s * (1 - p) * abs(noise(floor(p * 18) + 50)), o: quick(p, 3) * (0.8 + 0.2 * p) }), { dur: 1 }],
    ['pulseGlow', 'Glow pulses', (q, s, d, p) => ({ glow: 2.4 * s * (1 - p) * abs(sin(p * TAU * 1.5)), size: 1 + 0.16 * s * (1 - p) * abs(sin(p * TAU * 1.5)), o: quick(p, 4) }), { dur: 1.2 }],
  ]) add(k, name, 'light', part, more);
  for (const [e, [feel, more]] of Object.entries(FEEL)) for (const [k, name, a, b] of [['Wide', 'wide', 2.4, 0.15], ['Tall', 'tall', 0.15, 2.4], ['Line', 'line', 0.03, 1], ['Bar', 'bar', 1, 0.03]]) {
    add(`${e}${k}`, `${feel} from ${name}`, 'shape', both((q) => ({ sx: max(0.02, 1 + (a - 1) * q), sy: max(0.02, 1 + (b - 1) * q) }), show()), more);
  }
  for (const [w, x, y] of WAYS.slice(0, 4)) {
    add(`jelly${w}`, `Jelly ${wayName(w)}`, 'shape', (q, s, d, p) => { const j = 0.34 * s * (1 - p) * sin(p * TAU * 3); return { x: way * x * q, y: way * y * q, sx: 1 + j, sy: 1 - j }; }, { dur: 1.1, ease: 'sharp' });
    add(`splat${w}`, `Splat ${wayName(w)}`, 'shape', (q, s, d, p) => { const hit = p > 0.4 ? pow(1 - (p - 0.4) / 0.6, 2) * cos(((p - 0.4) / 0.6) * TAU) : 0, go = max(0, 1 - p / 0.4); return { x: way * x * go * go, y: way * y * go * go, sx: 1 + (y ? 0.6 : -0.45) * s * hit, sy: 1 + (y ? -0.45 : 0.6) * s * hit }; }, { dur: 0.9 });
  }
  return list.filter((m) => !SAME[out ? 'out' : 'in'].includes(m.id));
}
// what the parts make that moves.js has already
const SAME = { in: ['spinSlideRight', 'elasticTiny', 'bounceSlideDown'], out: ['spinSlideRight', 'spinTiny'] };

// ---- loops ---------------------------------------------------------------------------------------
// a rhythm: [id, name, wave(a, n) between -1 and 1, seconds]
const RHYTHMS = [
  ['soft', 'Gentle', (a) => sin(a), 2.6], ['bouncy', 'Bouncy', (a) => 1 - 2 * abs(sin(a / 2)), 0.9], ['tick', 'Tick-tock', (a, n) => (frac(n) < 0.5 ? 1 : -1), 1],
  ['twitch', 'Twitching', (a, n) => { const p = frac(n); return p < 0.35 ? sin((p / 0.35) * TAU * 3) * (1 - p / 0.35) : 0; }, 2],
  ['roam', 'Wandering', (a) => 0.5 * sin(a) + 0.3 * sin(a * 2.3 + 1) + 0.2 * sin(a * 3.7 + 2), 5], ['knock', 'Knocking', (a, n) => { const p = frac(n), one = (t) => (p > t && p < t + 0.12 ? sin(((p - t) / 0.12) * Math.PI) : 0); return one(0) + one(0.17) + one(0.34); }, 1.8],
];
// what moves: [id, name, category, part(v)]
const LOOPED = [
  ['Side', 'side to side', 'move', (v, s) => ({ x: 0.022 * s * v })], ['Lift', 'up and down', 'move', (v, s) => ({ y: 0.028 * s * v })], ['Turn', 'turn', 'move', (v, s) => ({ r: 6 * s * v })],
  ['Size', 'zoom', 'size', (v, s) => ({ size: 1 + 0.06 * s * v })], ['Wide', 'stretch', 'size', (v, s) => ({ sx: 1 + 0.1 * s * v, sy: 1 - 0.08 * s * v })], ['Nod', '3D nod', 'space', (v, s) => ({ rx: 20 * s * v })], ['Look', '3D look', 'space', (v, s) => ({ ry: 24 * s * v })],
  ['Corner', '3D corner', 'space', (v, s) => ({ rx: 16 * s * v, ry: 18 * s * v })], ['Glow', 'glow', 'light', (v, s) => ({ glow: 1.1 * s * (1 + v) })], ['Shine', 'shine', 'light', (v, s) => ({ flash: 0.17 * s * (1 + v) })],
  ['Haze', 'haze', 'light', (v, s) => ({ blur: 7 * s * (1 + v) })], ['Dim', 'dimming', 'light', (v, s) => ({ o: 1 - 0.32 * min(1.5, s) * (1 + v) })], ['Glitch', 'glitch', 'digital', (v, s) => ({ glitch: 24 * s * (1 + v) })],
  ['Rush', 'speed blur', 'digital', (v, s) => ({ zoomBlur: 11 * s * (1 + v), size: 1 + 0.03 * s * (1 + v) })],
];
// closed ways to go round: [id, name, at(a) -> x, y in -1..1, seconds]
const corners = (pts) => (a) => { const n = pts.length, t = frac(a / TAU) * n, i = floor(t), k = t - i, e = k * k * (3 - 2 * k), [p, q] = [pts[i % n], pts[(i + 1) % n]]; return [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]; };
const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.42 : 1, a = (i / 10) * TAU - TAU / 4; return [r * cos(a), r * sin(a)]; });
const PATHS = [
  ['circle', 'Circle', (a) => [cos(a), sin(a)], 4], ['eight', 'Figure eight', (a) => [sin(a * 2) * 0.6, sin(a)], 5], ['infinity', 'Infinity', (a) => [sin(a), sin(a * 2) * 0.5], 5], ['square', 'Square', corners([[-1, -1], [1, -1], [1, 1], [-1, 1]]), 4],
  ['triangle', 'Triangle', corners([[0, -1], [0.95, 0.75], [-0.95, 0.75]]), 3], ['diamond', 'Diamond', corners([[0, -1], [1, 0], [0, 1], [-1, 0]]), 4], ['star', 'Star', corners(star), 6], ['heart', 'Heart', (a) => [sin(a) ** 3, -(13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16], 5],
  ['clover', 'Clover', (a) => [cos(2 * a) * cos(a), cos(2 * a) * sin(a)], 6], ['swing', 'Pendulum', (a) => [sin(a), -0.4 * sin(a) ** 2], 2.4], ['ellipse', 'Ellipse', (a) => [cos(a), 0.35 * sin(a)], 4], ['wander', 'Butterfly', (a) => [0.6 * sin(a) + 0.4 * sin(a * 3), 0.6 * cos(a * 2) + 0.4 * sin(a * 5)], 7],
];
function loops() {
  const list = [], add = (id, name, cat, f, more) => list.push({ id, name, cat, f, dur: 2, ...more });
  for (const [r, name, wave, dur] of RHYTHMS) for (const [w, what, cat, part] of LOOPED) add(`${r}${w}`, `${name} ${what}`, cat, (a, s, d, n) => part(wave(a, n), s), { dur });
  for (const [k, name, at, dur] of PATHS) {
    const go = (size) => (a, s, d) => { const [x, y] = at(a); return { x: size * s * x * d, y: size * s * y }; }, dirs = ['Clockwise', 'Anticlockwise'];
    add(`${k}Path`, name, 'path', go(0.035), { dur, dirs });
    add(`${k}Lean`, `Leaning ${name.toLowerCase()}`, 'path', both(go(0.035), (a, s, d) => { const [x, y] = at(a); return { ry: 20 * s * x * d, rx: -18 * s * y }; }), { dur, dirs });
    add(`${k}Near`, `${name} near and far`, 'path', both(go(0.035), (a, s) => ({ size: 1 + 0.09 * s * at(a)[1] })), { dur, dirs });
    add(`${k}Roll`, `Rolling ${name.toLowerCase()}`, 'path', both(go(0.03), (a, s, d) => ({ r: 11 * s * at(a)[0] * d })), { dur, dirs });
  }
  // camera moves over the whole clip (photos): f gets how much of the clip is over (k)
  for (const [w, x, y] of WAYS) for (const [z, name, size] of [['In', 'closer', (k, s) => 1.08 + 0.2 * s * k], ['Out', 'away', (k, s) => 1.08 + 0.2 * s * (1 - k)]]) {
    add(`cam${w}${z}`, `Camera ${wayName(w)}, ${name}`, 'camera', (a, s, d, n, k) => ({ x: 0.035 * s * x * (1 - 2 * k), y: 0.035 * s * y * (1 - 2 * k), size: size(k, s) }), { whole: true });
  }
  for (const [k0, name, f] of [
    ['camTurnIn', 'Slow turn, closer', (k, s) => ({ r: 7 * s * (k - 0.5), size: 1.14 + 0.2 * s * k })], ['camTurnOut', 'Slow turn, away', (k, s) => ({ r: -7 * s * (k - 0.5), size: 1.34 - 0.2 * s * k })], ['camOrbit', 'Slow orbit', (k, s) => ({ ry: 26 * s * (k - 0.5), size: 1.12 })],
    ['camCrane', 'Crane shot', (k, s) => ({ rx: 26 * s * (0.5 - k), y: 0.05 * s * (0.5 - k), size: 1.14 })], ['camFocus', 'Slow focus', (k, s) => ({ blur: 26 * s * max(0, 1 - k * 2.2), size: 1.02 + 0.08 * s * k })], ['camLose', 'Losing focus', (k, s) => ({ blur: 26 * s * max(0, k * 2.2 - 1.2), size: 1.1 - 0.08 * s * k })],
    ['camStep', 'Step closer', (k, s) => ({ size: 1 + 0.09 * s * floor(k * 4) })], ['camDutch', 'Dutch angle', (k, s) => ({ r: 6 * s, size: 1.16 + 0.1 * s * k })], ['camPushTurn', 'Push and tilt', (k, s) => ({ rx: 14 * s * (1 - k), ry: -18 * s * (1 - k), size: 1.04 + 0.16 * s * k })],
    ['camHand', 'Handheld', (k, s) => ({ x: 0.006 * s * (sin(k * 41) + sin(k * 67 + 1)), y: 0.006 * s * (sin(k * 53 + 2) + sin(k * 79)), r: 0.7 * s * sin(k * 37), size: 1.05 })],
  ]) add(k0, name, 'camera', (a, s, d, n, k) => f(k, s), { whole: true });
  for (const [k, name, cat, f, dur] of [
    ['bee', 'Bee', 'move', (a, s, d, n) => ({ x: 0.03 * s * sin(a) + 0.004 * s * sin(a * 23), y: 0.02 * s * sin(a * 2) + 0.004 * s * cos(a * 29), r: 5 * s * cos(a) }), 3], ['boat', 'Boat', 'move', (a, s) => ({ y: 0.016 * s * sin(a), r: 4.5 * s * sin(a + 0.9), x: 0.008 * s * sin(a / 2) }), 3.4], ['engine', 'Engine', 'move', (a, s) => ({ y: 0.0035 * s * sin(a), r: 0.35 * s * sin(a * 1.7) }), 0.09],
    ['laugh', 'Laughing', 'move', (a, s, d, n) => (frac(n) < 0.5 ? { y: -0.02 * s * abs(sin(a * 3)), r: 3 * s * sin(a * 3) } : { y: 0 }), 1.8], ['dance', 'Dancing', 'move', (a, s) => ({ x: 0.02 * s * sin(a), y: -0.025 * s * abs(sin(a)), r: -7 * s * sin(a), sy: 1 + 0.04 * s * cos(a * 2) }), 1], ['stompy', 'Stomping', 'move', (a, s, d, n) => { const p = frac(n), up = p < 0.7 ? sin((p / 0.7) * Math.PI) : 0; return { y: -0.035 * s * up, r: 5 * s * up * (floor(n) % 2 ? 1 : -1), sy: p > 0.7 ? 1 - 0.1 * s * sin(((p - 0.7) / 0.3) * Math.PI) : 1 }; }, 0.6],
    ['spinRest', 'Spin and rest', 'move', (a, s, d, n) => { const p = min(1, frac(n) * 2.5); return { r: 360 * d * p * p * (3 - 2 * p) }; }, 2.4], ['flipRest', 'Flip and rest', 'space', (a, s, d, n) => { const p = min(1, frac(n) * 2.5); return { ry: 360 * d * p * p * (3 - 2 * p) }; }, 2.6], ['rollRest', 'Roll over and rest', 'space', (a, s, d, n) => { const p = min(1, frac(n) * 2.5); return { rx: 360 * d * p * p * (3 - 2 * p) }; }, 2.6],
    ['quarter', 'Quarter turns', 'move', (a, s, d, n) => { const p = min(1, frac(n) * 3); return { r: 90 * d * (floor(n) + p * p * (3 - 2 * p)) }; }, 1.2], ['gyro', 'Gyroscope', 'space', (a, s) => ({ rx: 24 * s * sin(a), ry: 24 * s * cos(a) }), 3], ['hologram', 'Hologram', 'digital', (a, s, d, n) => ({ o: 0.82 + 0.12 * noise(floor(n * 20)), glow: 1.3 * s, x: noise(floor(n * 7)) > 0.8 ? 0.012 * s : 0, glitch: noise(floor(n * 7)) > 0.8 ? 40 * s : 0 }), 1],
    ['badSignal', 'Bad signal', 'digital', (a, s, d, n) => { const on = noise(floor(n * 5)) > 0.35; return on ? { glitch: 70 * s, x: 0.02 * s * noise(floor(n * 15)), o: 0.75 } : { glitch: 0 }; }, 1], ['pixelJump', 'Pixel jump', 'digital', (a, s, d, n) => ({ x: 0.012 * s * [0, 1, 1, 0, -1, 0, -1, 1][floor(n * 8) % 8], y: 0.012 * s * [0, 0, 1, 1, 0, -1, -1, 0][floor(n * 8) % 8] }), 1.2], ['candle', 'Candle light', 'light', (a, s, d, n) => ({ glow: 1.2 * s * (1 + 0.45 * sin(a * 3) + 0.45 * noise(floor(n * 9))), flash: 0.06 * s * (1 + noise(floor(n * 9))) }), 1.5],
    ['police', 'Alarm', 'light', (a, s, d, n) => ({ flash: frac(n * 4) < 0.5 && frac(n) < 0.5 ? 0.4 * s : 0, glow: frac(n) < 0.5 ? 1.5 * s : 0 }), 1], ['sea', 'Under water', 'light', (a, s) => ({ wave: 11 * s, phase: (a * 360) / TAU, blur: 2.5 * s * (1 + sin(a)), y: 0.01 * s * sin(a) }), 3], ['flag', 'Flag', 'space', (a, s) => ({ wave: 14 * s, phase: (a * 360) / TAU, ry: 10 * s * sin(a) }), 1.6], ['breathing', 'Deep breath', 'size', (a, s, d, n) => { const p = frac(n), k = p < 0.4 ? sin((p / 0.4) * (Math.PI / 2)) : p < 0.5 ? 1 : cos(((p - 0.5) / 0.5) * (Math.PI / 2)); return { size: 1 + 0.08 * s * k, y: -0.008 * s * k }; }, 4],
    ['drum', 'Drum beat', 'size', (a, s, d, n) => { const p = frac(n * 4), hit = [1, 0.35, 0.7, 0.35][floor(n * 4) % 4]; return { size: 1 + 0.13 * s * hit * pow(1 - p, 3) }; }, 2], ['bassline', 'Bass drop', 'size', (a, s, d, n) => { const p = frac(n); return { size: 1 + 0.18 * s * pow(1 - p, 4), blur: 5 * s * pow(1 - p, 6), flash: 0.2 * s * pow(1 - p, 6) }; }, 0.5],
  ]) add(k, name, cat, f, { dur, ...(['spinRest', 'flipRest', 'rollRest', 'quarter'].includes(k) && { dirs: k === 'flipRest' ? ['Right', 'Left'] : k === 'rollRest' ? ['Back', 'Forward'] : ['Clockwise', 'Anticlockwise'], plain: true }) });
  return list;
}

// ---- moments -------------------------------------------------------------------------------------
const BEATS = [
  ['snap', 'Snappy', (p) => (p < 0.15 ? p / 0.15 : pow(1 - (p - 0.15) / 0.85, 3)), 0.5], ['double', 'Double', (p) => abs(sin(p * TAU)) * (p < 0.5 ? 1 : 0.7), 0.7], ['triple', 'Triple', (p) => abs(sin(p * Math.PI * 3)) * (1 - 0.35 * floor(p * 3)), 0.9],
  ['hold', 'Held', (p) => { const e = p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1; return e * e * (3 - 2 * e); }, 1.4], ['wind', 'Winding up', (p) => (p < 0.35 ? -0.45 * sin((p / 0.35) * Math.PI) : sin(((p - 0.35) / 0.65) * Math.PI) * 1.1), 0.8], ['ring', 'Ringing', (p) => sin(p * TAU * 4) * pow(1 - p, 1.5), 1.1],
];
const HITS = [
  ['Zoom', 'zoom', 'size', (v, s) => ({ size: max(0.1, 1 + 0.26 * s * v) })], ['Shrink', 'shrink', 'size', (v, s) => ({ size: max(0.1, 1 - 0.22 * s * v) })], ['Wide', 'stretch', 'size', (v, s) => ({ sx: 1 + 0.3 * s * v, sy: 1 - 0.2 * s * v })], ['Tall', 'stand up', 'size', (v, s) => ({ sx: 1 - 0.2 * s * v, sy: 1 + 0.3 * s * v })],
  ['Jump', 'jump', 'move', (v, s) => ({ y: -0.08 * s * v })], ['Duck', 'duck', 'move', (v, s) => ({ y: 0.06 * s * v, sy: 1 - 0.12 * s * v })], ['Side', 'side step', 'move', (v, s) => ({ x: 0.07 * s * v })], ['Turn', 'turn', 'move', (v, s) => ({ r: 15 * s * v })],
  ['Nod', '3D nod', 'space', (v, s) => ({ rx: 38 * s * v })], ['Look', '3D look', 'space', (v, s) => ({ ry: 42 * s * v })], ['Corner', '3D corner', 'space', (v, s) => ({ rx: -26 * s * v, ry: 30 * s * v, size: 1 + 0.08 * s * v })],
  ['Flash', 'flash', 'light', (v, s) => ({ flash: min(1, 0.75 * s * abs(v)) })], ['Glow', 'glow', 'light', (v, s) => ({ glow: 2.6 * s * abs(v), size: 1 + 0.05 * s * v })], ['Blur', 'blur', 'light', (v, s) => ({ blur: 24 * s * abs(v) })],
  ['Rush', 'speed blur', 'digital', (v, s) => ({ zoomBlur: 48 * s * abs(v), size: 1 + 0.14 * s * v })], ['Glitch', 'glitch', 'digital', (v, s) => ({ glitch: 85 * s * abs(v), x: 0.012 * s * v })], ['Wave', 'wave', 'digital', (v, s, p) => ({ wave: 18 * s * abs(v), phase: p * 720 })],
];
const moments = () => BEATS.flatMap(([b, name, beat, dur]) => HITS.map(([w, what, cat, part]) => ({ id: `${b}${w}`, name: `${name} ${what}`, cat, f: (p, s) => part(beat(p), s, p), dur })));

// ---- the lists -----------------------------------------------------------------------------------
export const MORE_MOVES = { in: travels(1), loop: loops(), out: travels(-1), hit: moments() };

/** The groups of the Animate tab, by slot: [id, name]. */
const TRAVEL = [['fade', 'Fade & rise'], ['slide', 'Slide'], ['zoom', 'Pop & zoom'], ['spin', 'Spin & turn'], ['space', '3D'], ['reveal', 'Wipe & reveal'], ['path', 'Curves & paths'], ['shape', 'Stretch & squash'], ['blur', 'Blur & focus'], ['light', 'Light & glow'], ['digital', 'Glitch & stop motion']];
const STAY = [['move', 'Move & turn'], ['size', 'Pulse & zoom'], ['space', '3D'], ['path', 'Paths'], ['camera', 'Camera, whole clip'], ['light', 'Light & blur'], ['digital', 'Glitch & digital']];
export const MOVE_GROUPS = { in: TRAVEL, out: TRAVEL, loop: STAY, hit: STAY };

// the group of each of the 100 in moves.js
const GROUP = {
  in: 'fade fade fadeUp fadeDown fadeLeft fadeRight|slide slideUp slideDown slideLeft slideRight drop|zoom pop softPop bounce elastic zoomIn zoomOut stamp|spin spin roll swing|space flipAcross flipUp door fold tilt rise3d push3d|reveal wipeLeft wipeUp circleOpen splitOpen blinds|shape stretch squash|blur zoomBlur blur focus|light flash|digital glitch shakeIn',
  out: 'fade fade fadeUp fadeDown|slide slideUp slideDown slideLeft slideRight|zoom shrink popOut zoomThrough|spin spinOut rollAway fall|space flipAcross flipUp fold|reveal wipeLeft wipeUp circleClose|path flyAway|shape squash|blur zoomBlur blur|light flash|digital glitch',
  loop: 'move float drift sway wiggle jitter shake swing spin slowSpin bounce hop|size pulse heartbeat breathe jelly|space tilt turn3d rock3d|path orbit|camera slowZoom pan|light flicker blink glowPulse wave',
  hit: 'move jump shake wobble spinOnce tada|size punch rubberBand spotZoom|space nod|light flash',
};
const GROUP_OF = Object.fromEntries(Object.entries(GROUP).map(([slot, text]) => [slot, new Map(text.split('|').flatMap((g) => { const [cat, ...ids] = g.split(' '); return ids.map((id) => [id, cat]); }))]));
export const groupOfMove = (slot, m) => m.cat || GROUP_OF[slot]?.get(m.id) || 'move';
