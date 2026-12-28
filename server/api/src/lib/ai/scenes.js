// The scenes of an AI video, written as code (kind 'code', shared/studio/codeScene.js). The plan says what
// is seen; here the AI writes the program that draws it, with our drawing kit. Afterwards an editor runs
// every scene (client agent/codeTest.js), and mistakes and weak pictures go back to the AI.
//
// Words and colours stand in fields, not in the code, so the user can change them, and a corrected price
// is right without writing anything again. The server never runs the code, it only reads it.
import crypto from 'node:crypto';
import { percentOff, priceText } from '@framity/shared/studio/aiEditor';
import { KIT_GUIDE, KIT_NAMES, KIT_PROPS, checkCode, codeOf } from '@framity/shared/studio/codeScene';
import { AiBusy, generate } from './gemini.js';
import { LUNE, askLune } from './lune.js';
import { fill } from './plan.js';

const VERSION = 1; // goes up when old codes should be written again
const COLOURS = ['bg', 'c1', 'c2', 'c3', 'accent'];
const NAMES = { bg: 'Background', c1: 'Colour 1', c2: 'Colour 2', c3: 'Colour 3', accent: 'Accent' };
export const LOOK = { art: '', colors: ['#0d1021', '#f5efe6', '#ff6b35'], font: 'Montserrat', world: '', motion: '' };
export const isCode = (scene) => scene.type === 'code';

/** The words and colours of a scene, as its fields. */
export function fieldsOf(plan, scene) {
  const { facts } = plan, look = plan.look || LOOK, out = [], shown = new Set();
  // a price, a date or a number that is read already is not read again below it
  const put = (id, label, value, type = 'text') => {
    if (!value) return;
    const said = type === 'text' ? ` ${String(value).toLowerCase().replace(/[.,!?:·]/g, '').trim()} ` : '';
    if (said && id !== 'title' && out.some((f) => f.type === 'text' && ` ${f.value.toLowerCase().replace(/[.,!?:·]/g, '').trim()} `.includes(said))) return;
    const digits = type === 'text' ? String(value).replace(/(\d),(?=\d)/g, '$1').replace(/(\d) (?=\d)/g, '$1').match(/\d+/g) || [] : [];
    if (digits.length && digits.every((d) => shown.has(d))) return;
    digits.forEach((d) => shown.add(d)); out.push({ id, type, label, value: String(value) });
  };
  put('title', 'Title', fill(scene.title, facts));
  put('text', 'Second line', fill(scene.text, facts));
  (scene.lines || []).forEach((l, i) => put(`line${i + 1}`, `Words ${i + 1}`, fill(l, facts)));
  const uses = scene.uses || [], p = uses.includes('product') && facts.products.find((x) => x.id === scene.product);
  if (p) {
    put('product', 'Product', p.name);
    if (p.price) put('price', 'Price', priceText(p.price, p.currency));
    if (p.price && p.was) { put('was', 'Old price', priceText(p.was, p.currency)); if (percentOff(p.was, p.price) >= 5) put('off', 'Discount', `${percentOff(p.was, p.price)}% OFF`); }
  }
  if (uses.includes('offer')) {
    put('offer', 'Offer', fill(facts.offer?.text, facts));
    if (facts.offer?.percent) put('percent', 'Percent', `${facts.offer.percent}% OFF`);
    put('until', 'Until', facts.offer?.until);
  }
  if (uses.includes('contact')) for (const [id, label] of [['shop', 'Name'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp'], ['address', 'Address'], ['website', 'Website']]) if (id !== 'whatsapp' || facts.whatsapp !== facts.phone) put(id, label, facts[id]);
  const colors = look.colors, five = [colors[0], colors[1], colors[2], colors[3] || colors[1], colors.at(-1)];
  COLOURS.forEach((id, i) => put(id, NAMES[id], five[i], 'color'));
  return out;
}

/** The user's files in a scene, with the names the code calls them by. files: Map(id -> what is known). */
export function mediaOf(scene, files, cutouts = {}, cut = true) {
  const n = {};
  return scene.files.map((id, i) => {
    const f = files.get(id);
    if (!f) return null;
    const kind = f.role === 'logo' ? 'logo' : f.kind === 'video' ? 'clip' : 'photo', c = cut && cutouts[id]?.media;
    n[kind] = (n[kind] || 0) + 1;
    return { name: `${kind}${kind === 'logo' ? '' : n[kind]}`, id: c ? c.id : id, cut: !!c, ...(f.kind === 'video' && !i && scene.from ? { in: scene.from } : {}), file: f };
  }).filter(Boolean);
}

/** People of the plan, and what was written once for the whole video: in front of every scene's code. */
export function headOf(plan, cast = '') {
  const people = plan.look?.people || [];
  return [people.length ? `const PEOPLE = {\n${people.map(({ name, ...p }) => `  ${name}: ${JSON.stringify(p).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'")},`).join('\n')}\n};` : '', cast].filter(Boolean).join('\n');
}

/** What a code was written for. Other words of the same kind or another colour don't make a new one. */
export const markOf = (plan, scene, shape) => crypto.createHash('sha256').update(JSON.stringify([
  VERSION, shape, scene.shows, scene.shot || '', scene.link || '', scene.files, scene.from || 0, Math.round(scene.seconds), scene.again || 0, fieldsOf(plan, scene).filter((f) => f.type === 'text').map((f) => f.id), plan.look?.art, plan.look?.world, plan.look?.people || [],
])).digest('hex').slice(0, 20);

const RULES = `You are a motion designer who writes animation as code, one of the best. You get one scene of a video as a storyboard and write the program that draws it. The result has to look like a finished piece of animation, not like a sketch or a web page.

${KIT_GUIDE}

# Rules
- Answer with the code only: helpers and constants if you need them, then function draw(ctx, t, s). No explanation.
- Write it compactly, at most about 170 lines: calls with their options on one line, several short statements on a line, loops for what repeats, no comments and no empty lines. A few things drawn very well are better than many.
- Draw what the storyboard says, in the look of this video. When a thing can't be drawn exactly, draw the nearest thing that tells the same, and draw it well: build it from several shapes with light, shade and small details.
- All words come from s.f (f.title, f.text, f.line1, f.price …): never write their text into the code, and check that a field is there before you use it. Write no other words, names, numbers or prices into the picture, except harmless ones that belong to a drawn thing (a clock, a key).
- Colours come from the fields f.bg, f.c1, f.c2, f.c3, f.accent, and from blend, shade and rgba of them; other natural colours (skin, sky, leaves) where the picture needs them.
- The whole time from 0 to dur is filled: something has happened in the first 0.4 s, the main action is in the middle, and at the end the picture still moves.`;

// A small model writes a long program with slips, and puts things out of the frame. So Lune directs a scene
// instead: where it is, who and what is in it, what they do and when. The kit (stage() in kit.js) plays that;
// only things the kit doesn't know does Lune draw itself, each as a small program in a box of its own.
const SETTINGS = ['village', 'field', 'palace', 'city', 'street', 'forest', 'garden', 'desert', 'mountains', 'sea', 'river', 'snow', 'space', 'underwater', 'sky', 'room', 'office', 'hall', 'stage', 'studio', 'aurora', 'waves', 'grid', 'blobs', 'rays', 'dots', 'paper', 'spotlight', 'gradient'];
const BEASTS = ['cow', 'horse', 'dog', 'cat', 'lion', 'deer', 'elephant', 'goat', 'rabbit'], ICONS = 'check cross plus arrow up heart star bolt clock user users chat mail bell lock shield search gear home cart phone camera play music pin globe cloud file folder chart trend card gift key leaf sun drop eye code layers rocket calendar tag'.split(' ');
const WHAT = ['person', 'face', 'eye', 'hand', ...BEASTS, 'bird', 'birds', 'tree', 'palm', 'pine', 'house', 'car', 'phone', 'laptop', 'icon', 'chart', 'graph', 'cursor', 'photo', ...KIT_PROPS, 'drawing'];
const UPRIGHT = ['kurta', 'shirt', 'dress', 'shoe', 'bottle', 'cake', 'pizza', 'plant', 'seed', 'house', 'tree', 'laptop', 'phone', 'boat', 'diya', 'lamp'], POSES = ['stand', 'walk', 'run', 'sit', 'wave', 'point', 'dig', 'carry', 'sad', 'cheer', 'phone', 'think', 'pray', 'type', 'hold'], MOODS = ['calm', 'happy', 'sad', 'angry', 'surprised', 'proud', 'talk'], SCREENS = ['dashboard', 'chat', 'list', 'map', 'shop', 'calendar', 'form', 'player'];
const ENTER = ['none', 'pop', 'left', 'right', 'rise', 'drop', 'grow', 'spin', 'fade'], DOES = ['stay', 'float', 'swing', 'spin', 'shake', 'pulse', 'grow', 'shrink', 'fall', 'fly', 'jump'], EFFECTS = ['none', 'confetti', 'sparks', 'flash', 'glow', 'bokeh', 'ring', 'shake'], CAMERAS = ['in', 'out', 'left', 'right', 'up', 'down', 'tilt', 'shake', 'still'];
const AT_X = { 'far left': 0.14, left: 0.3, center: 0.5, right: 0.7, 'far right': 0.86 }, AT_Y = { high: 0.34, middle: 0.52, low: 0.7 }, WHEN = { start: 0, early: 0.18, middle: 0.42, late: 0.62 };
const of = (list, description) => ({ type: 'string', enum: list, ...(description ? { description } : {}) }), str = (description) => ({ type: 'string', description });
const stageForm = (names) => ({
  type: 'object', additionalProperties: false, required: ['moment', 'setting', 'time', 'weather', 'view', 'camera', 'things', 'effect', 'hit', 'words'],
  properties: {
    moment: str('What one sees happen in this scene, in one sentence'),
    setting: str(`Where, one of: ${SETTINGS.join(' ')}. A real place when the scene happens somewhere; aurora to gradient are moving backgrounds for ideas, apps and pure words`),
    time: of(['dawn', 'day', 'dusk', 'night', 'storm']), weather: of(['none', 'rain', 'snow', 'dust', 'leaves', 'fireflies']), view: { type: 'integer', enum: [0, 1, 2, 3], description: 'Another piece of the same place' },
    camera: of(CAMERAS, 'in: slowly closer; out: pulls back and shows more; left right up down: glides; tilt; shake: a hit at `hit` seconds'),
    things: { type: 'array', minItems: 1, maxItems: 5, description: 'Back to front, the hero of the scene among them', items: {
      type: 'object', additionalProperties: false, required: ['what', 'x', 'y', 'size', 'pose', 'then', 'mood', 'enter', 'when', 'does', 'goes', 'many', 'screen', 'color', 'code'],
      properties: {
        what: str(`${names.length ? `${names.map((n) => `"${n}" (the whole person), "face ${n}" (close up), "eye ${n}", "hand ${n}"`).join(', ')}, or ` : ''}one of: ${[...BEASTS, ...WHAT.slice(4 + BEASTS.length, -1)].join(' ')}. "icon " and one of: ${ICONS.join(' ')}. "photo " and the name of the user's file. Or one word of your own, then with code`),
        x: of(Object.keys(AT_X)), y: of(Object.keys(AT_Y), 'People, animals, trees, houses and cars stand on the ground by themselves'), size: of(['small', 'medium', 'large', 'huge']),
        pose: of(['', ...POSES, 'open', 'fist'], 'person; hand: open point fist hold'), then: of(['', ...POSES, ...MOODS.filter((m) => !POSES.includes(m))], 'What the pose (face: the mood) turns into in the middle of the scene'), mood: of(MOODS),
        enter: of(ENTER, 'none: it is there from the beginning'), when: of(Object.keys(WHEN), 'When it comes'), does: of(DOES), goes: of(['stays', ...Object.keys(AT_X), ...Object.keys(AT_Y)], 'Where it moves to during the scene; a person walks there'),
        many: of(['one', 'row', 'scattered', 'tidy', 'scattered then tidy'], 'one, or a group of it: in a row, in disorder, in good order, or disorder that puts itself in order'), color: str('#rrggbb, or ""'), screen: of(SCREENS, 'phone and laptop: what is on it'), falls: { type: 'boolean', description: 'chart and graph: down instead of up' },
        code: str('Only for a thing of your own that is not in the list: its code, see Drawings. Else ""'),
      },
    } },
    effect: of(EFFECTS), hit: of(Object.keys(WHEN), 'When the effect and the main action happen'),
    words: of(['top', 'middle', 'bottom', 'huge'], 'Where the words of the scene stand. huge: one word after the other fills the frame, for scenes that are only words'),
  },
});
const STAGE = `You are the director of a short animated video. You get one scene as a storyboard and give the stage directions for it; a drawing engine plays them. It has to TELL the scene without its words: the right place, the right people and things, and something that happens.

# How
- Something changes: someone walks in and stops (goes), a mood turns (then), a thing drops, flies or grows, a light comes. Let the things come one after the other (when), and give the turn its moment (hit).
- One thing is the hero: large or huge, near the middle. The others are smaller and stand beside it, not on it. 1 to 4 things, each one named in the storyboard; no trees or animals as decoration, the place has its own. Leave the part free where the words stand.
- Feelings and close-ups: what "face" or "eye", size huge, alone. A journey: a person with pose walk or run who goes to the other side. An app or product on a screen: phone or laptop with a screen. An idea: things or icons that stand for it, a group of them (many), a chart. A video about software or a service: show the work and the people who do it, and its screen (dashboard, list, calendar …), not abstract shapes.
- Vary: another place, camera, size and kind of picture than the scene before.
- Take what the storyboard names from the list of \`what\`, or the nearest thing that means the same. At most one thing with code of your own in a scene, only when it is what the scene is about.
- Nobody who isn't in the scene, and no product or phone when the scene has none.

# Drawings
The code of a thing of your own: plain canvas code, 4 to 14 short lines, no function around it, fills -100..100, several shapes with light and shade, small movement with wave(t, 0.4). Help you can call: circle(ctx,x,y,r,{fill,stroke,width}) box(ctx,x,y,w,h,{r,fill}) shape(ctx,[[x,y],...],{fill,smooth:true}) line(ctx,[[x,y],...],{stroke,width,smooth:true,k}) star(ctx,x,y,r,{fill}) glow(ctx,x,y,r,colour,0.5) No text. shade(colour,-0.3) linear(ctx,x0,y0,x1,y1,c1,c2) wave(t,freq) mix(a,b,k) times(n,(i)=>...). Colours: f.accent, f.c1, f.c2 or natural ones. Example, a kite:
shape(ctx, [[0, -95], [60, -20], [0, 60], [-60, -20]], { fill: linear(ctx, -60, 0, 60, 0, shade(f.accent, 0.2), shade(f.accent, -0.25)) });
line(ctx, [[0, -95], [0, 60]], { stroke: '#fff', width: 3 });
line(ctx, [[-60, -20], [60, -20]], { stroke: '#fff', width: 3 });
line(ctx, [[0, 60], [18 + wave(t, 0.6) * 12, 78], [-8, 98]], { stroke: f.c2, width: 5, smooth: true });`;

const inside = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(b, Math.max(a, Number(v))) : d);
const STAND = ['person', 'tree', 'palm', 'pine', 'house', 'car', ...BEASTS];
// What people and the AI say for what the kit can draw
const ALSO = {
  boat: 'ship sailboat canoe', fire: 'flame campfire bonfire torch', lamp: 'diya candle lantern', book: 'diary notebook story', scroll: 'parchment contract', door: 'gate doors gates', flower: 'rose lotus marigold blossom', seed: 'sprout sapling plant seedling', plane: 'airplane aircraft jet', train: 'locomotive railway', gift: 'present package parcel box', coins: 'money gold treasure cash rupees', coin: 'rupee', trophy: 'award medal prize', bulb: 'idea lightbulb light', clock: 'watch time hourglass alarm', cup: 'tea chai coffee mug', pot: 'vase matka jar clay', sword: 'blade dagger', letter: 'envelope message note', bag: 'shopping handbag backpack', bridge: 'arch', mountain: 'peak hill', target: 'goal bullseye', gear: 'machine cog settings engine', chain: 'link chains', heart: 'love', laptop: 'computer browser website monitor screen desktop', phone: 'mobile smartphone app', chart: 'bars barchart', graph: 'line growth curve', car: 'taxi vehicle truck van auto', house: 'home hut cottage cabin', tree: 'oak banyan', pine: 'fir', birds: 'flock', bird: 'pigeon dove parrot sparrow eagle crow', cow: 'bull ox buffalo', dog: 'puppy wolf fox', cat: 'kitten', lion: 'tiger', goat: 'sheep lamb', throne: 'chair seat', crown: 'tiara', map: 'route', cursor: 'mouse pointer', puzzle: 'pieces', camera: 'photographer', well: 'fountain', rocket: 'spaceship launch', leaf: 'feather petal',
  kurta: 'kurti sherwani kameez salwar ethnic', shirt: 'tshirt tee hoodie sweater jacket clothes clothing apparel', dress: 'gown frock lehenga saree sari skirt', shoe: 'shoes sneaker sneakers sandal sandals boot boots footwear', watch: 'wristwatch smartwatch', bottle: 'perfume serum shampoo oil juice sauce wine medicine', cake: 'cupcake pastry bakery dessert', pizza: 'pizzas', plant: 'houseplant fern', headphones: 'headphone earphones earbuds headset',
  paper: 'invoice receipt bill document form report sheet page letterhead slip paperwork papers ledger statement',
};
const MEANS = Object.fromEntries(Object.entries(ALSO).flatMap(([k, v]) => v.split(' ').map((w) => [w, k])));
/** The thing of the kit that is meant: { what, name }. */
function known(said, names, media) {
  const words = said.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), flat = words.join(''), out = (what, name = '') => ({ what, name });
  const who = names.find((n) => flat.includes(n.toLowerCase())) || names.find((n) => words.some((w) => w.length > 2 && n.toLowerCase().includes(w))), part = words.find((w) => ['face', 'eye', 'eyes', 'hand', 'hands', 'palm', 'fist'].includes(w));
  if (part && (who || part !== 'palm') && (who || names.length)) return out({ eyes: 'eye', hands: 'hand', palm: 'hand', fist: 'hand' }[part] || part, who || names[0]);
  if (words[0] === 'photo' || words[0] === 'picture') return media.length ? out('photo', media.find((m) => words.includes(m.toLowerCase())) || media[0]) : out('');
  if (who) return out('person', who);
  if (words[0] === 'icon') { const name = words.find((w) => ICONS.includes(w)); if (name) return out('icon', name); }
  const screen = words.find((w) => ['dashboard', 'screen', 'interface', 'ui', 'app', 'inbox', 'spreadsheet', 'software', 'website'].includes(w)); if (screen) return out(screen === 'app' ? 'phone' : 'laptop');
  for (const w of words.toReversed()) { const one = [w, w.replace(/s$/, ''), w.replace(/ves$/, 'f')]; for (const q of one) if (WHAT.includes(q) && !['person', 'drawing', 'photo', 'icon'].includes(q)) return out(q); for (const q of one) if (MEANS[q]) return out(MEANS[q]); for (const q of one) if (ICONS.includes(q)) return out('icon', q); }
  if (words.some((w) => ['person', 'man', 'woman', 'boy', 'girl', 'child', 'people', 'king', 'queen', 'hero', 'farmer', 'user', 'customer'].includes(w))) return names.length ? out('person', names[0]) : out('person');
  return out('');
}
const PLACES = { village: 'town hamlet hut huts rural', field: 'earth soil farm farmland crops crop drought barren', palace: 'castle fort temple mosque royal kingdom', city: 'skyline downtown rooftop traffic', street: 'market road shop bazaar alley cafe', forest: 'jungle woods trees', garden: 'park orchard', desert: 'sand dune dunes', mountains: 'mountain cliff hill hills valley', sea: 'ocean beach harbour harbor waves shore', river: 'lake stream', snow: 'ice winter arctic', space: 'galaxy cosmos planet orbit stars', underwater: 'reef seabed', sky: 'clouds heaven', room: 'bedroom kitchen home house interior apartment', office: 'desk workplace meeting classroom school', hall: 'court throne courtroom', stage: 'theatre theater concert', studio: 'gallery' };
/** The setting that is meant; when nothing fits, what the storyboard speaks of. */
function placeOf(said, shows = '', id = '') {
  const words = (v) => String(v || '').toLowerCase().split(/[^a-z]+/).filter(Boolean), find = (list) => { for (const w of list) { if (SETTINGS.includes(w)) return w; const near = Object.keys(PLACES).find((k) => PLACES[k].split(' ').includes(w)); if (near) return near; } return ''; };
  const place = find(words(said)) || find(words(shows).filter((w) => Object.keys(PLACES).includes(w))) || 'gradient', n = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return place === 'gradient' ? ['aurora', 'dots', 'blobs', 'waves', 'grid', 'spotlight', 'rays'][n % 7] : place; // (a plain background is a dull one)
}

/** Stage directions that the kit can play: known names, inside the frame, nothing on top of each other. */
export function cleanStage(raw, { names = [], media = [], seconds = 4, words = true, shows = '', id = '', shot = '', product = '', tall = true } = {}) {
  const has = (list, v, d) => (list.includes(v) ? v : d), r1 = (v) => Math.round(v * 100) / 100, draws = {};
  for (const d of [...(raw?.drawings || []), ...(raw?.things || []).filter((o) => o?.code).map((o) => ({ name: o.what === 'drawing' ? o.name : o.what, code: o.code }))]) {
    const name = String(d?.name || 'thing').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'thing', code = selfNamed(String(d?.code || '').trim().replace(/^```\w*\n?|```$/g, ''));
    if (!/^\d/.test(name) && code.length > 20 && code.length < 4000 && !/\b(text|fillText|strokeText)\s*\(/.test(code) && !/\bfunction\s+draw\b/.test(code) && readable(code)) draws[name] = code;
  }
  let owns = 0, things = (raw?.things || []).slice(0, 7).map((o) => {
    let { what, name } = known(`${o?.what || ''} ${o?.name || ''}`, names, media);
    const own = String(o?.what === 'drawing' ? o.name || 'thing' : o?.what || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    if (!what && draws[own]) { what = 'drawing'; name = own; }
    if (!what) return null;
    const key = name, word = name;
    const out = { what, ...(what === 'drawing' ? { name: key } : what === 'icon' ? { name: word } : name && ['person', 'face', 'eye', 'hand', 'photo'].includes(what) ? { name } : {}) };
    out.x = AT_X[o.x] ?? r1(inside(o.x, 0.12, 0.88, 0.5)); out.y = AT_Y[o.y] ?? r1(inside(o.y, 0.18, 0.8, 0.5)); out.size = has(['small', 'medium', 'large', 'huge'], o.size, 'medium');
    if (['person', 'hand'].includes(what) && o.pose) out.pose = has([...POSES, 'open', 'fist'], o.pose, 'stand');
    if (o.then && (what === 'person' ? POSES : MOODS).includes(o.then) && o.then !== o.pose && ['person', 'face'].includes(what)) out.then = o.then;
    if (['person', 'face', 'eye'].includes(what)) out.mood = has(MOODS, o.mood, 'calm');
    out.enter = has(ENTER, o.enter, 'none'); out.at = r1((WHEN[o.when] ?? 0) * seconds) || r1(inside(o.at, 0, Math.max(0, seconds * 0.6), 0)); if (out.enter === 'none') out.at = 0;
    if (DOES.includes(o.does) && o.does !== 'stay') out.does = o.does;
    const toX = AT_X[o.goes] ?? inside(o.toX, 0.08, 0.92, null), toY = AT_Y[o.goes] ?? inside(o.toY, 0.18, 0.8, null);
    if (toX !== null && Math.abs(toX - out.x) > 0.06) out.toX = toX; if (toY !== null && !STAND.includes(what) && Math.abs(toY - out.y) > 0.06) out.toY = toY;
    if (['walk', 'run'].includes(out.pose) && out.toX === undefined) out.toX = r1(out.x > 0.5 ? out.x - 0.4 : out.x + 0.4);
    if (o.near === true) out.near = true; if (/^#[0-9a-f]{6}$/i.test(o.color || '')) out.color = o.color; if (o.down === true || o.falls === true) out.down = true;
    if (['phone', 'laptop'].includes(what)) out.screen = has(SCREENS, o.screen, SCREENS.find((q) => shows.toLowerCase().includes(q)) || 'dashboard');
    if (o.many && o.many !== 'one' && !['person', 'face', 'eye', 'hand', 'photo', 'laptop', 'cursor', 'birds', 'chart', 'graph'].includes(what)) { out.many = has(['row', 'scattered', 'tidy', 'scattered then tidy'], o.many, ''); if (!out.many) delete out.many; }
    if (what === 'drawing') { if (owns++) return null; if (out.size === 'huge') out.size = 'large'; if (out.does === 'grow') delete out.does; }
    return out;
  }).filter(Boolean);
  // what the storyboard says counts: a close-up is a face, and it only rains where it rains
  const says = (re) => re.test(shows);
  // nobody is in it: no face comes out of nowhere, near is then a thing
  if (!names.some((n) => shows.toLowerCase().replace(/[^a-z]/g, '').includes(n)) && !says(/\b(king|queen|prince|princess|raja|rani|farmer|hero|soldier|teacher|student|mother|father|family|friends?|couple|model|shopkeeper|tailor|person|people|man|men|wom[ae]n|boy|girl|child|children|kid|team|founder|owner|user|customer|worker|someone|crowd|face|eyes?|hands?|fingers?|sailor|captain|traveller|doctor|driver|baby|figure|silhouettes?|he|she|his|her|him)\b/i) && !(names.length && says(/\b(they|them|their)\b/i))) {
    things = things.filter((o) => !['person', 'face', 'eye', 'hand'].includes(o.what));
    if (shot === 'close') shot = 'detail';
  }
  // software is shown as its screen, and paperwork as paper: both are drawn better by the kit than by a small model
  const screen = says(/\b(dashboard|interface|ui|app|software|web ?site|screen|inbox|saas)\b/i) && !says(/off[- ]?screen|across the screen|on screen/i), sheets = says(/\b(invoices?|receipts?|bills?|documents?|paperwork|paper|papers|ledgers?|spreadsheets?)\b(?![- ](world|cut|like|thin|white|texture))/i) && !says(/paper (boat|plane|kite|lantern|bird|cut|crown|flower)/i);
  // (an invoice only where the storyboard has one)
  if (!sheets) things = things.filter((o) => o.what !== 'paper');
  if (screen || sheets) {
    things = things.filter((o) => o.what !== 'drawing');
    if (sheets && !things.some((o) => o.what === 'paper')) things.unshift({ what: 'paper', x: 0.5, y: 0.5, size: 'large', enter: 'pop', at: 0, does: 'float', ...(says(/chao|mess|scatter|swirl|vortex|storm|pile|heap|stack|flood|hundreds|crumpl|spiral/i) ? { many: 'scattered' } : says(/align|organi[sz]|order|tidy|sort|grid/i) ? { many: 'scattered then tidy' } : {}) });
    if (screen && !things.some((o) => ['laptop', 'phone'].includes(o.what))) things.push({ what: 'laptop', screen: SCREENS.find((q) => shows.toLowerCase().includes(q)) || 'dashboard', x: 0.5, y: 0.54, size: 'large', enter: 'rise', at: 0 });
    const app = things.find((o) => ['laptop', 'phone'].includes(o.what)), sheet = things.find((o) => o.what === 'paper');
    if (app) { if (['large', 'huge'].includes(app.size) || app.what === 'laptop') { app.x = 0.5; delete app.toX; } if (app.what === 'laptop' && app.size !== 'huge') app.size = 'large'; }
    // (the papers first, then what becomes of them)
    if (app && sheet) { things = [sheet, ...things.filter((o) => o !== sheet && o !== app), app]; sheet.until = r1(seconds * 0.55); app.enter = 'rise'; app.at = r1(seconds * 0.4); }
  }
  // what is sold can be recognised: its photo, or else the kit's own drawing of such a thing
  const kind = product ? known(product, [], []).what : '';
  const own = media.filter((m) => /^(photo|clip)/.test(m)).slice(0, 2);
  if (own.length) { // (the user's own pictures are always seen, and never a drawing in the place of the real thing)
    things = things.filter((o) => (o.what === 'photo' ? own.length < 2 : ['person', 'hand', 'cursor'].includes(o.what) && o.what !== kind)).slice(0, 2);
    if (!things.some((o) => o.what === 'photo')) things.unshift(...own.map((name, i) => ({ what: 'photo', name, x: own.length > 1 && !tall ? (i ? 0.72 : 0.28) : 0.5, y: own.length > 1 && tall ? (i ? 0.77 : 0.42) : 0.56, size: own.length > 1 ? 'medium' : 'large', enter: 'pop', at: i * 0.4, does: 'float' })));
  }
  const goods = product && !things.some((o) => o.what === 'photo') ? known(product, [], []).what : '';
  if (product && !screen) things = things.filter((o) => !['laptop', 'phone', 'cursor', 'chart', 'graph'].includes(o.what) || known(product, [], []).what === o.what);
  if (KIT_PROPS.includes(goods)) {
    const own = things.find((o) => ['drawing', goods].includes(o.what)); things = things.filter((o) => o === own || !['drawing', goods].includes(o.what)).map((o) => (o === own ? o : { ...o, size: o.what === 'person' ? o.size : 'small' }));
    if (own) { own.what = goods; delete own.name; } else things.unshift({ what: goods, enter: 'pop', at: 0, does: 'float' });
    const it = own || things[0]; Object.assign(it, { x: 0.5, y: 0.56, size: 'large' }); delete it.toX; delete it.toY; if (it.many) it.many = 'row';
    // (not the same room in every scene)
    if (Number(/\d+/.exec(id)?.[0]) % 2 === 0 && !things.some((o) => STAND.includes(o.what))) raw = { ...raw, setting: 'gradient' };
  }
  const first = things.findIndex((o) => o.what === 'person');
  // (the plan says how near the camera is, so that two scenes in a row are never the same face)
  if (['wide', 'middle'].includes(shot)) { for (const o of things) if (['face', 'eye'].includes(o.what)) { Object.assign(o, { what: 'person', size: shot === 'wide' ? 'medium' : 'large' }); if (!POSES.includes(o.pose)) o.pose = o.mood === 'sad' ? 'sad' : 'stand'; } } else if (first >= 0 && !things.some((o) => ['face', 'eye'].includes(o.what)) && (shot === 'close' || !shot) && (shot === 'close' || says(/close[- ]?up|\b(his|her|their|the)\s+(\w+\s+)?(eyes?|face|tears?)\b/i) && !says(/wide shot|pulls? back|full body/i))) { const { name, mood, then, enter, at } = things[first]; things[first] = { what: says(/extreme close[- ]?up[^.]*\beyes?\b/i) ? 'eye' : 'face', name, mood, enter, at, ...(MOODS.includes(then) ? { then } : {}) }; }
  // an empty landscape tells nothing: what the storyboard names is put into it, and what grows, grows
  if (!things.some((o) => o.what !== 'drawing' && o.what !== 'cursor') && raw?.words !== 'huge') {
    const grows = says(/\b(crops?|sprouts?|seedlings?|saplings?|green shoots|blooms?|harvest)\b/i), seen = new Set(things.map((o) => o.what));
    const more = grows ? ['seed'] : shows.toLowerCase().split(/[^a-z]+/).map((w) => (w.length > 2 ? known(w, [], []).what : '')).filter((w) => KIT_PROPS.includes(w) && (w !== 'paper' || sheets) && !seen.has(w) && seen.add(w)).slice(0, things.length ? 1 : 2);
    more.forEach((what, i) => things.push({ what, x: more.length > 1 ? (i ? 0.72 : 0.32) : 0.5, y: 0.58, size: i ? 'medium' : 'large', enter: 'grow', at: r1(seconds * 0.1 * (i + 1)), ...(grows ? { many: 'row' } : { does: 'float' }) }));
  }
  // only a cursor is no picture
  if (things.length && things.every((o) => o.what === 'cursor')) things.unshift({ what: 'laptop', screen: SCREENS.find((q) => shows.toLowerCase().includes(q)) || 'dashboard', x: 0.5, y: 0.55, size: 'large', enter: 'rise', at: 0 });
  // a close-up stands alone
  const close = things.find((o) => ['face', 'eye'].includes(o.what));
  if (close) { Object.assign(close, { x: 0.5, y: 0.52, size: close.size === 'small' ? 'large' : 'huge' }); delete close.toX; delete close.toY; things = [close, ...things.filter((o) => o !== close && ['hand', 'photo', ...KIT_PROPS].includes(o.what)).slice(0, 1).map((o, i) => ({ ...o, y: 0.74, x: i ? 0.24 : 0.76, size: o.size === 'small' ? 'small' : 'medium' }))]; }
  // one person once; things side by side instead of on top of each other
  things = things.filter((o, i) => o.what !== 'person' || things.findIndex((q) => q.what === 'person' && q.name === o.name) === i);
  if (things.length && own.length < 2 && !things.some((o) => ['large', 'huge'].includes(o.size))) (things.find((o) => o.what === 'person') || things.at(-1)).size = 'large';
  for (const same of [things.filter((o) => STAND.includes(o.what)), things.filter((o) => !STAND.includes(o.what) && !['face', 'eye', 'cursor'].includes(o.what) && !(screen && sheets && ['paper', 'laptop', 'phone'].includes(o.what)))]) for (let i = 1; i < same.length; i++) for (let j = 0; j < i; j++) if (Math.abs(same[i].x - same[j].x) < 0.2 && Math.abs(same[i].y - same[j].y) < 0.18) same[i].x = r1(same[j].x > 0.5 ? same[j].x - 0.36 : same[j].x + 0.36);
  // a poor drawing between people is worse than none, and nobody walks into somebody
  if (things.filter((o) => o.what === 'person').length > 1) things = things.filter((o) => o.what !== 'drawing');
  const walkers = things.filter((o) => o.what === 'person'), ends = (o) => o.toX ?? o.x; for (let i = 1; i < walkers.length; i++) for (let j = 0; j < i; j++) if (Math.abs(ends(walkers[i]) - ends(walkers[j])) < 0.3) { const side = walkers[i].x >= walkers[j].x ? 1 : -1, mid = Math.min(0.66, Math.max(0.34, (ends(walkers[i]) + ends(walkers[j])) / 2)); for (const [o, e] of [[walkers[i], side], [walkers[j], -side]]) { if (o.toX === undefined) o.x = r1(mid + e * 0.17); else o.toX = r1(mid + e * 0.17); } }
  // grown-ups side by side are about the same size
  const crowd = things.filter((o) => o.what === 'person'); if (crowd.length > 1) for (const o of crowd) o.size = shot === 'wide' ? 'medium' : 'large';
  // the only thing there is stands in the middle
  const sole = things.filter((o) => o.what !== 'cursor'); if (sole.length === 1 && !STAND.includes(sole[0].what) && sole[0].toX === undefined && !sole[0].many) sole[0].x = 0.5;
  // what grows stands in the earth, and a boat on water
  for (const o of things) if (o.what === 'seed') { o.y = 0.78; delete o.toY; if (o.many) o.many = 'row'; if (o.does === 'float' || o.does === 'fly') delete o.does; } else if (o.what === 'boat') { o.y = 0.66; delete o.toY; }
  // nobody is cut off, and a thing doesn't hide the people
  const someone = things.some((o) => ['person', 'face'].includes(o.what));
  for (const o of things) {
    const big = ['large', 'huge'].includes(o.size), side = STAND.includes(o.what) && big ? 0.24 : big ? 0.3 : 0.16;
    for (const q of ['x', 'toX']) if (o[q] !== undefined) o[q] = r1(Math.min(1 - side, Math.max(side, o[q])));
    if (someone && !['person', 'face', 'eye'].includes(o.what) && big && !close) { o.size = 'medium'; if (o.does === 'grow' && !STAND.includes(o.what)) o.size = 'small'; }
    if (o.what === 'person' && ['shrink', 'spin', 'grow', 'fall'].includes(o.does)) delete o.does;
    if (UPRIGHT.includes(o.what)) { if (o.does === 'spin') o.does = 'swing'; if (o.enter === 'spin') o.enter = 'pop'; } // (nothing for sale is shown upside down)
  }
  const weather = { rain: /rain|storm|monsoon|wet/i, snow: /snow|winter|cold|ice/i, dust: /dust|drought|dry|desert|sand|barren/i, leaves: /lea(f|ves)|wind|autumn|breeze/i, fireflies: /firefl|magic|night|glow|dream/i }[raw?.weather];
  // (a photo of the user's stays in the middle, with the words above it)
  if (own.length) { for (const o of things) if (o.what === 'photo') { if (own.length < 2) Object.assign(o, { x: 0.5, y: 0.58 }); delete o.toX; delete o.toY; } raw = { ...raw, words: 'top' }; }
  const time = raw?.time === 'storm' && !says(/storm|rain|thunder|lightning/i) ? 'dusk' : has(['dawn', 'day', 'dusk', 'night', 'storm'], says(/\bnight|moon/i) ? 'night' : says(/sunset|dusk|evening/i) ? 'dusk' : says(/sunrise|dawn|early morning/i) ? 'dawn' : raw?.time, 'day');
  const standing = things.some((o) => STAND.includes(o.what)), full = close || standing;
  let at = has(['top', 'middle', 'bottom', 'huge'], raw?.words, 'top'); if (at === 'huge' && things.length && !says(/\b(words?|letters?|text|typograph\w*|type|title|logo)\b/i)) at = 'top'; if (!words) at = 'none'; else if (full && at !== 'top') at = 'top'; else if (at === 'middle' && things.length) at = 'top'; if (at === 'huge') things = [];
  let where = placeOf(raw?.setting, shows, id); if (things.some((o) => o.what === 'boat') && !['sea', 'underwater', 'space', 'sky'].includes(where)) where = 'sea'; if (['sky', 'space', 'stage'].includes(where) && standing && !says(/\b(clouds?|heaven|dream|flying|flies|space|planet|moon|stars?|stage|theat|curtain)\b/i)) where = placeOf('', shows, id); if (['sky', 'gradient'].includes(where) && standing) where = 'field';
  // (an app's icon has no place in a landscape)
  if (!screen && ['village', 'field', 'palace', 'forest', 'garden', 'desert', 'mountains', 'sea', 'river', 'snow', 'underwater', 'sky'].includes(where) && things.some((o) => o.what !== 'icon')) things = things.filter((o) => o.what !== 'icon');
  // (a screen on its own floats in light: a room only when somebody or their papers are in it)
  if (screen && !sheets && !standing && ['room', 'office'].includes(where)) where = placeOf('', '', id);
  const setting = (screen || sheets) && where === 'stage' && !says(/\bstage\b/i) ? 'aurora' : where;
  return { stage: { setting, time, weather: weather && says(weather) ? raw.weather : '', view: Math.round(inside(raw?.view, 0, 5, 0)), camera: raw?.camera === 'in' && things.some((o) => o.what === 'laptop') ? 'out' : has(CAMERAS, raw?.camera, 'in'), effect: has(EFFECTS, raw?.effect, 'none'), hit: r1(WHEN[raw?.hit] !== undefined ? WHEN[raw.hit] * seconds : inside(raw?.hit, 0, Math.max(0, seconds - 0.8), seconds * 0.4)), words: at, things }, draws };
}
const readable = (code) => !checkCode(`(ctx, t, k, f) => {\n${code}\n}; // ${'-'.repeat(40)}`);
/** const beat = beat(t): a value with the name of a kit function hides it before it is there. */
function selfNamed(src) {
  for (const [, name] of src.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=[^;\n]*\b\1\s*\(/g)) if (KIT_NAMES.includes(name)) src = src.replace(new RegExp(`(?<![.\\w$])${name}\\b(?!\\s*[(:])`, 'g'), `${name}Now`);
  return src;
}
/** The program that plays them. */
export function stageCode({ stage, draws }, plan, scene, captions) {
  const list = fieldsOf(plan, scene).filter((x) => x.type === 'text').map((x) => x.id), look = crypto.createHash('sha256').update(`${plan.title}${plan.look?.motion || ''}`).digest()[0] % 8;
  return `const STAGE = ${JSON.stringify(stage)};
const DRAWINGS = {
${Object.entries(draws).map(([name, code]) => `  ${name}: (ctx, t, k, f) => {\n${code.replace(/^/gm, '    ')}\n  },`).join('\n')}
};
function draw(ctx, t, s) {
  stage(ctx, t, s, STAGE, typeof PEOPLE === 'undefined' ? {} : PEOPLE, DRAWINGS);
${stage.words === 'none' ? '' : `  wordsOf(ctx, t, s, ${JSON.stringify(list)}, { at: '${stage.words}', look: ${stage.words === 'huge' ? look + (Number(/\d+/.exec(scene.id)?.[0]) || 0) * 2 : look}, low: ${captions ? 0.64 : 0.94} });\n`}}`;
}
/** Back from such a program. */
function stageOf(src) {
  try {
    const stage = JSON.parse(/^const STAGE = (\{.*\});$/m.exec(src)[1]);
    const draws = Object.fromEntries([...src.matchAll(/^ {2}(\w+): \(ctx, t, k, f\) => \{\n([\s\S]*?)\n {2}\},$/gm)].map((m) => [m[1], m[2].replace(/^ {4}/gm, '')]));
    return { stage, draws };
  } catch { return null; }
}
const r2 = (v) => Math.round(v * 100) / 100;
async function directScene(plan, scene, who, about, more = '', images = []) {
  // letters that are the picture need no stage directions
  if (plan.look?.typography) { const n = Number(/\d+/.exec(scene.id)?.[0]) || 0; return { stage: { setting: ['gradient', 'grid', 'rays', 'dots', 'waves'][(n + plan.title.length) % 5], time: 'night', weather: '', view: 0, camera: ['in', 'out', 'left', 'right'][n % 4], effect: ['none', 'flash', 'ring', 'none', 'sparks'][n % 5], hit: r2(about.seconds * 0.5), words: 'huge', things: [] }, draws: {} }; }
  const names = (plan.look?.people || []).map((p) => p.name), raw = await askLune({
    system: STAGE, job: who.job, schema: stageForm(names), maxTokens: 3400, timeout: 70_000, patience: 240_000, temperature: 0.6,
    input: [...images.map((data) => ({ type: 'image', data, mime_type: 'image/jpeg' })), { type: 'text', text: brief(plan, scene, { ...about, lite: true }) + more }],
  });
  const made = cleanStage(raw.json || JSON.parse(raw.text), { names, media: about.media.map((m) => m.name), seconds: about.seconds, tall: about.shape !== '16:9', words: fieldsOf(plan, scene).some((x) => x.type === 'text'), shows: scene.shows, id: scene.id, shot: scene.shot, product: (plan.facts.products.find((p) => p.id === scene.product) || ((scene.uses || []).includes('product') || plan.facts.products.length === 1 && plan.facts.products[0].price ? plan.facts.products[0] : null))?.name || '' });
  return made.stage.things.length || made.stage.words === 'huge' ? made : null;
}

const SHOT = {
  wide: 'The shot: wide. The place fills the frame and tells where we are; people about a third of its height.', middle: 'The shot: middle. The person or thing about two thirds of the frame, with the place behind.', close: 'The shot: a close-up of a face, for the feeling.',
  detail: 'The shot: one thing or a hand, very large, with a blurred, simple background. No whole people.', screen: 'The shot: an app at work on a large screen, with a cursor or a finger that does something and things that change.', words: 'The shot: the letters are the picture, huge, and they move with what they mean.',
};
const n1 = (v) => Math.round(v * 10) / 10;
function brief(plan, scene, { shape, seconds, media, captions, cast, voice, lite }) {
  const i = plan.scenes.findIndex((s) => s.id === scene.id), before = plan.scenes[i - 1], after = plan.scenes[i + 1], look = plan.look || LOOK, [W, H] = { '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '16:9': [1920, 1080] }[shape] || [1080, 1920];
  const fields = fieldsOf(plan, scene), people = look.people || [];
  return [
    `# This video: ${plan.title}\nDrawn like this: ${look.art || 'your choice, with character'}\nColours: ${fields.filter((f) => f.type === 'color').map((f) => `f.${f.id} ${f.value}`).join(', ')}. Font of the words: ${look.font} (already the default).${look.world ? `\nWhat comes back in it: ${look.world}` : ''}${look.motion ? `\nHow it moves: ${look.motion}` : ''}`,
    people.length && lite ? `People of the video: ${people.map((p) => p.name).join(', ')}. Only those that belong into this scene.` : people.length ? `People, already defined; always draw them like this: ${people.map((p) => `person(ctx, x, groundY, height, { ...PEOPLE.${p.name}, pose: 'walk', t })`).join(' and ')}. Close up, for feelings: face(ctx, W / 2, H * 0.5, W * 0.8, { ...PEOPLE.${people[0].name}, mood: 'sad', t }). Only those that belong into this scene.` : '',
    plan.craft ? `How good editors do it, where it fits this scene: ${plan.craft}` : '',
    cast ? `Already written for this video, call these where they fit and don't write them again:\n\`\`\`js\n${cast}\n\`\`\`` : '',
    `# Now write scene ${i + 1} of ${plan.scenes.length}: ${n1(seconds)} seconds, frame ${W} x ${H}`,
    `What is seen: ${scene.shows || scene.title}`,
    SHOT[scene.shot] || '',
    before ? `Before it: ${(before.shows || before.title || '').slice(0, 260)}${before.link ? ` It flows on like this: ${before.link}` : ''}` : 'It is the first picture of the video: strong from the first moment.',
    after ? `${scene.link ? `It flows on like this: ${scene.link} ` : ''}After it: ${(after.shows || after.title || '').slice(0, 200)}` : 'It is the last picture: it comes to rest beautifully, without fading to black.',
    fields.some((f) => f.type === 'text') ? `Words on screen${lite ? ', drawn for you' : ''} (each of these fields is there):\n${fields.filter((f) => f.type === 'text').map((f) => `f.${f.id}: "${f.value}"`).join('\n')}` : 'No words in this scene.',
    media.length ? `The user's own files, the heart of the scene: show them large and clear ${lite ? 'as things with what "photo"' : 'with photo(ctx, name, x, y, w, h, o)'}.\n${media.map((m) => `"${m.name}": ${m.cut ? 'a product without its background (use fit: "contain", give it a shadow)' : m.file.kind === 'video' ? 'a clip that plays' : m.name === 'logo' ? 'the logo (fit: "contain", never cropped or recoloured)' : 'a photo'}, ${m.file.width || '?'} x ${m.file.height || '?'}${m.file.about ? `, shows ${m.file.about}` : ''}`).join('\n')}` : 'No pictures from the user in this scene: draw everything.',
    voice ? `The voice says here: "${voice}"${lite ? '' : ' (its words with times are in s.words)'}` : '',
    captions ? `Captions are laid over the picture between ${H > W ? '66 and 80' : '78 and 92'} % of the height: no words of yours there.` : '',
  ].filter(Boolean).join('\n\n');
}

async function answer(who, { system, text, images = [], thinking, tokens }) {
  const input = [...images.map((data) => ({ type: 'image', data, mime_type: 'image/jpeg' })), { type: 'text', text }];
  return (await generate({ model: who.model, job: who.job, system, input, thinking, maxTokens: tokens, timeout: 240_000, flex: who.flex })).text;
}

/** The code out of an answer, or what is wrong with it. */
function read(text, head) {
  let src = codeOf(text);
  // an answer that ran out of room: closing what is open often saves it
  if (!/function\s+draw\s*\(/.test(src)) return { src, wrong: { text: 'There is no function draw(ctx, t, s)' } };
  src = src.replace(/^\s*const PEOPLE\s*=\s*\{[\s\S]*?\n\};?\n/m, '');
  src = selfNamed(src);
  const wrong = checkCode(`${head}\n${src}`);
  return { src, wrong: wrong && { ...wrong, line: wrong.line && wrong.line - head.split('\n').length } };
}

/**
 * Things that come back in the video (the hero, the place), written once, so that they look the same in
 * every scene. Only the large model does this; the small one has the people of the plan and the kit.
 */
export async function writeCast(plan, who, shape) {
  const many = plan.scenes.filter(isCode);
  if (who.model === LUNE || many.length < 5 || // (for a few scenes it costs more than it saves)
     !plan.look?.world) return '';
  try {
    const text = await answer(who, {
      system: RULES, thinking: 'medium', tokens: 16_000,
      text: `${brief(plan, many[0], { shape, seconds: many[0].seconds, media: [] })}\n\n# But first\nDon't write a scene yet. Write 2 to 5 functions for what comes back in several scenes of this video: the hero object, the place as a background with depth, a texture or light of its own. Each is called like hero(ctx, x, y, size, t, o) or place(ctx, t, s, o), draws from its arguments only, and has a comment line that says what its arguments do. All of them together at most about 110 lines. No function draw. All scenes:\n${many.map((s, i) => `${i + 1}. ${s.shows}`).join('\n')}`,
    });
    const src = codeOf(text).replace(/^\s*const PEOPLE\s*=\s*\{[\s\S]*?\n\};?\n/m, '');
    if (/function\s+draw\s*\(/.test(src) || src.length > 14_000 || checkCode(`${headOf(plan)}\n${src}`)) return '';
    return src;
  } catch (err) {
    if (!(err instanceof AiBusy)) throw err;
    return '';
  }
}

/** Writes one scene. Resolves to its code (without the head), or null when no readable code came back twice. */
export async function writeScene(plan, scene, who, about) {
  const lite = who.model === LUNE, head = headOf(plan, about.cast), text = brief(plan, scene, { ...about, lite });
  let wrong = null, bad = '';
  for (let i = 0; i < (lite ? 2 : 3); i++) {
    try {
      if (lite) {
        const made = await directScene(plan, scene, who, about);
        if (made) return stageCode(made, plan, scene, about.captions);
      } else {
        // code with a slip in it is put right in its place, which takes a tenth of writing it again
        if (bad) {
          const next = patched(bad, await answer(who, { system: RULES, text: `${text}\n\n# This is what you wrote\n\`\`\`js\n${bad}\n\`\`\`\n\nIt can't be used: ${wrong.text}${wrong.line > 0 ? ` (line ${wrong.line}: ${(bad.split('\n')[wrong.line - 1] || '').trim().slice(0, 200)})` : ''}. Answer only with the places that change, each like this, the old lines copied exactly from above:\n${PATCH}`, thinking: 'low', tokens: 8000 }));
          const then = next && read(next, head);
          if (then && !then.wrong) return then.src;
          bad = '';
          continue;
        }
        const last = read(await answer(who, { system: RULES, text: text + (wrong ? `\n\nYour last answer could not be used: ${wrong.text}${wrong.line > 0 ? ` (line ${wrong.line})` : ''}. Write it again.` : ''), thinking: 'medium', tokens: 24_000 }), head);
        if (!last.wrong) return last.src;
        wrong = last.wrong;
        console.warn(`ai: scene ${scene.id} can't be used: ${wrong.text}`);
        if (!i && /function\s+draw\s*\(/.test(last.src)) bad = last.src;
      }
    } catch (err) {
      if (!(err instanceof AiBusy)) throw err;
    }
  }
  return null;
}

const PATCH = '<<<<<<<\nold lines\n=======\nnew lines\n>>>>>>>';
/** A code with the changes of such an answer. null: none of them fits. The whole code as an answer is fine too. */
export function patched(src, answer) {
  const list = [...String(answer).matchAll(/^<{5,}[^\n]*\n([\s\S]*?)\n?^={5,}[^\n]*\n([\s\S]*?)\n?^>{5,}/gm)];
  if (!list.length) return /function\s+draw\s*\(/.test(answer) ? answer : null;
  let out = src, n = 0;
  for (const [, old, now] of list) {
    if (!old.trim()) continue;
    // (spaces at the ends of lines are the usual slip)
    const lines = old.replace(/^\n+|\s+$/g, '').split('\n').map((l) => l.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const found = [...out.matchAll(new RegExp(`^[ \\t]*${lines.join('[ \\t]*\\r?\\n[ \\t]*')}[ \\t]*$`, 'gm'))], at = out.indexOf(old);
    if (found.length === 1) out = out.slice(0, found[0].index) + now + out.slice(found[0].index + found[0][0].length);
    else if (at >= 0 && out.indexOf(old, at + 1) < 0) out = out.slice(0, at) + now + out.slice(at + old.length);
    else continue;
    n++;
  }
  return n ? out : null;
}

/**
 * The scene again, better. problems: what went wrong when it ran, or how it looked. layers: [{ name, text }] the
 * ones that failed. image: its strip of moments. must: it can't stay as it is. Resolves to the new code, or null.
 */
export async function fixScene(plan, scene, who, about, { src, problems = [], layers = [], near, image, must }) {
  const lite = who.model === LUNE, head = headOf(plan, about.cast), was = lite && stageOf(src);
  const seen = image ? '; the picture shows moments of it, from beginning to end' : '';
  try {
    if (lite) {
      if (!was) return null;
      const list = [...layers.map((l) => `- ${l.name.replace(/\d+$/, (n) => ` (thing ${n})`)} does not work: ${l.text}`), ...problems.map((p) => `- ${p}`)].join('\n');
      const next = await directScene(plan, scene, who, about, `\n\n# These were your directions\n${JSON.stringify({ ...was.stage, code: Object.entries(was.draws).map(([name, code]) => ({ name, code })) })}\n\n# They were played${seen}. This has to be better\n${list}\n\nGive the whole directions again with this put right. Keep what is good.`, image ? [image] : []);
      return next && stageCode(next, plan, scene, about.captions);
    }
    const text = `${brief(plan, scene, { ...about, lite: false })}\n\n# This is what you wrote\n\`\`\`js\n${src}\n\`\`\`\n\n# It was run${seen}. This has to be better\n${[...layers.map((l) => `- Layer ${l.name} does not work: ${l.text}`), ...problems.map((p) => `- ${p}`)].join('\n')}${near ? `\nThe line that failed: ${near}` : ''}\n\nPut this right and keep what is good.`, images = image ? [image] : [];
    const parts = patched(src, await answer(who, { system: RULES, text: `${text} Don't write the scene again: answer only with the places that change, each like this, the old lines copied exactly from above and just enough of them to be found once:\n${PATCH}`, images, thinking: 'medium', tokens: 16_000 }));
    if (parts) { const next = read(parts, head); if (!next.wrong) return next.src; }
    // (a scene that already plays is not worth writing twice)
    if (!layers.length && !near && !must) return null;
    const next = read(await answer(who, { system: RULES, text: `${text} Write the whole scene again.`, images, thinking: 'medium', tokens: 24_000 }), head);
    return next.wrong ? null : next.src;
  } catch (err) {
    if (!(err instanceof AiBusy)) throw err;
    return null;
  }
}

const N = { type: 'number' }, T = { type: 'string' };
const NOTES = {
  type: 'object', required: ['scenes'], properties: { scenes: { type: 'array', items: { type: 'object', required: ['n', 'seen', 'score', 'better'], properties: {
    n: { ...N, description: 'Number of the picture' }, seen: { ...T, description: 'What is really to be seen, in a few plain words' },
    score: { ...N, description: '1 to 10. 9: could be from a good studio. 7: clear and attractive. 5: dull, empty or hard to understand. 3: broken or not what was asked' },
    better: { ...T, description: 'What to change so that it becomes a 9, as concrete orders to the artist (what, where, how large, which colour), at most 3. Empty for 9 and 10' },
  } } } },
};
const DIRECTOR = 'You are the art director of an animation studio and look at scenes of one short video. Every picture is a strip of moments of one scene, in order. Judge only what you see, strictly: does it show what the storyboard says, so that somebody who never read it understands it? Is the main thing large enough, the frame filled, the light good? Are words readable, not cut off, not on top of each other or of faces? Is something broken: limbs in the wrong place, shapes that float for no reason, an empty half?';
const AT_A_TIME = 4;

/** Looks at the strips. shots: [{ scene, image }] -> Map(scene id -> { score, notes }). Without an answer: an empty map. */
export async function direct(plan, shots, who) {
  const out = new Map(), groups = [];
  for (let i = 0; i < shots.length; i += AT_A_TIME) groups.push(shots.slice(i, i + AT_A_TIME));
  await Promise.all(groups.map(async (group) => {
    const input = [...group.map((x) => ({ type: 'image', data: x.image, mime_type: 'image/jpeg' })), { type: 'text', text: `The look of the video: ${plan.look?.art || ''}\n${group.map((x, i) => `Picture ${i + 1}: ${x.scene.shows || x.scene.title}${x.scene.title ? ` Words: "${fill(x.scene.title, plan.facts)}"` : ''}`).join('\n')}` }];
    try {
      const { json } = who.model === LUNE ? await askLune({ system: DIRECTOR, input, schema: NOTES, job: who.job, maxTokens: 1200, timeout: 90_000, patience: 120_000 }) : await generate({ model: who.model, job: who.job, system: DIRECTOR, input, schema: NOTES, thinking: 'low', maxTokens: 6000, timeout: 90_000 });
      for (const s of json.scenes || []) {
        const x = group[Math.round(s.n) - 1];
        if (x) out.set(x.scene.id, { score: Math.min(10, Math.max(1, Number(s.score) || 5)), seen: String(s.seen || '').slice(0, 300), notes: String(s.better || '').slice(0, 700) });
      }
    } catch (err) {
      if (!(err instanceof AiBusy)) throw err;
    }
  }));
  return out;
}

/** A plain scene that always works, for when nothing better could be made: the user's pictures or moving light, and the words. */
export const safeScene = (scene, media) => `function draw(ctx, t, s) {
  const { W, H, dur, f } = s, up = H > W, k = prog(t, 0, dur, 'sine');
  fill(ctx, [shade(f.bg, 0.12), f.bg]);
  aurora(ctx, t, [f.c1, f.c2, f.accent], { a: 0.55 });
${media.length ? `  const names = ${JSON.stringify(media.map((m) => m.name))}, n = names.length, w = W * (up ? 0.8 : 0.42), h = H * (up ? 0.46 : 0.7);
  names.forEach((name, i) => { const a = prog(t, i * dur / n, 0.7, 'back'), out = i < n - 1 ? prog(t, (i + 1) * dur / n, 0.5) : 0; if (a > 0 && out < 1) at(ctx, { x: W * (up ? 0.5 : 0.3) - out * W, y: H * (up ? 0.42 : 0.5) + (1 - a) * 300, rot: mix(-5, 1, a) + wave(t, 0.1) * 1.2, a: clamp(a) }, () => photo(ctx, name, 0, 0, w, h, { r: 36, fit: ${media.some((m) => m.cut || m.name === 'logo') ? "'contain'" : "'cover'"}, zoom: 1 + 0.08 * k, shadow: 'rgba(0,0,0,.4)' })); });
` : `  blob(ctx, W * mix(0.42, 0.58, k), H * ${0.3 + (scene.seconds % 3) * 0.05}, Math.min(W, H) * 0.34, t, { points: 9, wobble: 0.16, fill: radial(ctx, W * 0.45, H * 0.32, Math.min(W, H) * 0.42, blend(f.accent, '#ffffff', 0.35), f.accent), glow: rgba(f.accent, 0.6), blur: 90 });
`}  sparks(ctx, t, { x: W / 2, y: H * 0.8, n: 50, color: f.c1, up: 800, spread: W, a: 0.5 });
  const x = W * ${media.length ? '(up ? 0.5 : 0.74)' : '0.5'}, y = H * (up ? ${media.length ? '0.8' : '0.58'} : 0.45), ink = isLight(f.bg) ? '#15131a' : '#ffffff', maxW = W * (up ? 0.84 : ${media.length ? '0.42' : '0.7'});
  const b = f.title ? text(ctx, f.title, x, y, { size: up ? 104 : 120, weight: 800, maxW, by: 'word', anim: 'mask', k: prog(t, 0.15, 1, 'linear'), color: ink, shadow: true }) : { bottom: y };
  if (f.text) text(ctx, f.text, x, b.bottom + 60, { size: 48, weight: 500, maxW, k: prog(t, 0.6, 0.8, 'linear'), color: ink });
  const more = [f.price, f.offer, f.shop, f.phone, f.line1, f.line2].filter(Boolean).slice(0, 3);
  more.forEach((m, i) => text(ctx, m, x, b.bottom + (f.text ? 150 : 80) + i * 74, { size: 50, weight: 700, maxW, k: prog(t, 0.8 + i * 0.2, 0.7, 'linear'), color: i ? ink : f.accent }));
  vignette(ctx, 0.35); grain(ctx, 0.06, t);
}`;
