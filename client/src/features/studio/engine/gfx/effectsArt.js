/*
 * The art shelf: print, craft, glass, light and weather effects, written once for both engines
 * (dual.js has the rules of the language). The ready-made looks made with them:
 * shared/studio/effectLooks.js.
 */
import { dual } from './dual';
import { ang, chk, col, num, pct, sel } from './fxKit';

const seed = num('seed', 'Random Seed', 1, 0, 9999, 1);
const speed = (def = 1) => num('speed', 'Speed', def, 0, 20, 0.05);
const mixIn = pct('blend', 'Blend With Original', 0);

// the picture as an opaque-aware colour effect: `c` in (unpremultiplied), `v` out, `q` = p in project pixels
const paint = (body, help = '') => `${help}vec4 fx(vec2 p) {
  vec2 q = p / u_unit, s = u_res / u_unit;
  vec4 c = unp(at(u_tex, p));
  if (c.a <= 0.0) { return vec4(0.0); }
  vec3 v = c.rgb;
  ${body}
  return pre(vec4(sat(v), c.a));
}`;
const PICK = `vec3 look(vec2 q) { return unp(at(u_tex, clamp(q * u_unit, vec2(0.5), u_res - vec2(0.5)))).rgb; }
`;
const TURN = `vec2 turn(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
`;
// uneven cells of size 1: (distance to the edge, the cell's own point, its number 0..1)
const CELL = `vec4 cell(vec2 x, float k) {
  vec2 n = floor(x), f = fract(x), best = vec2(0.0), home = vec2(0.0);
  float m = 9.0, e = 9.0;
  for (float j = -1.0; j <= 1.0; j += 1.0) { for (float i = -1.0; i <= 1.0; i += 1.0) {
    vec2 g = vec2(i, j);
    vec2 r = g + vec2(rnd(n + g, k), rnd(n + g, k + 1.0)) - f;
    float d = dot(r, r);
    if (d < m) { m = d; best = r; home = g; }
  } }
  for (float j = -2.0; j <= 2.0; j += 1.0) { for (float i = -2.0; i <= 2.0; i += 1.0) {
    vec2 g = home + vec2(i, j);
    vec2 r = g + vec2(rnd(n + g, k), rnd(n + g, k + 1.0)) - f;
    vec2 w = r - best;
    if (dot(w, w) > 0.00001) { e = min(e, dot(0.5 * (best + r), normalize(w))); }
  } }
  return vec4(e, x + best, rnd(n + home, k + 2.0));
}
`;
// how strong the picture's edges are around q, e project pixels apart
const EDGES = `float tone(vec2 q) { return luma(look(q)); }
float edges(vec2 q, float e) {
  vec2 x = vec2(e, 0.0), y = vec2(0.0, e);
  return length(vec2(tone(q + x) - tone(q - x) + 0.5 * (tone(q + x + y) - tone(q - x + y)) + 0.5 * (tone(q + x - y) - tone(q - x - y)), tone(q + y) - tone(q - y) + 0.5 * (tone(q + x + y) - tone(q + x - y)) + 0.5 * (tone(q - x + y) - tone(q - x - y))));
}
`;

export const ART_GFX = [
  // ---- print and drawing ----
  dual({
    type: 'crossHatch', name: 'Cross Hatch', group: 'Stylize',
    params: [num('size', 'Line Distance', 9, 3, 100, 0.5), ang('angle', 'Angle', 42), num('rough', 'Hand Shake', 2, 0, 20, 0.1), col('ink', 'Ink', '#1a1a22'), col('paper', 'Paper', '#f4efe4'), pct('tint', 'Keep Picture Colours', 0), mixIn],
    code: paint(`float l = luma(c.rgb), k = 0.0;
  vec2 w = q + vec2(vnoise(q / 23.0), vnoise(q / 23.0 + vec2(40.0))) * u_rough * 2.0;
  for (float i = 0.0; i < 4.0; i += 1.0) {
    float y = turn(w, radians(u_angle + i * 47.0)).y / u_size;
    float dark = sat((0.86 - i * 0.2 - l) * 3.2);
    k = max(k, smoothstep(0.08 + 0.34 * dark, 0.02 + 0.3 * dark, abs(fract(y) - 0.5)) * step(0.01, dark) * (0.75 + 0.25 * vnoise(q / 5.0 + vec2(i * 31.0))));
  }
  vec3 paper = u_paper * (0.96 + 0.06 * vnoise(q / 2.5));
  v = mix(mix(paper, mix(u_ink, c.rgb * 0.75, u_tint / 100.0), k), c.rgb, u_blend / 100.0);`, TURN),
  }),
  dual({
    type: 'engraving', name: 'Engraving', group: 'Stylize',
    params: [num('size', 'Line Distance', 10, 3, 100, 0.5), ang('angle', 'Angle', 0), num('wave', 'Wave', 14, 0, 200, 0.5), num('relief', 'Follow the Picture', 30, -200, 200, 1), col('ink', 'Ink', '#173a2c'), col('paper', 'Paper', '#eef1e2'), mixIn],
    code: paint(`float l = luma(c.rgb);
  vec2 w = turn(q, radians(u_angle));
  float y = (w.y + sin(w.x / 60.0) * u_wave + l * u_relief) / u_size;
  float k = smoothstep(0.06, -0.06, abs(fract(y) - 0.5) - (1.0 - l) * 0.47);
  v = mix(mix(u_paper, u_ink, k), c.rgb, u_blend / 100.0);`, TURN),
  }),
  dual({
    type: 'stipple', name: 'Stipple Dots', group: 'Stylize',
    params: [num('size', 'Dot Size', 6, 2, 60, 0.5), col('ink', 'Ink', '#111111'), col('paper', 'Paper', '#f7f3ea'), pct('tint', 'Keep Picture Colours', 0), mixIn, seed],
    code: paint(`float k = 0.0;
  for (float n = 0.0; n < 3.0; n += 1.0) {
    vec2 g = turn(q, n * 0.7) / u_size + vec2(n * 7.3), i = floor(g);
    vec2 o = vec2(rnd(i, u_seed + n * 5.0), rnd(i, u_seed + 1.0 + n * 5.0)) * 0.5 + vec2(0.25);
    vec2 back = turn((i + o - vec2(n * 7.3)) * u_size, -n * 0.7);
    float dark = 1.0 - luma(look(back));
    float r = 0.42 * sqrt(sat(dark * 1.25 - rnd(i, u_seed + 3.0 + n * 5.0) * 0.75));
    k = max(k, smoothstep(r + 0.08, r - 0.08, length(fract(g) - o)) * step(0.02, r));
  }
  v = mix(mix(u_paper, mix(u_ink, c.rgb * 0.8, u_tint / 100.0), k), c.rgb, u_blend / 100.0);`, PICK + TURN),
  }),
  dual({
    type: 'risograph', name: 'Risograph Print', group: 'Stylize',
    params: [col('ink1', 'Ink 1', '#ff48b0'), col('ink2', 'Ink 2', '#0078bf'), col('paper', 'Paper', '#f6f0e1'), num('shift', 'Misprint', 6, 0, 80, 0.5), num('size', 'Screen Size', 6, 2, 40, 0.5), pct('grain', 'Ink Grain', 45)],
    code: paint(`vec3 a = look(q + vec2(u_shift, u_shift * 0.4)), b = look(q - vec2(u_shift * 0.8, -u_shift * 0.3));
  vec2 g = fract(turn(q, 0.4) / u_size) - vec2(0.5), h = fract(turn(q, 1.3) / u_size) - vec2(0.5);
  float d1 = 1.0 - (a.g * 0.6 + a.b * 0.4), d2 = 1.0 - (b.r * 0.7 + b.g * 0.3);
  float n = vnoise(q / 1.7) * 0.6 + vnoise(q / 6.0) * 0.4;
  float k1 = smoothstep(-0.12, 0.12, d1 * 0.78 - length(g)) * (1.0 - u_grain / 100.0 * smoothstep(0.45, 0.8, n));
  float k2 = smoothstep(-0.12, 0.12, d2 * 0.78 - length(h)) * (1.0 - u_grain / 100.0 * smoothstep(0.5, 0.2, n));
  v = u_paper * mix(vec3(1.0), u_ink1, k1) * mix(vec3(1.0), u_ink2, k2);`, PICK + TURN),
  }),
  dual({
    type: 'waterColor', name: 'Watercolour', group: 'Stylize',
    params: [num('size', 'Brush Size', 26, 4, 200, 0.5), pct('wet', 'Wet Edges', 60), pct('paperTex', 'Paper Grain', 50), pct('wash', 'Wash Out', 25), col('paper', 'Paper', '#fbf8f0')],
    code: paint(`vec2 w = vec2(fbm(q / u_size, 3.0, 0.0), fbm(q / u_size + vec2(31.0), 3.0, 0.0)) - vec2(0.5);
  vec3 sum = vec3(0.0);
  for (float i = 0.0; i < 9.0; i += 1.0) { sum += look(q + w * u_size * 1.6 + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt(i / 9.0) * u_size * 0.34); }
  v = sum / 9.0;
  vec3 steps = floor(v * 7.0 + vec3(0.5)) / 7.0;
  v = mix(v, steps, 0.55);
  float e = edges(q + w * u_size * 1.6, u_size * 0.16);
  v = v * (1.0 - u_wet / 100.0 * smoothstep(0.12, 0.8, e) * 0.75);
  v = mix(v, u_paper, u_wash / 100.0 * (0.4 + 0.9 * fbm(q / 170.0, 3.0, 4.0)) + 0.12 * luma(v));
  v = v * (1.0 - u_paperTex / 100.0 * 0.22 * (vnoise(q / 2.2) * 0.6 + vnoise(q / 5.0) * 0.4));`, PICK + EDGES),
  }),
  dual({
    type: 'blueprint', name: 'Blueprint', group: 'Stylize',
    params: [col('line1', 'Lines', '#e8f4ff'), col('paper', 'Paper', '#123c7c'), num('width', 'Line Width', 1.6, 0.5, 12, 0.1), num('strength', 'Line Strength', 2.4, 0, 10, 0.1), num('grid', 'Grid Size', 54, 0, 400, 1), pct('shade', 'Shading', 18)],
    code: paint(`float e = sat(edges(q, u_width) * u_strength - 0.12);
  float g = 0.0;
  if (u_grid > 1.0) {
    vec2 a = abs(fract(q / u_grid) - vec2(0.5)) * u_grid, b = abs(fract(q / u_grid / 5.0) - vec2(0.5)) * u_grid * 5.0;
    g = max(0.16 * step(u_grid * 0.5 - 1.0, max(a.x, a.y)), 0.3 * step(u_grid * 2.5 - 1.2, max(b.x, b.y)));
  }
  v = mix(u_paper * (0.93 + 0.1 * vnoise(q / 60.0)), u_line1, sat(e + g + luma(c.rgb) * u_shade / 100.0));`, PICK + EDGES),
  }),
  dual({
    type: 'contourLines', name: 'Contour Lines', group: 'Stylize',
    params: [num('levels', 'Lines', 12, 2, 60, 1), num('width', 'Line Width', 1.4, 0.3, 10, 0.1), col('color', 'Line Colour', '#ffffff'), pct('dark', 'Darken Picture', 55), num('speed', 'Drift', 0.4, -10, 10, 0.05), num('soft', 'Smoothness', 10, 1, 80, 0.5)],
    code: paint(`float h = height(q) * u_levels + u_time * u_speed, e = 2.0;
  float slope = length(vec2(height(q + vec2(e, 0.0)) - height(q - vec2(e, 0.0)), height(q + vec2(0.0, e)) - height(q - vec2(0.0, e)))) / (2.0 * e) * u_levels;
  float d = abs(fract(h) - 0.5) / max(slope, 0.004);
  float k = smoothstep(u_width + 0.8, u_width - 0.8, d) * smoothstep(0.004, 0.012, slope);
  v = mix(c.rgb * (1.0 - u_dark / 100.0), u_color, k);`, `${PICK}float height(vec2 q) {
  float s = 0.0;
  for (float i = 0.0; i < 8.0; i += 1.0) { s += luma(look(q + vec2(cos(i * 0.785), sin(i * 0.785)) * u_soft)); }
  return s / 8.0;
}
`),
  }),
  dual({
    type: 'paperCut', name: 'Paper Cut', group: 'Stylize',
    params: [num('levels', 'Layers', 5, 2, 12, 1), num('depth', 'Shadow Distance', 10, 0, 80, 0.5), col('low', 'Bottom Paper', '#1b2a52'), col('high', 'Top Paper', '#ffd9a0'), pct('own', 'Keep Picture Colours', 0), num('soft', 'Smoothness', 12, 1, 80, 0.5)],
    code: paint(`float h = level(q), up = level(q - vec2(u_depth, u_depth)), up2 = level(q - vec2(u_depth, u_depth) * 0.5);
  float k = h / max(1.0, u_levels - 1.0);
  v = mix(mix(u_low, u_high, k), floor(c.rgb * u_levels) / max(1.0, u_levels - 1.0), u_own / 100.0);
  v = v * (1.0 - 0.32 * step(h + 0.5, up) - 0.22 * step(h + 0.5, up2)) * (0.95 + 0.08 * vnoise(q / 2.0));`, `${PICK}float level(vec2 q) {
  float s = 0.0;
  for (float i = 0.0; i < 10.0; i += 1.0) { s += luma(look(q + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt((i + 0.5) / 10.0) * u_soft)); }
  return min(floor(s / 10.0 * u_levels), u_levels - 1.0);
}
`),
  }),
  // ---- craft and tiles ----
  dual({
    type: 'stainedGlass', name: 'Stained Glass', group: 'Stylize',
    params: [num('size', 'Piece Size', 64, 8, 600, 1), num('lead', 'Lead Width', 5, 0, 60, 0.5), col('color', 'Lead Colour', '#14110f'), pct('light', 'Light Through', 45), num('rich', 'Colour Strength (%)', 140, 0, 300, 1), seed],
    code: paint(`vec4 k = cell(q / u_size, u_seed);
  v = look(k.yz * u_size);
  float l = luma(v);
  v = max(mix(vec3(l), v, u_rich / 100.0), vec3(0.0));
  v = v * (0.86 + 0.28 * k.w) * (0.82 + 0.3 * vnoise(q / 17.0 + vec2(k.w * 90.0)));
  float d = k.x * u_size;
  v += v * u_light / 100.0 * (1.0 - exp(-d / u_size * 5.0));
  v = mix(u_color * (0.7 + 0.9 * smoothstep(u_lead * 0.5, 0.0, d)), v, smoothstep(u_lead * 0.5 - 0.8, u_lead * 0.5 + 0.8, d));`, PICK + CELL),
  }),
  dual({
    type: 'lowPoly', name: 'Low Poly', group: 'Stylize',
    params: [num('size', 'Triangle Size', 60, 8, 600, 1), pct('facet', 'Facet Light', 35), num('edge', 'Edge Lines', 0, 0, 20, 0.1), col('color', 'Edge Colour', '#ffffff'), seed],
    code: paint(`vec2 g = vec2(q.x - q.y * 0.57735, q.y * 1.1547) / u_size;
  vec2 i = floor(g), f = fract(g);
  float up = step(1.0, f.x + f.y);
  vec2 m = i + mix(vec2(0.3333), vec2(0.6667), up);
  vec2 home = vec2(m.x + m.y * 0.5, m.y * 0.866) * u_size;
  float r = rnd(i, u_seed + up);
  v = (look(home) * 2.0 + look(home + vec2(u_size * 0.2, 0.0)) + look(home - vec2(0.0, u_size * 0.2))) / 4.0;
  v = v * (1.0 + (r - 0.5) * u_facet / 50.0) + vec3((r - 0.5) * u_facet / 900.0);
  vec2 k = mix(f, vec2(1.0) - f, up);
  float d = min(min(k.x, k.y), 1.0 - k.x - k.y) * u_size * 0.866;
  v = mix(v, u_color, step(0.05, u_edge) * smoothstep(u_edge, u_edge * 0.4, d));`, PICK),
  }),
  dual({
    type: 'hexTiles', name: 'Hexagon Tiles', group: 'Stylize',
    params: [num('size', 'Tile Size', 44, 6, 500, 0.5), num('gap', 'Gap', 3, 0, 60, 0.5), col('color', 'Gap Colour', '#0c0d12'), pct('raise', 'Raised Look', 45), num('pop', 'Tiles That Blink (%)', 0, 0, 100, 1), speed()],
    code: paint(`vec2 k = vec2(1.0, 1.7320508), x = q / u_size;
  vec2 a = floor(x / k + vec2(0.5)) * k, b = (floor((x - k * 0.5) / k + vec2(0.5)) + vec2(0.5)) * k;
  vec2 home = a;
  if (dot(x - b, x - b) < dot(x - a, x - a)) { home = b; }
  vec2 d = x - home, w = abs(d);
  float e = (0.5 - max(w.x, w.x * 0.5 + w.y * 0.866)) * u_size;
  v = look(home * u_size);
  float r = rnd(floor(home * 2.0 + vec2(0.5)), 3.0);
  v = v * (1.0 + u_raise / 100.0 * (0.55 * dot(d, vec2(-0.6, -0.8)) + 0.35 * smoothstep(5.0, 0.0, e - u_gap * 0.5) * sign(dot(d, vec2(-0.6, -0.8)))));
  v += vec3(0.5) * step(1.0 - u_pop / 100.0, r) * pow(0.5 + 0.5 * sin(u_time * u_speed * 3.0 + r * 90.0), 6.0);
  v = mix(u_color, v, smoothstep(u_gap * 0.5 - 0.7, u_gap * 0.5 + 0.7, e));`, PICK),
  }),
  dual({
    type: 'toyBricks', name: 'Toy Bricks', group: 'Stylize',
    params: [num('size', 'Brick Size', 34, 8, 300, 0.5), num('colors', 'Colour Steps', 6, 2, 32, 1), pct('raise', 'Shine', 60)],
    code: paint(`vec2 i = floor(q / u_size), f = fract(q / u_size) - vec2(0.5);
  v = look((i + vec2(0.5)) * u_size);
  float l = max(luma(v), 0.02);
  v = floor(mix(vec3(l), v, 1.35) * u_colors + vec3(0.497)) / u_colors;
  float r = length(f), k = u_raise / 100.0, stud = smoothstep(0.33, 0.3, r), side = dot(f / max(r, 0.001), vec2(-0.6, -0.8));
  v = v * (1.0 - 0.4 * k * smoothstep(0.42, 0.3, length(f - vec2(0.05, 0.07))) * (1.0 - stud));
  v = v * (1.0 + k * stud * 0.14) + vec3(k * 0.42 * smoothstep(0.22, 0.29, r) * stud * max(side, 0.0)) - vec3(k * 0.2 * smoothstep(0.22, 0.29, r) * stud * max(-side, 0.0));
  float e = 0.5 - max(abs(f.x), abs(f.y));
  v = v * (1.0 - 0.45 * k * smoothstep(0.045, 0.0, e));`, PICK),
  }),
  dual({
    type: 'crossStitch', name: 'Cross Stitch', group: 'Stylize',
    params: [num('size', 'Stitch Size', 15, 5, 120, 0.5), num('thick', 'Thread Width (%)', 42, 5, 100, 1), col('cloth', 'Cloth', '#efe7d6'), num('colors', 'Thread Colours', 9, 2, 40, 1)],
    code: paint(`vec2 i = floor(q / u_size), f = fract(q / u_size) - vec2(0.5);
  vec3 t = floor(look((i + vec2(0.5)) * u_size) * u_colors + vec3(0.5)) / u_colors;
  float a = abs(f.x - f.y) * 0.707, b = abs(f.x + f.y) * 0.707, w = u_thick / 200.0;
  float ka = smoothstep(w, w * 0.75, a), kb = smoothstep(w, w * 0.75, b);
  float weave = 0.5 + 0.5 * step(0.5, fract(q.x / 3.0)) * step(0.5, fract(q.y / 3.0));
  v = u_cloth * (0.8 + 0.2 * weave);
  v = v * (1.0 - 0.35 * max(smoothstep(w * 1.9, w, a), smoothstep(w * 1.9, w, b)));
  v = mix(v, t * (0.72 + 0.4 * (1.0 - a / w) + 0.12 * sin((f.x + f.y) * 26.0)), ka);
  v = mix(v, t * (0.8 + 0.45 * (1.0 - b / w) + 0.12 * sin((f.x - f.y) * 26.0)), kb);`, PICK),
  }),
  dual({
    type: 'ledWall', name: 'LED Wall', group: 'Stylize',
    params: [num('size', 'Lamp Distance', 13, 4, 120, 0.5), num('lamp', 'Lamp Size (%)', 62, 10, 100, 1), num('bright', 'Brightness (%)', 170, 50, 400, 1), sel('shape', 'Lamps', [[0, 'Round'], [1, 'Square'], [2, 'Red, green, blue strips']]), num('speed', 'Refresh Line', 0.4, 0, 10, 0.05)],
    code: paint(`vec2 i = floor(q / u_size), f = fract(q / u_size) - vec2(0.5);
  v = look((i + vec2(0.5)) * u_size) * u_bright / 100.0;
  float r = length(f) * 2.0, w = u_lamp / 100.0;
  if (u_shape > 0.5) { r = max(abs(f.x), abs(f.y)) * 2.0; }
  float k = smoothstep(w + 0.12, w - 0.12, r) + 0.18 * exp(-r * 2.0);
  if (u_shape > 1.5) { v = v * vec3(step(f.x, -0.17), step(-0.17, f.x) * step(f.x, 0.17), step(0.17, f.x)) * 2.4; k = smoothstep(w + 0.1, w - 0.1, abs(f.y) * 2.0); }
  float y = fract(q.y / s.y - u_time * u_speed);
  v = v * k * (1.0 + 0.35 * step(0.001, u_speed) * smoothstep(0.86, 1.0, y));`, PICK),
  }),
  // ---- glass and liquid ----
  dual({
    type: 'flutedGlass', name: 'Fluted Glass', group: 'Distort', hot: true,
    params: [num('size', 'Rib Width', 58, 6, 600, 0.5), num('bend', 'Bend', 60, -400, 400, 0.5), ang('angle', 'Angle', 0), pct('shine', 'Shine', 35), num('split', 'Colour Split', 4, 0, 60, 0.5), num('speed', 'Slide', 0, -20, 20, 0.05)],
    code: `${TURN}vec4 fx(vec2 p) {
  float a = radians(u_angle), x = turn(p / u_unit, -a).x + u_time * u_speed * 20.0;
  float f = fract(x / u_size) * 2.0 - 1.0;
  float k = f * abs(f) * 0.6 + f * 0.4;
  vec2 d = turn(vec2(1.0, 0.0), a) * u_unit;
  vec4 c = at(u_tex, p - d * k * u_bend), r = at(u_tex, p - d * (k * u_bend + u_split * f)), b = at(u_tex, p - d * (k * u_bend - u_split * f));
  vec3 v = vec3(r.r, c.g, b.b);
  float sh = u_shine / 100.0;
  v += vec3(sh * 0.55 * pow(sat(1.0 - abs(f + 0.55) * 2.6), 2.0) * c.a);
  v = v * (1.0 - sh * 0.55 * smoothstep(0.72, 1.0, abs(f)));
  return vec4(v, c.a);
}`,
  }),
  dual({
    type: 'crystalFacets', name: 'Crystal Facets', group: 'Distort',
    params: [num('size', 'Facet Size', 130, 10, 1000, 1), num('bend', 'Bend', 60, 0, 600, 1), num('split', 'Colour Split', 14, 0, 200, 0.5), pct('shine', 'Edge Light', 45), num('speed', 'Turn', 0.3, 0, 10, 0.05), seed],
    code: `${CELL}vec4 fx(vec2 p) {
  vec2 q = p / u_unit;
  vec4 k = cell(q / u_size, u_seed);
  float a = k.w * 6.2831 + u_time * u_speed;
  vec2 d = vec2(cos(a), sin(a)) * u_unit;
  float s = 0.4 + 0.6 * fract(k.w * 7.0);
  vec4 c = at(u_tex, p + d * u_bend * s);
  vec3 v = vec3(at(u_tex, p + d * (u_bend * s + u_split)).r, c.g, at(u_tex, p + d * (u_bend * s - u_split)).b);
  v = v * (0.88 + 0.26 * fract(k.w * 13.0));
  v += vec3(u_shine / 100.0 * c.a) * (exp(-k.x * u_size / 2.5) * 0.7 + 0.16 * pow(0.5 + 0.5 * cos(a), 8.0));
  return vec4(v, c.a);
}`,
  }),
  dual({
    type: 'rainGlass', name: 'Rain on Glass', group: 'Simulation', hot: true,
    params: [num('size', 'Drop Size', 90, 20, 600, 1), pct('amount', 'Amount of Drops', 55), num('bend', 'Bend', 70, 0, 400, 1), pct('mist', 'Mist', 45), speed(), seed],
    code: `vec3 drops(vec2 q, float size, float k) {
  vec2 g = vec2(q.x / size, q.y / size / 2.4), i = floor(g);
  float col1 = rnd(vec2(i.x, 1.0), k), t = u_time * u_speed * (0.14 + 0.18 * col1) + col1 * 10.0;
  g.y = g.y - t;
  i = floor(g);
  vec2 f = fract(g);
  float r = rnd(i, k + 2.0);
  if (r > u_amount / 100.0) { return vec3(0.0); }
  float slide = fract(u_time * u_speed * 0.23 + r * 17.0);
  vec2 home = vec2(0.3 + 0.4 * rnd(i, k + 3.0) + 0.05 * sin(f.y * 20.0 + r * 9.0), 0.25 + 0.5 * (slide * slide * (3.0 - 2.0 * slide)));
  vec2 d = vec2(f.x - home.x, (f.y - home.y) * 2.4);
  float R = 0.13 + 0.1 * r, l = length(d);
  float m = smoothstep(R, R * 0.8, l);
  float trail = smoothstep(0.05, 0.02, abs(d.x)) * step(f.y, home.y) * smoothstep(0.0, 0.3, f.y) * 0.35;
  return vec3(d / R * m + vec2(d.x * 14.0, 0.0) * trail * (1.0 - m), max(m, trail));
}
vec4 fx(vec2 p) {
  vec2 q = p / u_unit;
  vec3 a = drops(q, u_size, u_seed), b = drops(q + vec2(37.0, 91.0), u_size * 0.52, u_seed + 9.0);
  vec2 si = floor(q / 17.0), sf = fract(q / 17.0) - vec2(0.3 + 0.4 * rnd(si, 5.0), 0.3 + 0.4 * rnd(si, 6.0));
  float sm = smoothstep(0.24, 0.12, length(sf)) * step(rnd(si, 7.0), u_amount / 170.0);
  vec2 n = a.xy + b.xy + sf * 4.0 * sm;
  float m = sat(a.z + b.z + sm);
  float blur = u_mist / 100.0 * 26.0 * u_unit * (1.0 - m);
  vec4 c = vec4(0.0);
  for (float i = 0.0; i < 12.0; i += 1.0) { c += at(u_tex, p - n * u_bend * u_unit + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt(i / 12.0) * blur); }
  c = c / 12.0;
  float l = dot(n, vec2(-0.5, -0.7));
  vec3 v = c.rgb * (1.0 - 0.3 * m * sat(-l)) + vec3(0.55 * m * pow(sat(l), 4.0) + 0.05 * u_mist / 100.0 * (1.0 - m)) * c.a;
  return vec4(v, c.a);
}`,
  }),
  dual({
    type: 'underwater', name: 'Under Water', group: 'Simulation',
    params: [num('amount', 'Bend', 12, 0, 200, 0.5), num('size', 'Wave Size', 220, 20, 2000, 1), col('color', 'Water Colour', '#0a6fae'), pct('depth', 'Depth', 55), pct('light', 'Light Rays', 50), speed()],
    code: `vec4 fx(vec2 p) {
  vec2 q = p / u_unit;
  float t = u_time * u_speed;
  vec2 o = vec2(sin(q.y / u_size * 9.0 + t * 1.3) + sin(q.x / u_size * 5.0 - t), cos(q.x / u_size * 8.0 + t * 1.1) + sin(q.y / u_size * 6.0 + t * 0.7));
  vec4 c = unp(at(u_tex, p + o * u_amount * 0.5 * u_unit));
  float y = p.y / u_res.y, w = 0.0;
  vec2 k = q / u_size * 3.0;
  for (float i = 1.0; i < 4.0; i += 1.0) { k += vec2(sin(k.y * 1.4 + t * 0.6 + i * 2.0), cos(k.x * 1.3 - t * 0.5 + i)) * 0.7; w += 0.02 / (0.03 + abs(sin(k.x + k.y))); }
  float ray = pow(0.5 + 0.5 * sin((q.x + q.y * 0.45) / u_size * 7.0 + t * 0.5 + sin(q.x / u_size * 3.0 - t * 0.3) * 2.0), 5.0) * (1.0 - y);
  vec3 v = mix(c.rgb, luma(c.rgb) * u_color * 1.9 + u_color * 0.25, u_depth / 100.0 * (0.55 + 0.45 * y));
  v += (vec3(0.6, 0.9, 1.0) * w * 0.22 + vec3(0.7, 0.95, 1.0) * ray * 0.45) * u_light / 100.0;
  return pre(vec4(sat(v), c.a));
}`,
  }),
  dual({
    type: 'liquidChrome', name: 'Liquid Chrome', group: 'Stylize', hot: true,
    params: [num('relief', 'Relief', 40, 0, 300, 1), num('soft', 'Smoothness', 12, 1, 120, 0.5), num('bands', 'Reflections', 1.6, 0.2, 10, 0.05), col('dark', 'Dark', '#15181f'), col('bright', 'Bright', '#ffffff'), pct('own', 'Picture Colours', 15), num('speed', 'Flow', 0.5, 0, 20, 0.05)],
    code: paint(`float e = max(2.0, u_soft * 0.6);
  vec2 g = vec2(height(q + vec2(e, 0.0)) - height(q - vec2(e, 0.0)), height(q + vec2(0.0, e)) - height(q - vec2(0.0, e))) * u_relief / 10.0;
  vec3 n = normalize(vec3(-g + (vec2(vnoise(q / 160.0 + vec2(u_time * u_speed * 0.4)), vnoise(q / 160.0 + vec2(9.0))) - vec2(0.5)) * 0.9, 1.0));
  float h = n.y * 1.1 + n.x * 0.6 + height(q) * 0.7;
  float w = 0.5 + 0.5 * sin(h * u_bands * 6.2831 + u_time * u_speed);
  float k = smoothstep(0.1, 0.9, w) * 0.75 + 0.35 * pow(w, 9.0);
  v = mix(mix(u_dark, u_bright, sat(k)), c.rgb * (0.4 + 1.1 * k), u_own / 100.0) + vec3(0.6 * pow(sat(dot(n, normalize(vec3(-0.5, -0.7, 0.5)))), 30.0));`, `${PICK}float height(vec2 q) {
  float s = 0.0;
  for (float i = 0.0; i < 7.0; i += 1.0) { s += luma(look(q + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt((i + 0.5) / 7.0) * u_soft)); }
  return s / 7.0;
}
`),
  }),
  dual({
    type: 'oilSlick', name: 'Rainbow Film', group: 'Color Correction',
    params: [pct('amount', 'Amount', 60), num('bands', 'Bands', 2.5, 0.2, 20, 0.05), num('size', 'Pattern Size', 260, 20, 3000, 1), sel('mode', 'Mix', [[0, 'Soft light'], [1, 'Screen'], [2, 'Colour only']]), speed(0.6)],
    code: paint(`float l = luma(c.rgb), t = u_time * u_speed * 0.25;
  float n = fbm(q / u_size + vec2(t, -t * 0.6), 4.0, t);
  vec3 h = vec3(0.5) + 0.5 * cos(6.2831 * (vec3(n * u_bands + l * 0.8) + vec3(0.0, 0.33, 0.67)));
  vec3 r = mix(2.0 * c.rgb * h + c.rgb * c.rgb * (vec3(1.0) - 2.0 * h), sqrt(max(c.rgb, vec3(0.0))) * (2.0 * h - vec3(1.0)) + 2.0 * c.rgb * (vec3(1.0) - h), step(vec3(0.5), h));
  if (u_mode > 0.5) { r = vec3(1.0) - (vec3(1.0) - c.rgb) * (vec3(1.0) - h * 0.7); }
  if (u_mode > 1.5) { r = h * (l / max(luma(h), 0.08)); }
  v = mix(c.rgb, r, u_amount / 100.0);`),
  }),
  // ---- light ----
  dual({
    type: 'hologram', name: 'Hologram', group: 'Light', hot: true,
    params: [col('color', 'Colour', '#35e8ff'), num('lines', 'Line Distance', 6, 2, 60, 0.5), pct('flicker', 'Flicker', 35), num('jitter', 'Jumps', 26, 0, 300, 1), pct('own', 'Picture Colours', 20), pct('clear', 'See-through', 25), speed()],
    code: `${PICK}${EDGES}vec4 fx(vec2 p) {
  float t = u_time * u_speed, tick = floor(t * 9.0), y0 = p.y / u_unit;
  float row = floor(y0 / 34.0), j = (rnd(vec2(row, tick), 2.0) - 0.5) * step(0.9, rnd(vec2(row, tick), 3.0)) * u_jitter * 2.0;
  vec2 q = p / u_unit + vec2(j, 0.0);
  vec4 c = unp(at(u_tex, q * u_unit));
  float l = luma(c.rgb);
  vec3 v = mix(u_color * (0.18 + 1.05 * l), c.rgb, u_own / 100.0);
  v += u_color * edges(q, 2.0) * 0.55;
  float s = 0.5 + 0.5 * sin(y0 / u_lines * 6.2831 - t * 5.0);
  v = v * (0.72 + 0.4 * s) + u_color * 0.25 * smoothstep(0.93, 1.0, fract(y0 / 900.0 - t * 0.3));
  v = v * (1.0 - u_flicker / 100.0 * 0.6 * rnd(vec2(tick, 4.0), 5.0));
  return pre(vec4(sat(v), c.a * (1.0 - u_clear / 100.0 * (1.0 - 0.75 * l) * (0.6 + 0.4 * s))));
}`,
  }),
  dual({
    type: 'xRay', name: 'X-ray', group: 'Color Correction',
    params: [col('color', 'Glow Colour', '#9fd8ff'), col('dark', 'Background', '#02060f'), num('edge', 'Edges', 1.6, 0, 10, 0.05), num('contrast', 'Contrast (%)', 130, 20, 400, 1), chk('flip', 'Keep Light Parts Light')],
    code: paint(`float l = luma(c.rgb), k = pick(u_flip > 0.5, l, 1.0 - l);
  k = sat((k - 0.5) * u_contrast / 100.0 + 0.42);
  v = mix(u_dark, u_color, k * k * 0.85) + u_color * edges(q, 2.5) * u_edge * 0.5;
  v += vec3(pow(k, 6.0) * 0.35);`, PICK + EDGES),
  }),
  dual({
    type: 'bokehLights', name: 'Bokeh Lights', group: 'Light', hot: true,
    params: [col('c1', 'Colour 1', '#ffd27a'), col('c2', 'Colour 2', '#ff7ab8'), num('size', 'Size', 90, 10, 600, 1), pct('amount', 'Amount', 50), sel('shape', 'Shape', [[0, 'Round'], [1, 'Hexagon'], [2, 'Heart'], [3, 'Star']]), num('bright', 'Brightness (%)', 60, 0, 200, 1), speed(0.6), seed],
    code: paint(`vec3 sum = vec3(0.0);
  for (float n = 0.0; n < 3.0; n += 1.0) {
    float z = u_size * (1.0 + n * 0.7);
    vec2 g = q / z / 1.5 + vec2(n * 5.3 + u_time * u_speed * 0.05 * (n - 1.0), n * 3.1 + u_time * u_speed * 0.09 * (1.0 + n * 0.4)), i = floor(g);
    for (float y = -1.0; y <= 1.0; y += 1.0) { for (float x = -1.0; x <= 1.0; x += 1.0) {
      vec2 k = i + vec2(x, y);
      float r = rnd(k, u_seed + n * 7.0);
      if (r < u_amount / 100.0) {
        vec2 d = (g - k - vec2(rnd(k, u_seed + 1.0 + n * 7.0), rnd(k, u_seed + 2.0 + n * 7.0))) * 1.5;
        float R = 0.3 + 0.28 * rnd(k, u_seed + 3.0 + n * 7.0), e = away(d) / R;
        float on = 0.45 + 0.55 * sin(u_time * u_speed * (0.6 + r * 3.0) + r * 50.0);
        sum += mix(u_c1, u_c2, rnd(k, u_seed + 4.0 + n * 7.0)) * smoothstep(1.03, 0.9, e) * (0.35 + 0.65 * e * e * e) * max(on, 0.0) * (0.75 - n * 0.16);
      }
    } }
  }
  v = vec3(1.0) - (vec3(1.0) - v) * (vec3(1.0) - sat(sum * u_bright / 100.0));`, `float away(vec2 d) {
  if (u_shape > 2.5) { float a = atan2(d.x, -d.y), w = PI / 5.0, k = abs(mod1(a + w, 2.0 * w) - w); return length(d) * (cos(k) + sin(k) * 2.0) / 1.25; }
  if (u_shape > 1.5) { vec2 h = vec2(abs(d.x), -d.y + 0.05); return length(vec2(h.x, h.y - sqrt(h.x + 0.0001) * 0.45)) * 1.15; }
  if (u_shape > 0.5) { vec2 h = abs(d); return max(h.x, h.x * 0.5 + h.y * 0.866); }
  return length(d);
}
`),
  }),
  dual({
    type: 'sparkles', name: 'Sparkles', group: 'Light', hot: true,
    params: [col('color', 'Colour', '#fff6d6'), num('size', 'Size', 60, 8, 500, 1), pct('amount', 'Amount', 45), pct('only', 'On Bright Parts', 60), num('rays', 'Ray Length (%)', 100, 10, 300, 1), speed(), seed],
    code: paint(`vec3 sum = vec3(0.0);
  for (float n = 0.0; n < 2.0; n += 1.0) {
    float z = u_size * (1.5 - n * 0.6);
    vec2 g = q / z + vec2(n * 4.7), i = floor(g);
    for (float y = -1.0; y <= 1.0; y += 1.0) { for (float x = -1.0; x <= 1.0; x += 1.0) {
      vec2 k = i + vec2(x, y);
      float r = rnd(k, u_seed + n * 9.0), beat = u_time * u_speed * (0.7 + r) + r * 40.0, turn1 = floor(beat);
      if (rnd(k + vec2(turn1 * 3.0), u_seed + 1.0) < u_amount / 100.0) {
        vec2 o = vec2(rnd(k + vec2(turn1), u_seed + 2.0), rnd(k + vec2(turn1), u_seed + 3.0)), d = g - k - o;
        float lit = mix(1.0, smoothstep(0.45, 0.8, luma(look((k + o - vec2(n * 4.7)) * z))), u_only / 100.0);
        float a = sin(fract(beat) * PI), w = u_rays / 100.0 * 0.55 * a;
        vec2 h = abs(d);
        float star = max(sat(1.0 - h.x / w) * exp(-h.y * 55.0), sat(1.0 - h.y / w) * exp(-h.x * 55.0)) + exp(-dot(d, d) * 420.0) + 0.25 * exp(-dot(d, d) * 40.0);
        sum += u_color * star * a * lit;
      }
    } }
  }
  v = v + sum;`, PICK),
  }),
  dual({
    type: 'discoLights', name: 'Disco Lights', group: 'Light',
    params: [num('count', 'Beams', 5, 1, 9, 1), num('size', 'Beam Size', 340, 40, 2000, 1), pct('dark', 'Darken Room', 35), num('bright', 'Brightness (%)', 90, 0, 300, 1), sel('palette', 'Colours', [[0, 'All colours'], [1, 'Pink and blue'], [2, 'Warm'], [3, 'Green and violet']]), speed(), pct('spots', 'Mirror Ball Dots', 0)],
    code: paint(`vec3 sum = vec3(0.0);
  float t = u_time * u_speed;
  for (float i = 0.0; i < u_count; i += 1.0) {
    vec2 o = vec2(0.5 + 0.48 * sin(t * (0.7 + 0.13 * i) + i * 2.1), 0.5 + 0.45 * cos(t * (0.9 - 0.08 * i) + i * 1.3)) * s;
    float h = fract(i / u_count + t * 0.05);
    vec3 k = hsv2rgb(vec3(h, 0.9, 1.0));
    if (u_palette > 0.5) { k = mix(vec3(1.0, 0.1, 0.6), vec3(0.1, 0.45, 1.0), 0.5 + 0.5 * sin(i * 2.6 + t)); }
    if (u_palette > 1.5) { k = mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.8, 0.2), 0.5 + 0.5 * sin(i * 2.6 + t)); }
    if (u_palette > 2.5) { k = mix(vec3(0.1, 1.0, 0.45), vec3(0.6, 0.2, 1.0), 0.5 + 0.5 * sin(i * 2.6 + t)); }
    sum += k * exp(-dot(q - o, q - o) / (u_size * u_size * 0.4));
  }
  vec2 g = turn(q - s * 0.5, t * 0.2) / 74.0;
  vec2 f = fract(g) - vec2(0.5);
  float dots = smoothstep(0.24, 0.1, length(f)) * step(0.45, rnd(floor(g), 8.0)) * (0.5 + 0.5 * sin(t * 4.0 + rnd(floor(g), 9.0) * 30.0));
  sum = sum * u_bright / 100.0;
  v = v * (1.0 - u_dark / 100.0) + v * sum * 1.3 + sum * 0.2 + (sum * 0.7 + vec3(0.15)) * dots * u_spots / 100.0;`, TURN),
  }),
  dual({
    type: 'aurora', name: 'Northern Lights', group: 'Light',
    params: [col('c1', 'Colour 1', '#38ffb0'), col('c2', 'Colour 2', '#7a5cff'), pct('amount', 'Amount', 65), num('height', 'Height (%)', 60, 5, 150, 1), num('size', 'Wave Size', 420, 40, 3000, 1), speed(0.7)],
    code: paint(`float t = u_time * u_speed * 0.4, y = q.y / s.y;
  vec3 sum = vec3(0.0);
  for (float i = 0.0; i < 3.0; i += 1.0) {
    float n = fbm(vec2(q.x / u_size + i * 9.0 + t * 0.5, t * 0.6 + i), 3.0, t), base = u_height / 100.0 * (0.35 + 0.75 * n), d = base - y;
    float curtain = exp(-max(d, 0.0) * 5.0) * smoothstep(-0.03, 0.02, d) * (0.5 + 0.5 * vnoise(vec2(q.x / 17.0 + i * 40.0 + t * 3.0, y * 1.5)));
    sum += mix(u_c1, u_c2, sat(d * 3.0 + i * 0.15)) * curtain * (0.85 - i * 0.2);
  }
  v = vec3(1.0) - (vec3(1.0) - v) * (vec3(1.0) - sat(sum * u_amount / 100.0));`),
  }),
  // ---- air, fire and things that fly ----
  dual({
    type: 'fogDrift', name: 'Drifting Fog', group: 'Simulation',
    params: [col('color', 'Colour', '#dfe6ee'), pct('amount', 'Amount', 55), num('size', 'Cloud Size', 420, 20, 4000, 1), num('floor1', 'Height (%)', 100, 0, 100, 1), num('wind', 'Wind', 60, -1000, 1000, 1), speed()],
    code: paint(`float t = u_time * u_speed;
  vec2 k = vec2(q.x - t * u_wind, q.y) / u_size;
  float n = fbm(k + vec2(fbm(k * 1.7 + vec2(4.0), 3.0, t * 0.2), 0.0) * 0.8, 5.0, t * 0.15);
  float h = smoothstep(1.0 - u_floor1 / 100.0 - 0.25, 1.0 - u_floor1 / 100.0 + 0.35, q.y / s.y);
  v = mix(v, u_color, smoothstep(0.32, 0.78, n) * h * u_amount / 100.0);`),
  }),
  dual({
    type: 'fireRise', name: 'Rising Fire', group: 'Simulation', hot: true,
    params: [col('c1', 'Outer Flame', '#ff3a0a'), col('c2', 'Inner Flame', '#ffd23a'), num('height', 'Height (%)', 45, 2, 150, 1), num('size', 'Flame Size', 150, 20, 1000, 1), pct('sparks', 'Sparks', 40), speed()],
    code: paint(`float t = u_time * u_speed, y = 1.0 - q.y / s.y;
  vec2 k = vec2(q.x / u_size, q.y / u_size * 0.6 + t * 1.9);
  float n = fbm(k + vec2(vnoise(k * 1.3 + vec2(0.0, t)) - 0.5, 0.0) * 0.9, 4.0, t * 0.6);
  float f = n * 1.35 + 0.28 - y / max(0.02, u_height / 100.0);
  float a = smoothstep(0.0, 0.5, f), b = smoothstep(0.3, 0.75, f);
  vec3 fire = mix(u_c1, u_c2, b) * a + vec3(0.7, 0.6, 0.4) * smoothstep(0.65, 1.1, f);
  v = v * (1.0 - 0.35 * a) + fire * (0.55 + 0.45 * a) + u_c1 * 0.18 * exp(-y * 3.0);
  vec2 g = vec2(q.x + sin(q.y / 60.0 + t * 2.0) * 12.0, q.y + t * 260.0) / 58.0, i = floor(g);
  vec2 d = fract(g) - vec2(0.2 + 0.6 * rnd(i, 2.0), 0.2 + 0.6 * rnd(i, 3.0));
  v += u_c2 * exp(-dot(d, d) * 900.0) * 1.6 * step(rnd(i, 4.0), u_sparks / 160.0) * sat(1.1 - y);`),
  }),
  dual({
    type: 'speedLines', name: 'Speed Lines', group: 'Stylize', hot: true,
    params: [col('color', 'Colour', '#ffffff'), num('count', 'Lines', 120, 10, 600, 1), pct('amount', 'Amount', 55), num('hole', 'Clear Middle (%)', 45, 0, 120, 1), sel('kind', 'Kind', [[0, 'From the middle'], [1, 'Sideways'], [2, 'Up and down']]), num('fps', 'Changes a Second', 12, 0, 60, 1), pct('opacity', 'Opacity', 90)],
    code: paint(`float tick = floor(u_time * u_fps);
  vec2 d = q - s * 0.5;
  float a = (atan2(d.y, d.x) / 6.2831 + 0.5) * u_count, r = length(d) / length(s * 0.5);
  if (u_kind > 0.5) { a = q.y / s.y * u_count * 0.6; r = abs(d.y) / s.y * 1.6 + 0.12 * abs(d.x) / s.x; }
  if (u_kind > 1.5) { a = q.x / s.x * u_count * 0.6; r = abs(d.x) / s.x * 1.6 + 0.12 * abs(d.y) / s.y; }
  float i = floor(a), n = rnd(vec2(i, tick), 3.0), begin = u_hole / 100.0 * (0.75 + 0.7 * rnd(vec2(i, tick), 5.0));
  float wide = sat((r - begin) * 1.6) * 0.5 * (0.3 + 0.7 * n);
  float k = smoothstep(wide, wide * 0.5, abs(fract(a) - 0.5)) * step(n, u_amount / 100.0) * step(begin, r);
  v = mix(v, u_color, k * u_opacity / 100.0);`),
  }),
  dual({
    type: 'starFlight', name: 'Star Flight', group: 'Simulation',
    params: [col('color', 'Colour', '#dfeaff'), pct('amount', 'Amount', 55), num('size', 'Star Size', 3, 0.5, 30, 0.1), num('streak', 'Streaks (%)', 60, 0, 300, 1), pct('dark', 'Darken Picture', 20), speed()],
    code: paint(`vec2 d = (q - s * 0.5) / s.y;
  float t = u_time * u_speed * 0.22, sum = 0.0, r = length(d), a = atan2(d.y, d.x);
  for (float n = 0.0; n < 5.0; n += 1.0) {
    float z = fract(t + n / 5.0), far = mix(9.0, 0.6, z), gate = smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.8, z);
    vec2 g = d * far + vec2(n * 11.3, n * 4.9), i = floor(g), o = vec2(0.15 + 0.7 * rnd(i, 2.0 + n), 0.15 + 0.7 * rnd(i, 3.0 + n)), f = (fract(g) - o) / far * s.y;
    vec2 dir = d / max(r, 0.001);
    float along = dot(f, dir), side = dot(f, vec2(-dir.y, dir.x)), w = u_size * (0.4 + z);
    along = along / (1.0 + u_streak / 100.0 * 9.0 * r * z);
    sum += exp(-(along * along + side * side) / (w * w)) * gate * step(rnd(i, 4.0 + n), u_amount / 100.0);
  }
  v = v * (1.0 - u_dark / 100.0) + u_color * sum;`),
  }),
  dual({
    type: 'confetti', name: 'Confetti', group: 'Simulation', hot: true,
    params: [col('c1', 'Colour 1', '#ff4d6d'), col('c2', 'Colour 2', '#ffd23f'), col('c3', 'Colour 3', '#3bceac'), pct('amount', 'Amount', 45), num('size', 'Size', 22, 3, 200, 0.5), num('fall', 'Fall Speed', 320, -3000, 3000, 5), sel('shape', 'Shape', [[0, 'Paper'], [1, 'Round'], [2, 'Streamers'], [3, 'Petals']]), seed],
    code: paint(`for (float n = 0.0; n < 3.0; n += 1.0) {
    float z = u_size * (0.65 + 0.4 * n), w = z * 3.4;
    vec2 g = vec2(q.x + sin(q.y / 130.0 + u_time * 1.3 + n * 2.0) * 26.0, q.y - u_time * u_fall * (0.6 + 0.3 * n)) / w + vec2(n * 7.7), i = floor(g);
    float r = rnd(i, u_seed + n * 5.0);
    if (r < u_amount / 100.0) {
      vec2 f = (fract(g) - vec2(0.3 + 0.4 * rnd(i, u_seed + 1.0), 0.3 + 0.4 * rnd(i, u_seed + 2.0))) * w;
      float flip = u_time * (3.0 + 5.0 * rnd(i, u_seed + 3.0)) + r * 60.0;
      vec2 d = turn(f, r * 40.0 + u_time * (r - 0.5) * 6.0) / z;
      d.y = d.y / max(0.12, abs(cos(flip)));
      float e = max(abs(d.x) - 0.5, abs(d.y) - 0.32);
      if (u_shape > 0.5) { e = length(d) - 0.42; }
      if (u_shape > 1.5) { e = max(abs(d.x + 0.16 * sin(d.y * 7.0 + flip)) - 0.09, abs(d.y) - 1.2); }
      if (u_shape > 2.5) { e = length(vec2(d.x * 1.7, d.y - 0.25 * d.x * d.x)) - 0.5 + 0.18 * d.y; }
      vec3 k = u_c1;
      float x = rnd(i, u_seed + 4.0);
      if (x > 0.34) { k = u_c2; }
      if (x > 0.67) { k = u_c3; }
      v = mix(v, k * (0.7 + 0.45 * abs(cos(flip))), smoothstep(0.7 / z, -0.7 / z, e));
    }
  }`, TURN),
  }),
  dual({
    type: 'codeRain', name: 'Code Rain', group: 'Simulation',
    params: [col('color', 'Colour', '#37ff7a'), num('size', 'Sign Size', 26, 8, 200, 0.5), pct('amount', 'Amount', 70), pct('dark', 'Darken Picture', 45), num('tail', 'Tail Length', 16, 2, 80, 1), speed()],
    code: paint(`vec2 g = q / vec2(u_size * 0.72, u_size), i = floor(g), f = fract(g);
  float r = rnd(vec2(i.x, 1.0), 2.0), len = u_tail * (0.6 + 0.8 * r), rows = floor(s.y / u_size) + len;
  float head = mod1(u_time * u_speed * (7.0 + 9.0 * r) + r * 190.0, rows * (1.0 + r)), d = head - i.y;
  float on = step(0.0, d) * sat(1.0 - d / len) * step(rnd(vec2(i.x, 5.0), 6.0), u_amount / 100.0);
  float sign1 = floor(rnd(i, 9.0) * 400.0 + floor(u_time * 6.0 * rnd(i, 7.0)));
  vec2 b = floor(f * vec2(5.0, 7.0));
  float in1 = step(0.5, b.x) * step(b.x, 3.5) * step(0.5, b.y) * step(b.y, 5.5);
  float px = step(0.42, rnd(b + vec2(sign1 * 7.0, sign1 * 3.0), 4.0)) * in1;
  v = v * (1.0 - u_dark / 100.0) + mix(u_color, vec3(1.0), smoothstep(1.2, 0.0, d) * 0.85) * px * on + u_color * on * 0.07;`),
  }),
  dual({
    type: 'synthGrid', name: 'Synthwave Grid', group: 'Generate',
    params: [col('color', 'Lines', '#ff3df2'), col('sky', 'Glow', '#ff8a3d'), num('horizon', 'Horizon (%)', 62, 5, 95, 0.5), num('size', 'Grid Size', 1, 0.2, 6, 0.05), pct('dark', 'Darken Floor', 70), speed()],
    code: paint(`float y = q.y / s.y - u_horizon / 100.0;
  if (y > 0.0) {
    float z = 0.12 / max(y, 0.0008);
    vec2 g = vec2((q.x / s.x - 0.5) * z * 9.0 * s.x / s.y, z * 6.0 + u_time * u_speed) / u_size;
    vec2 e = abs(fract(g) - vec2(0.5)), w = vec2(z * 9.0 / s.y, z * z * 50.0 / s.y) / u_size;
    float k = max(smoothstep(0.5 - w.x * 1.8, 0.5 - w.x * 0.4, e.x) * step(w.x, 0.5), smoothstep(0.5 - w.y * 1.8, 0.5 - w.y * 0.4, e.y) * step(w.y, 0.5));
    float halo = exp(-(0.5 - e.x) * 9.0) + exp(-(0.5 - e.y) * 9.0);
    v = v * (1.0 - u_dark / 100.0) + u_color * (k + 0.16 * halo) * smoothstep(0.0, 0.05, y);
  }
  v += u_sky * 0.75 * exp(-abs(y) * 24.0) + u_color * 0.18 * exp(-abs(y) * 6.0);`),
  }),
  // ---- movement of the picture itself ----
  dual({
    type: 'sliceShift', name: 'Sliced Picture', group: 'Distort', hot: true,
    params: [num('count', 'Slices', 14, 2, 200, 1), num('amount', 'Shift', 70, 0, 1500, 1), ang('angle', 'Angle', 0), sel('kind', 'Movement', [[0, 'Wave'], [1, 'Jumps'], [2, 'Left and right in turn']]), num('split', 'Colour Split', 0, 0, 200, 0.5), speed()],
    code: `${TURN}vec4 fx(vec2 p) {
  float a = radians(u_angle), t = u_time * u_speed;
  vec2 k = turn(p - u_res * 0.5, -a);
  float i = floor(k.y / u_res.y * u_count + 200.0), m = sin(i * 0.8 + t * 3.0);
  if (u_kind > 0.5) { m = (rnd(vec2(i, floor(t * 4.0)), 3.0) - 0.5) * 2.0 * step(0.45, rnd(vec2(i, floor(t * 4.0)), 4.0)); }
  if (u_kind > 1.5) { m = (mod1(i, 2.0) * 2.0 - 1.0) * sin(t * 2.0); }
  vec2 d = turn(vec2(1.0, 0.0), a) * u_unit;
  vec2 o = d * m * u_amount;
  vec4 c = at(u_tex, p + o);
  if (u_split < 0.1) { return c; }
  vec4 r = at(u_tex, p + o + d * u_split * (0.4 + abs(m))), b = at(u_tex, p + o - d * u_split * (0.4 + abs(m)));
  return vec4(r.r, c.g, b.b, max(c.a, max(r.a, b.a)));
}`,
  }),
  dual({
    type: 'endlessZoom', name: 'Picture in Picture Loop', group: 'Distort', hot: true,
    params: [num('step1', 'Size of Each Copy (%)', 72, 20, 97, 0.5), ang('turn1', 'Turn of Each Copy', 0), num('speed', 'Zoom', 0.4, -10, 10, 0.05), num('round', 'Corner Radius', 30, 0, 400, 1), num('edge', 'Border', 0, 0, 60, 0.5), col('color', 'Border Colour', '#ffffff'), pct('shade', 'Shadow', 45)],
    code: `${TURN}vec4 fx(vec2 p) {
  vec2 q = (p - u_res * 0.5) / u_unit, h = u_res / u_unit * 0.5;
  float k = u_step1 / 100.0, z = fract(u_time * u_speed), first = pow(k, -z);
  vec4 o1 = at(u_tex, p / first + u_res * 0.5 * (1.0 - 1.0 / first));
  float a = radians(u_turn1), size = first;
  for (float i = 1.0; i < 14.0; i += 1.0) {
    size = size * k;
    vec2 d = turn(q, -a * (i - z)) / size;
    vec2 e = abs(d) - h + vec2(u_round);
    float r = (length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0) - u_round) * size;
    if (r > 0.0) { o1 = vec4(o1.rgb * (1.0 - u_shade / 100.0 * exp(-r / 22.0)), o1.a); }
    else {
      o1 = mix(o1, at(u_tex, (d + h) * u_unit), smoothstep(0.0, -1.5, r));
      if (r > -u_edge * size) { o1 = vec4(u_color, 1.0); }
    }
  }
  return o1;
}`,
  }),
  dual({
    type: 'shapeFrame', name: 'Shape Frame', group: 'Stylize',
    params: [sel('shape', 'Shape', [[0, 'Rounded'], [1, 'Circle'], [2, 'Heart'], [3, 'Star'], [4, 'Hexagon'], [5, 'Diamond'], [6, 'Torn paper'], [7, 'Film strip'], [8, 'Blob'], [9, 'Arch'], [10, 'Stamp']]), num('size', 'Size (%)', 86, 10, 200, 0.5), num('width', 'Border', 14, 0, 200, 0.5), col('color', 'Border Colour', '#ffffff'), sel('back', 'Outside', [[0, 'See-through'], [1, 'Colour'], [2, 'Darkened picture'], [3, 'Blurred picture']]), col('fill', 'Outside Colour', '#101218'), num('wobble', 'Wobble', 0, 0, 100, 0.5)],
    code: `${TURN}float shape(vec2 q, vec2 h) {
  float m = min(h.x, h.y), r = length(q), a = atan2(q.x, -q.y);
  if (u_shape < 0.5) { vec2 e = abs(q) - h + vec2(m * 0.16); return length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0) - m * 0.16; }
  if (u_shape < 1.5) { return r - m; }
  if (u_shape < 2.5) { vec2 k = vec2(abs(q.x), -q.y + m * 0.08) / m; return (length(vec2(k.x, k.y * 1.15 - sqrt(k.x + 0.0004) * 0.62)) - 0.93) * m * 0.8; }
  if (u_shape < 3.5) { float w = PI / 5.0, k = abs(mod1(a + w, 2.0 * w) - w); return (r * (cos(k) + sin(k) * 1.55) - m * 1.02) * 0.6; }
  if (u_shape < 4.5) { vec2 k = abs(q); return max(k.x, k.x * 0.5 + k.y * 0.866) - m * 0.95; }
  if (u_shape < 5.5) { return (abs(q.x) / h.x + abs(q.y) / h.y - 1.0) * m * 0.7; }
  if (u_shape < 6.5) { vec2 e = abs(q) - h; return max(e.x, e.y) + (fbm(q / 34.0, 4.0, 1.0) - 0.4) * m * 0.12; }
  if (u_shape < 7.5) { vec2 e = abs(q) - h, f = vec2(abs(fract(q.x / m * 4.5) - 0.5) / 4.5 * m - m * 0.055, abs(abs(q.y) - h.y + m * 0.1) - m * 0.045); return max(max(e.x, e.y), -max(f.x, f.y)); }
  if (u_shape < 8.5) { return r - m * (0.86 + 0.1 * sin(a * 3.0 + u_time * 0.9) + 0.06 * sin(a * 5.0 - u_time * 1.3)); }
  if (u_shape < 9.5) { float w = min(h.x, h.y);
    vec2 k = vec2(q.x, q.y + h.y - w);
    if (k.y < 0.0) { return length(k) - w; } return max(abs(q.x) - w, q.y - h.y); }
  vec2 e = abs(q) - h;
  float t = m / 9.0;
  vec2 f = vec2(abs(fract(q.x / t + 0.5) - 0.5) * t, abs(fract(q.y / t + 0.5) - 0.5) * t);
  float holes = min(length(vec2(f.x, e.y)), length(vec2(f.y, e.x))) - t * 0.28;
  return max(max(e.x, e.y), -holes);
}
vec4 fx(vec2 p) {
  vec2 h = u_res / u_unit * 0.5, q = p / u_unit - h;
  vec4 c = at(u_tex, p);
  vec2 w = q + vec2(vnoise(q / 60.0 + vec2(floor(u_time * 6.0) * 7.0)), vnoise(q / 60.0 + vec2(floor(u_time * 6.0) * 3.0 + 50.0))) * u_wobble - vec2(u_wobble * 0.5);
  float d = shape(w, h * u_size / 100.0);
  vec4 o1 = vec4(0.0);
  if (u_back > 0.5) { o1 = vec4(u_fill, 1.0); }
  if (u_back > 1.5) { o1 = vec4(c.rgb * 0.3, c.a); }
  if (u_back > 2.5) {
    o1 = vec4(0.0);
    for (float i = 0.0; i < 24.0; i += 1.0) { o1 += at(u_tex, (p - u_res * 0.5) * 0.8 + u_res * 0.5 + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt(i / 24.0) * 46.0 * u_unit); }
    o1 = vec4(o1.rgb / 24.0 * 0.75, o1.a / 24.0);
  }
  o1 = vec4(o1.rgb * (1.0 - 0.45 * exp(-max(d, 0.0) / 20.0)), o1.a);
  if (u_width > 0.1) { o1 = mix(o1, vec4(u_color, 1.0), smoothstep(0.8, -0.8, d)); }
  return mix(o1, c, smoothstep(0.8, -0.8, d + u_width));
}`,
  }),
];

/** Texture reads a pixel, for the phone preview's budget (fxCost). */
export const ART_COST = {
  crossHatch: 14, engraving: 2, stipple: 4, risograph: 6, waterColor: 34, blueprint: 14, contourLines: 42, paperCut: 32, stainedGlass: 12, lowPoly: 4, hexTiles: 2, toyBricks: 1, crossStitch: 1, ledWall: 1,
  flutedGlass: 3, crystalFacets: 14, rainGlass: 16, underwater: 4, liquidChrome: 40, oilSlick: 12, hologram: 14, xRay: 14, bokehLights: 30, sparkles: 40, discoLights: 10, aurora: 20, fogDrift: 24, fireRise: 16,
  speedLines: 2, starFlight: 10, confetti: 10, codeRain: 4, synthGrid: 1, sliceShift: 3, endlessZoom: 15, shapeFrame: 26,
};
