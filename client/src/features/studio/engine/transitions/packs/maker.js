/*
 * The big library (shared/studio/transitionsMore.js): every shape in every material, every move in
 * every look. A shader is put together here when it is first asked for. The language: ../kit.js
 *
 * A shape is `fd(q)`: 0..1, the order in which the places of the frame change.
 * A material is `tr(uv)`, with ed(q) = (distance inside the next shot, direction into it).
 * A move is `go(q, k)`: where to read the picture, k from 0 (at rest) to 1 leaving, 0 to -1 arriving.
 */
import { MORE_TRANSITIONS } from '../../catalog';

const SHAPE_KIT = `
fn tile(o: f32, l: f32) -> f32 { return sat(o) * 0.62 + sat(l) * 0.38; }
fn hexa(p: vec2f) -> vec4f {
  let s: vec2f = vec2f(1.0, 1.7320508); let a: vec2f = floor(p / s + vec2f(0.5)) * s; let b: vec2f = (floor((p - s * 0.5) / s + vec2f(0.5)) + vec2f(0.5)) * s; let k: vec2f = p - a; let m: vec2f = p - b;
  if (dot(k, k) < dot(m, m)) { return vec4f(k, a); } return vec4f(m, b);
}`;
const SHAPES = {
  circle: 'return length(q) / length(u.ext);',
  iris: 'return 1.0 - length(q) / length(u.ext);',
  diamond: 'return (abs(q.x) + abs(q.y)) / (u.ext.x + u.ext.y);',
  frame: 'return max(abs(q.x) / u.ext.x, abs(q.y) / u.ext.y);',
  sideways: 'return q.x / u.ext.x * 0.5 + 0.5;',
  upward: 'return 0.5 - q.y / u.ext.y * 0.5;',
  corner: 'return (q.x + q.y) / (u.ext.x + u.ext.y) * 0.5 + 0.5;',
  doors: 'return abs(q.x) / u.ext.x;',
  eyelids: 'return abs(q.y) / u.ext.y;',
  clock: 'return fract(atan2(q.x, -q.y) / (2.0 * PI) + 1.0);',
  fan: 'return fract(atan2(q.x, -q.y) * 3.0 / PI + 6.0);',
  spiral: 'let r: f32 = length(q) / length(u.ext); let a: f32 = atan2(q.y, q.x) / (2.0 * PI) + 0.5; return (floor(r * 5.0 - a + 1.0) + a) / 6.0;',
  star: 'let a: f32 = atan2(q.x, -q.y); let w: f32 = PI / 5.0; let k: f32 = abs(mod1(a + w, 2.0 * w) - w); return length(q) * (cos(k) + sin(k) * 2.1) / (length(u.ext) * 1.75);',
  heart: 'let k: vec2f = vec2f(abs(q.x), q.y * -1.0 + 0.06); let r: f32 = length(vec2f(k.x, k.y * 1.15 - sqrt(k.x + 0.0004) * 0.62)); return r / (length(u.ext) * 1.35);',
  flower: 'let a: f32 = atan2(q.y, q.x); return length(q) / (length(u.ext) * 1.45 * (0.69 + 0.31 * abs(cos(a * 4.0)))) * 0.99;',
  hexagons: 'let h: vec4f = hexa(q * 6.0); let k: vec2f = abs(h.xy); return tile((h.z / 6.0 / u.ext.x + h.w / 6.0 / u.ext.y) * 0.25 + 0.5, max(k.x, k.x * 0.5 + k.y * 0.866) * 2.0);',
  squares: 'let g: vec2f = q * 7.0; let f: vec2f = abs(fract(g) - vec2f(0.5)) * 2.0; return tile(h21(floor(g) + vec2f(31.0)), max(f.x, f.y));',
  checker: 'let g: vec2f = q * 5.0; let i: vec2f = floor(g); let f: vec2f = abs(fract(g) - vec2f(0.5)) * 2.0; return mod1(i.x + i.y, 2.0) * 0.5 + 0.5 * max(f.x, f.y);',
  blinds: 'return tile(q.y / u.ext.y * 0.25 + 0.25, fract(q.y * 7.0));',
  columns: 'let g: f32 = q.x * 7.0; return tile((floor(g) / 7.0 / u.ext.x + 1.0) * 0.5, abs(fract(g) - 0.5) * 2.0);',
  slats: 'let g: f32 = (q.x + q.y * 0.6) * 6.0; return tile((q.x - q.y) / (u.ext.x + u.ext.y) * 0.5 + 0.5, fract(g));',
  clouds: 'return sat((fbm(q * 3.2 + vec2f(8.0)) - 0.2) * 1.65);',
  shards: 'let c: vec3f = cells(q * 4.5 + vec2f(20.0)); return tile(h21(c.yz), 1.0 - c.x * 2.2);',
  waves: 'return sat((q.x / u.ext.x * 0.5 + 0.5) * 0.78 + 0.11 + 0.11 * sin(q.y * 13.0 + q.x * 4.0));',
  zigzag: 'return (q.y / u.ext.y * 0.5 + 0.5) * 0.74 + 0.26 * abs(fract(q.x * 4.0) - 0.5) * 2.0;',
  dots: 'let g: vec2f = rot(q, 0.785) * 9.0; return tile(q.x / u.ext.x * 0.5 + 0.5, length(fract(g) - vec2f(0.5)) * 1.414);',
  rings: 'let r: f32 = length(q); return tile(r / length(u.ext), fract(r * 7.0));',
  bricks: 'let y: f32 = q.y * 8.0; let row: f32 = floor(y); let x: f32 = q.x * 3.6 + mod1(row, 2.0) * 0.5; let f: vec2f = abs(vec2f(fract(x), fract(y)) - vec2f(0.5)) * 2.0; return tile(0.85 * (0.5 - (row + 0.5) / 16.0 / u.ext.y) + 0.15 * h21(vec2f(floor(x), row) + vec2f(17.0)), max(1.0 - (1.0 - f.x) * 2.2, f.y));',
  triangles: 'let g: vec2f = vec2f(q.x - q.y * 0.577, q.y * 1.155) * 5.0; let i: vec2f = floor(g); let f: vec2f = g - i; let up: f32 = step(1.0, f.x + f.y); let k: vec2f = mix(f, vec2f(1.0) - f, up); let m: f32 = min(min(k.x, k.y), 1.0 - k.x - k.y) * 3.0; return tile((q.x / u.ext.x * 0.5 + 0.5) * 0.6 + 0.4 * h21(i * 2.0 + vec2f(up + 40.0)), 1.0 - m);',
  drips: 'let n: f32 = pow(vn(vec2f(q.x * 9.0 + 30.0, 2.0)), 1.6); return sat((q.y / u.ext.y * 0.5 + 0.5) * 0.6 + 0.4 * (1.0 - n));',
  crack: 'let j: f32 = (abs(fract(q.y * 2.3) - 0.5) - 0.25) * 0.42 + (abs(fract(q.y * 7.1 + 0.3) - 0.5) - 0.25) * 0.16; return abs(q.x + q.y * 0.35 + j) / (u.ext.x + u.ext.y * 0.35 + 0.15);',
  plus: 'return min(abs(q.x), abs(q.y)) / min(u.ext.x, u.ext.y) * 0.85 + 0.15 * max(abs(q.x) / u.ext.x, abs(q.y) / u.ext.y);',
  cross: 'let k: vec2f = abs(q) / u.ext; return abs(k.x - k.y) * 0.85 + 0.15 * max(k.x, k.y);',
  scales: 'let y: f32 = q.y * 7.0; let r0: f32 = floor(y); let x0: f32 = q.x * 5.0 + mod1(r0, 2.0) * 0.5; let a: vec2f = vec2f(fract(x0) - 0.5, fract(y)); let inn: f32 = length(a); if (inn < 0.72) { return tile((r0 + 0.5) / 14.0 / u.ext.y + 0.5, inn / 0.72); } let x1: f32 = x0 + 0.5; return tile((r0 - 0.5) / 14.0 / u.ext.y + 0.5, length(vec2f(fract(x1) - 0.5, fract(y) + 1.0)) / 1.3);',
  rain: 'let h: f32 = h21(vec2f(floor(q.x * 26.0), 5.0)); return (q.y / u.ext.y * 0.5 + 0.5) * 0.45 + h * 0.55;',
  stairs: 'let g: vec2f = q * 5.0; let i: vec2f = (floor(g) + vec2f(0.5)) / 5.0; let f: vec2f = fract(g); return tile(0.5 + (i.x - i.y) / (u.ext.x + u.ext.y) * 0.5, max(f.x, 1.0 - f.y));',
  eye: 'let k: vec2f = abs(q) / u.ext; return sat((k.y + k.x * k.x * 0.55) / 1.55);',
  gear: 'let a: f32 = atan2(q.y, q.x) + u.p * 2.0; let t: f32 = ss(-0.35, 0.35, cos(a * 10.0)); return length(q) / (length(u.ext) * (1.0 + 0.28 * t));',
  marble: 'let k: vec2f = q + vec2f(fbm(q * 2.4 + vec2f(3.0)), fbm(q * 2.4 + vec2f(41.0))) * 0.75; return 0.5 + 0.5 * sin(k.x * 11.0 + k.y * 7.0);',
  burst: 'let a: f32 = atan2(q.y, q.x) / (2.0 * PI) + 0.5; let s: f32 = a * 22.0; let i: f32 = floor(s); let k: f32 = abs(fract(s) - 0.5) * 2.0; return sat(length(q) / length(u.ext) * 0.5 + 0.25 * h11(i + 4.0) + 0.25 * k);',
};
const EDGE = `
fn front() -> f32 { let t: f32 = u.p * u.p * (3.0 - 2.0 * u.p); return mix(-0.16, 1.16, mix(u.p, t, 0.6)); }
fn ed(q: vec2f) -> vec3f {
  let e: f32 = 0.004; let f: f32 = fd(q); let g: vec2f = vec2f(fd(q + vec2f(e, 0.0)) - f, fd(q + vec2f(0.0, e)) - f) / e; let l: f32 = length(g);
  return vec3f((front() - f) / clamp(l, 0.8, 5.0), -g / max(l, 0.001));
}
fn AB(uv: vec2f, d: f32) -> vec4f { return mix(mA(uv), mB(uv), cov(-d)); }
fn away(a: f32, b: f32, x: f32) -> f32 { return 1.0 - ss(a, b, abs(x)); }`;

const MATERIALS = {
  glass: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let w: f32 = 0.05; let x: f32 = clamp(e.x / w, -1.0, 1.0); let in1: f32 = cov(abs(e.x) - w); let k: f32 = x * sqrt(max(1.0 - x * x * 0.8, 0.0)); let o: vec2f = e.yz * k * 0.11 * u.amt; let at: vec2f = uv - o / (u.ext * 2.0);
  let g: vec4f = mix(cA(at, o * 0.09), cB(at, o * 0.09), ss(-0.35, 0.35, x)); let l: f32 = dot(e.yz, vec2f(-0.6, -0.8)); let shine: f32 = pow(sat(1.0 - abs(x - 0.62 * sign(l + 0.001))), 5.0) * (0.35 + 0.65 * abs(l)) + 0.25 * pow(abs(x), 9.0);
  var c: vec4f = AB(uv, e.x); c = dim(c, 1.0 - 0.35 * shadow(abs(e.x) - w, 0.025) * (1.0 - in1)); return mix(c, lit(dim(g, 1.04), vec3f(shine * 0.8) + vec3f(0.02, 0.04, 0.06)), in1);
}`,
  neon: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let d: f32 = abs(e.x); let f: f32 = 0.9 + 0.1 * sin(u.p * 90.0); let b: f32 = ss(0.0, 0.1, u.p) * ss(1.0, 0.9, u.p) * f * u.amt;
  var c: vec4f = AB(uv, e.x); c = dim(c, 1.0 - 0.45 * exp(-d * 9.0) * b); let core: f32 = ss(0.011, 0.004, d); return lit(c, (u.col * (0.95 * exp(-d * 26.0) + 0.3 * exp(-d * 8.0)) + vec3f(core)) * b);
}`,
  burn: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let n: f32 = fbm(q * 9.0 + vec2f(4.0)) - 0.5; let e: vec3f = ed(q); let d: f32 = e.x + n * 0.12 * u.amt; let a: vec4f = mA(uv); let ch: f32 = ss(-0.13, -0.012, d); let fl: f32 = 0.7 + 0.6 * vn(q * 22.0 + vec2f(0.0, u.p * 30.0));
  var c: vec4f = vec4f(mix(a.rgb, a.rgb * vec3f(0.22, 0.12, 0.06), ch), a.a); c = lit(c, vec3f(1.0, 0.36, 0.05) * exp(-abs(d + 0.012) * 42.0) * fl * 1.3 + vec3f(1.0, 0.85, 0.45) * exp(-abs(d + 0.004) * 190.0));
  return lit(mix(c, dim(mB(uv), 1.0 - 0.45 * exp(-max(d, 0.0) * 26.0)), cov(-d)), vec3f(1.0, 0.4, 0.08) * 0.35 * exp(-max(d, 0.0) * 14.0) * step(0.0, d) * fl);
}`,
  gold: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let w: f32 = 0.026; let x: f32 = clamp(e.x / w, -1.0, 1.0); let nz: vec3f = normalize(vec3f(-e.yz * x, 0.55)); let sw: f32 = dot(nz.xy, vec2f(-0.6, -0.8)) + 0.5 * sin(q.x * 7.0 - q.y * 5.0 + u.p * 11.0);
  let g: vec3f = mix(vec3f(0.42, 0.22, 0.03), vec3f(1.0, 0.77, 0.3), ss(-0.8, 0.5, sw)) + vec3f(1.0, 0.95, 0.75) * pow(sat(sw), 5.0) * 0.8; let gl: f32 = step(0.994, h21(floor(q * 150.0))) * pow(0.5 + 0.5 * sin(u.p * 40.0 + h21(floor(q * 150.0) + vec2f(9.0)) * 40.0), 6.0) * exp(-abs(e.x) * 14.0);
  var c: vec4f = AB(uv, e.x); c = dim(c, 1.0 - 0.5 * shadow(abs(e.x - 0.008) - w, 0.02)); return lit(mix(c, vec4f(g, 1.0), cov(abs(e.x) - w)), vec3f(1.0, 0.85, 0.5) * gl);
}`,
  frost: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let k: vec3f = cells(q * 13.0 + vec2f(50.0)); let k2: vec3f = cells(rot(q, 0.6) * 31.0 + vec2f(90.0)); let e: vec3f = ed(q); let d: f32 = e.x + (h21(k.yz) - 0.5) * 0.09 * u.amt; let ice: f32 = ss(0.15, 0.0, abs(d)); let o: vec2f = (h22(k.yz) - vec2f(0.5)) * 0.07 * ice + (h22(k2.yz) - vec2f(0.5)) * 0.02 * ice;
  let c: vec4f = AB(uv + o, d); let vein: f32 = ss(0.07, 0.0, k.x) * 0.55 + ss(0.09, 0.0, k2.x) * 0.25; let f: vec3f = vec3f(0.78, 0.9, 1.0) * (ice * 0.32 + vein * ice + 0.4 * h21(k2.yz) * ice * ice); return lit(dim(c, 1.0 - 0.25 * ice), f * 0.85);
}`,
  torn: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let n: f32 = (fbm(q * 14.0) - 0.5) * 0.05 + (vn(q * 70.0) - 0.5) * 0.008; let n2: f32 = (fbm(q * 11.0 + vec2f(33.0)) - 0.5) * 0.055; let d: f32 = e.x + n * u.amt; let rim: f32 = d + 0.032 + n2 * 0.6;
  let paper: vec3f = vec3f(0.95, 0.94, 0.91) * (0.9 + 0.13 * vn(q * 95.0)); var c: vec4f = dim(mB(uv), 1.0 - 0.6 * shadow(d - 0.004, 0.035)); c = mix(vec4f(paper, 1.0), c, cov(-d)); return mix(mA(uv), c, cov(-rim));
}`,
  inky: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let k: vec2f = q + (vec2f(fbm(q * 5.0), fbm(q * 5.0 + vec2f(17.0))) - vec2f(0.5)) * 0.16 * u.amt; let d: f32 = ed(k).x + (fbm(q * 19.0) - 0.5) * 0.05; let wet: f32 = ss(-0.1, 0.0, d) * (0.55 + 0.45 * vn(q * 8.0)); let blot: f32 = ss(-0.02, 0.02, d);
  var c: vec4f = mix(mA(uv), vec4f(0.05, 0.05, 0.1, 1.0), sat(wet * 0.7)); c = mix(c, vec4f(0.03, 0.03, 0.07, 1.0), blot); let clear: f32 = ss(0.035, 0.15, d + (vn(q * 12.0 + vec2f(3.0)) - 0.5) * 0.07); return mix(c, mB(uv), clear);
}`,
  pixels: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let s: f32 = 0.045; let i: vec2f = floor(q / s); let m: vec2f = (i + vec2f(0.5)) * s; let h: f32 = h21(i + vec2f(60.0)); let d: f32 = ed(m).x + (h - 0.5) * 0.13 * u.amt; let near: f32 = 1.0 - ss(0.0, 0.14, abs(d)); let at: vec2f = mix(uv, unc(m), step(0.02, near));
  var c: vec4f = mix(mA(at), mB(at), step(0.0, d)); let f: vec2f = abs(fract(q / s) - vec2f(0.5)); let on: f32 = step(0.0, d) * ss(0.045, 0.0, d); c = lit(dim(c, 1.0 - 0.3 * near * step(0.42, max(f.x, f.y))), hue(h) * on * 0.45); return c;
}`,
  halftone: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let s: f32 = 0.032; let g: vec2f = rot(q, 0.5) / s; let m: vec2f = rot((floor(g) + vec2f(0.5)) * s, -0.5); let r: f32 = length(fract(g) - vec2f(0.5)); let d: f32 = ed(m).x; let g2: f32 = sat((d + 0.13) / 0.2) * 0.76; let g1: f32 = sat((d + 0.02) / 0.2) * 0.76; let w: f32 = u.px / s;
  let a: vec4f = mA(uv); let tone: vec3f = vec3f(0.08, 0.07, 0.12) + 0.25 * a.rgb; var c: vec4f = mix(a, vec4f(tone, 1.0), ss(-w, w, g2 - r) * step(0.001, g2)); return mix(c, mB(uv), ss(-w, w, g1 - r) * step(0.001, g1));
}`,
  glitch: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let tk: f32 = floor(u.p * 22.0); let row: f32 = floor(q.y * 26.0); let h: f32 = h21(vec2f(row, tk) + vec2f(70.0)); let j: f32 = (h - 0.5) * step(0.45, h21(vec2f(row, tk + 9.0) + vec2f(12.0))) * 0.3 * u.amt; let d: f32 = ed(q + vec2f(j, 0.0)).x; let n: f32 = 1.0 - ss(0.0, 0.17, abs(d)); let o: vec2f = vec2f(j * 0.6 * n, 0.0); let s: vec2f = vec2f(0.022 * n + 0.002, 0.0);
  let on: f32 = step(0.0, d); var c: vec4f = mix(cA(uv + o, s), cB(uv + o, s), on); let blk: f32 = step(0.93, h21(vec2f(floor(q.x * 9.0), row * 3.0 + tk) + vec2f(22.0))) * n; c = mix(c, vec4f(hue(h) * 0.9, 1.0), blk * 0.75); return dim(c, 1.0 - 0.28 * n * step(0.5, fract(q.y * 70.0)));
}`,
  layers: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let d: f32 = ed(q).x; let w: f32 = 0.055 * u.amt; var c: vec4f = mA(uv);
  for (var i: i32 = 0; i < 4; i++) { let k: f32 = d + w * (3.0 - f32(i)); let tint: vec3f = mix(u.col * (0.45 + 0.2 * f32(i)), vec3f(1.0), 0.06 * f32(i)); c = dim(c, 1.0 - 0.5 * shadow(-k, 0.016) * step(k, 0.0)); var s: vec4f = vec4f(tint * (0.96 + 0.06 * vn(q * 60.0)), 1.0); if (i == 3) { s = mB(uv); } c = mix(c, s, cov(-k)); }
  return c;
}`,
  holo: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let w: f32 = 0.085; let b: f32 = away(w * 0.55, w, e.x); let v: f32 = vn(q * 6.0 + vec2f(u.p * 4.0, 0.0)); let c: vec4f = AB(uv + e.yz * b * 0.03, e.x); let h: vec3f = hue(fract(e.x * 7.0 + v * 0.9 + q.x * 0.8 + u.p * 1.5)); let foil: f32 = 0.55 + 0.45 * sin((q.x + q.y) * 60.0 + v * 14.0);
  let s: vec3f = mix(vec3f(0.85), h, 0.62) * (0.62 + 0.4 * foil); return vec4f(mix(c.rgb, s, b * (0.5 + 0.35 * lum(c)) * min(u.amt, 1.3)), mix(c.a, 1.0, b));
}`,
  dust: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let g: vec2f = floor(q * 170.0); let h: f32 = h21(g + vec2f(300.0)); let d: f32 = ed(q).x; let l: f32 = ss(-0.04, 0.24, d); let fl: vec2f = curl(q * 3.5 + vec2f(u.p * 2.0)) * 0.1 * l * u.amt + vec2f(0.09, -0.07) * l * l; let q2: vec2f = q - fl; let d2: f32 = ed(q2).x; let gone: f32 = step(h, ss(-0.05, 0.22, d2));
  let a: vec4f = mA(unc(q2)); let grain: vec4f = lit(dim(a, 0.75 + 0.5 * h), vec3f(0.12, 0.08, 0.03) * l); return mix(mix(a, grain, step(0.001, l)), dim(mB(uv), 1.0 - 0.2 * (1.0 - ss(0.0, 0.25, d))), gone);
}`,
  echo: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let e: vec3f = ed(q); let w: f32 = 0.05; let k: f32 = floor(e.x / w); let odd: f32 = mod1(k, 2.0); let n: f32 = 1.0 - ss(0.0, 0.26, abs(e.x)); let z: vec2f = (uv - vec2f(0.5)) * (1.0 - 0.09 * k * step(0.2, n) * n * u.amt) + vec2f(0.5); var on: f32 = step(0.0, e.x); if (abs(e.x) < 0.2) { on = odd; }
  let c: vec4f = mix(mA(z), mB(z), on); let ln: f32 = ss(0.0045, 0.0015, abs(fract(e.x / w + 0.5) - 0.5) * w) * step(abs(e.x), 0.22); return lit(dim(c, 1.0 - 0.16 * n * odd), vec3f(ln * 0.75 * n));
}`,
};

const MOVES = {
  dive: 'return q * exp(-k * 1.9);',
  pullout: 'return q * exp(k * 1.5);',
  twist: 'return rot(q, k * 5.0 * exp(-dot(q, q) * 3.2)) * (1.0 - 0.25 * abs(k));',
  turn: 'return rot(q, k * PI) * (1.0 - 0.3 * abs(k));',
  pushleft: 'return q + vec2f(k * 1.9, 0.0);',
  pushright: 'return q - vec2f(k * 1.9, 0.0);',
  climb: 'return q - vec2f(0.0, k * 1.9);',
  drop: 'return q + vec2f(0.0, k * 1.9);',
  slant: 'return q + vec2f(k, -k) * 1.35;',
  bulge: 'let r: f32 = length(q) / length(u.ext); return q * mix(1.0, 0.12 + 0.88 * r * r, abs(k));',
  pinch: 'let r: f32 = length(q); return q * (1.0 + abs(k) * 2.6 * exp(-r * r * 9.0));',
  ripple: 'let r: f32 = length(q); return q + q / max(r, 0.001) * sin(r * 34.0 - k * 9.0) * 0.075 * abs(k);',
  flag: 'return q + vec2f(sin(q.y * 6.0 + k * 5.0) * 0.1, sin(q.x * 9.0 - k * 7.0) * 0.13) * abs(k);',
  wide: 'return vec2f(q.x * exp(-abs(k) * 3.2) + k * 0.25, q.y);',
  tall: 'return vec2f(q.x, q.y * exp(-abs(k) * 3.2) + k * 0.25);',
  tunnel: 'let r: f32 = max(length(q), 0.02); let t: vec2f = vec2f(atan2(q.y, q.x) / PI * 1.0, 0.24 / r + k * 1.2); return mix(q, t, ss(0.0, 0.7, abs(k)));',
  kaleido: 'let a: f32 = atan2(q.y, q.x) + k * 1.4; let w: f32 = PI / 6.0; let f: f32 = abs(mod1(a, 2.0 * w) - w); return mix(q, vec2f(cos(f), sin(f)) * length(q), ss(0.0, 0.45, abs(k)));',
  shear: 'return vec2f(q.x + q.y * k * 2.6, q.y * (1.0 - 0.2 * abs(k)));',
  tilt: 'let z: f32 = 1.0 + k * 0.92 * q.x / u.ext.x; return vec2f(q.x, q.y) / max(z, 0.07) * (1.0 - 0.45 * abs(k));',
  accordion: 'let g: f32 = q.x * 7.0; let f: f32 = abs(fract(g) - 0.5) - 0.25; return vec2f(q.x + f * k * 0.8, q.y * (1.0 + f * abs(k) * 1.9));',
  split: 'return q + vec2f(0.0, 1.0) * k * 1.4 * select(-1.0, 1.0, q.x < 0.0);',
  strips: 'let i: f32 = floor(q.y * 8.0); return q + vec2f(select(-1.0, 1.0, mod1(i, 2.0) < 0.5) * (0.8 + 0.9 * h11(i + 20.0)) * k, 0.0);',
  quake: 'return rot(q, sin(k * 31.0) * 0.11 * abs(k)) * (1.0 - 0.32 * abs(k)) + vec2f(sin(k * 43.0), cos(k * 37.0) - 1.0) * 0.12 * abs(k);',
  melt: 'let h: f32 = vn(vec2f(q.x * 11.0 + 20.0, 4.0)); return vec2f(q.x, q.y - abs(k) * (0.25 + 1.3 * h * h) * (0.6 + 0.4 * q.y / u.ext.y));',
};
// one picture of the move at time t, and the blurred one: `sp` pulls the colours apart in time
const MOTION = `
fn amount(t: f32) -> f32 { return pow(sat(t * 2.0), 2.6); }
fn look(q: vec2f, t: f32) -> vec4f { if (t < 0.5) { return mA(unc(go(q, amount(t)))); } return mB(unc(go(q, -amount(1.0 - t)))); }
fn moved(q: vec2f, sp: f32) -> vec4f {
  var n: i32 = 11; if (u.lite > 0.5) { n = 6; } var s: vec4f = vec4f(0.0); let w: f32 = 0.05 * min(u.amt, 1.6); let j: f32 = h21(floor(q / u.px)); // grain instead of stripes
  for (var i: i32 = 0; i < n; i++) {
    let o: f32 = ((f32(i) + j) / f32(n) - 0.5) * w;
    if (sp > 0.0) { let g: vec4f = look(q, u.p + o); s = s + vec4f(look(q, u.p + o - sp).r, g.g, look(q, u.p + o + sp).b, g.a); } else { s = s + look(q, u.p + o); }
  }
  return s / f32(n);
}`;
const LOOKS = {
  smooth: 'fn tr(uv: vec2f) -> vec4f { return moved(cen(uv), 0.0); }',
  prism: `fn tr(uv: vec2f) -> vec4f { let c: vec4f = moved(cen(uv), 0.05 * bell(u.p) + 0.001); let l: f32 = lum(c); return vec4f(max(mix(vec3f(l), c.rgb, 1.0 + 0.9 * bell(u.p)), vec3f(0.0)), c.a); }`,
  flash: `fn tr(uv: vec2f) -> vec4f { let q: vec2f = cen(uv); let c: vec4f = moved(q, 0.0); let k: f32 = pow(bell(u.p), 22.0) * u.amt; let l: f32 = lum(c); return lit(dim(c, 1.0 + k * 1.1 + 0.25 * bell(u.p)), vec3f(k * (0.25 + 0.45 * l) + k * 0.4 * exp(-dot(q, q) * 6.0))); }`,
  leak: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let c: vec4f = moved(q, 0.0); let k: f32 = bell(u.p) * u.amt; let n: f32 = fbm(q * 1.5 + vec2f(u.p * 3.5, 6.0)); let side: f32 = ss(0.25, 1.0, abs(q.x / u.ext.x + (u.p - 0.5) * 1.6)); let g: f32 = (n * 0.85 + side * 0.7) * k; return lit(vec4f(c.rgb * vec3f(1.0, 1.0 - 0.18 * k, 1.0 - 0.4 * k), c.a), vec3f(1.0, 0.33, 0.06) * g * 0.75 + vec3f(1.0, 0.75, 0.3) * pow(g, 3.0) * 0.6);
}`,
  dream: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let k: f32 = bell(u.p); let c: vec4f = moved(q, 0.0); var at: vec2f = go(q, amount(min(u.p, 0.4999))); if (u.p > 0.5) { at = go(q, -amount(1.0 - u.p)); } let s: vec4f = mix(softA(unc(at), 0.02 + 0.16 * k), softB(unc(at), 0.02 + 0.16 * k), ss(0.38, 0.62, u.p));
  let soft: vec3f = mix(c.rgb, s.rgb, 0.75 * k); let glow: vec3f = s.rgb * vec3f(1.0, 0.88, 0.98); return vec4f(vec3f(1.0) - (vec3f(1.0) - min(soft, vec3f(1.0))) * (vec3f(1.0) - min(glow * 0.75 * k * u.amt, vec3f(1.0))), c.a);
}`,
  duotone: `fn tr(uv: vec2f) -> vec4f { let c: vec4f = moved(cen(uv), 0.0); let k: f32 = ss(0.0, 0.55, bell(u.p)); let l: f32 = ss(0.02, 0.85, lum(c)); let dark: vec3f = vec3f(0.06, 0.03, 0.16) + 0.22 * u.col.brg; let d: vec3f = mix(mix(dark, u.col, ss(0.0, 0.6, l)), vec3f(1.0, 0.97, 0.9), ss(0.55, 1.0, l)); return vec4f(mix(c.rgb, d * c.a, k * min(u.amt, 1.0)), c.a); }`,
  tape: `fn tr(uv: vec2f) -> vec4f {
  let q: vec2f = cen(uv); let k: f32 = bell(u.p); let tk: f32 = floor(u.p * 30.0); let ln: f32 = floor(q.y * 110.0); let tear: f32 = exp(-pow((q.y / u.ext.y - 1.4 + u.p * 2.8) * 6.0, 2.0)); let j: f32 = (h21(vec2f(ln, tk) + vec2f(80.0)) - 0.5) * (0.025 + 0.35 * tear) * k * u.amt;
  let c: vec4f = moved(q + vec2f(j, 0.0), 0.018 * k + 0.001); let sn: f32 = h21(floor(q * vec2f(60.0, 110.0)) + vec2f(tk * 7.0 + 200.0)); let l: f32 = lum(c); let col: vec3f = mix(c.rgb, vec3f(l) * vec3f(0.95, 1.0, 1.08), 0.45 * k); return lit(dim(vec4f(col, c.a), 1.0 - 0.3 * k * step(0.5, fract(q.y * 55.0))), vec3f(step(0.86, sn) * (0.12 + 0.75 * tear) * k));
}`,
  mosaic: `fn tr(uv: vec2f) -> vec4f { let q: vec2f = cen(uv); let k: f32 = bell(u.p); let s: f32 = 0.012 * pow(2.0, floor(k * 3.6)); let g: vec2f = q / s; let m: vec2f = (floor(g) + vec2f(0.5)) * s; let c: vec4f = moved(mix(q, m, step(0.18, k)), 0.0); let f: vec2f = abs(fract(g) - vec2f(0.5)); let b: f32 = step(0.18, k) * u.amt; return lit(dim(c, 1.0 - 0.22 * b * step(0.44, max(f.x, f.y))), vec3f(0.12 * b * k * (h21(floor(g) + vec2f(floor(u.p * 12.0) + 40.0)) - 0.4))); }`,
};

const srcOf = (part, look) => {
  if (SHAPES[part] && MATERIALS[look]) return `${SHAPE_KIT}\nfn fd(q: vec2f) -> f32 { ${SHAPES[part]} }${EDGE}\n${MATERIALS[look]}`;
  if (MOVES[part] && LOOKS[look]) return `\nfn go(q: vec2f, k: f32) -> vec2f { ${MOVES[part]} }${MOTION}\n${LOOKS[look]}`;
  return null;
};
const known = new Map(MORE_TRANSITIONS.map((t) => [t.id, t])), made = new Map();
/** The drawing of one of the big library's transitions, or undefined. */
export function makerDef(id) {
  if (!known.has(id)) return undefined;
  if (!made.has(id)) made.set(id, { id, src: srcOf(...id.split('_')), color: known.get(id).color });
  return made.get(id);
}
