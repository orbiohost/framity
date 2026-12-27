/*
 * Code scenes: an animation written as code (clip.kind 'code'), by an AI or by hand. The code runs
 * only in the editor's sandbox (client engine/code); here is what everybody has to agree on: the frame
 * it draws in, its fields, its fonts, a first check, and the description of the drawing kit
 * (client/public/code-scene/kit.js) that the AI writes with. Change the kit and this text together.
 */

/** The frame a scene draws in: the short side is 1080. */
export const sceneFrame = (w, h) => (w >= h ? { W: Math.round((1080 * w) / h), H: 1080 } : { W: 1080, H: Math.round((1080 * h) / w) });

export const MAX_CODE = 40_000;
/** Fonts of Google that a drawn scene may write with, besides those of the font list (catalog.js FONT_FAMILIES). */
export const MORE_FONTS = ['Space Grotesk', 'Syne', 'Unbounded', 'Sora', 'Manrope', 'Bricolage Grotesque', 'Fraunces', 'Cormorant Garamond', 'Cinzel', 'Abril Fatface', 'Lora', 'Righteous', 'Chewy', 'Baloo 2', 'Patrick Hand', 'Caveat', 'Amatic SC', 'Permanent Marker', 'Press Start 2P', 'VT323', 'JetBrains Mono', 'Orbitron', 'Teko', 'Barlow Condensed', 'Shrikhand',
  'Hind', 'Mukta', 'Noto Sans Devanagari', 'Khand', 'Anek Devanagari', 'Tiro Devanagari Hindi', 'Yatra One', 'Rozha One'];
const FIELD_TYPES = ['text', 'color', 'number', 'font'];
const COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%/]+\))$/i;
const NAME = /^[A-Za-z_$][\w$]{0,40}$/;

/** What people may change without touching the code: a clean list of { id, type, label, value }. */
export function cleanFields(list) {
  const out = [], seen = new Set();
  for (const f of Array.isArray(list) ? list.slice(0, 40) : []) {
    const id = String(f?.id || ''), type = FIELD_TYPES.includes(f?.type) ? f.type : 'text';
    if (!NAME.test(id) || seen.has(id)) continue;
    const value = type === 'number' ? Number(f.value) || 0 : String(f.value ?? '').slice(0, 600);
    if (type === 'color' && !COLOR.test(value)) continue;
    seen.add(id);
    out.push({ id, type, label: String(f.label || id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')).slice(0, 40), value });
  }
  return out;
}

/** The value of clip.code from what somebody sent: only known parts, in the right shape. */
export function cleanScene({ src, fields, media, len, words, beats, font } = {}) {
  const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 1000) / 1000 : 0);
  return {
    src: String(src || '').slice(0, MAX_CODE),
    fields: cleanFields(fields),
    media: (Array.isArray(media) ? media : []).slice(0, 12).filter((m) => m?.id && NAME.test(m.name || '')).map((m) => ({ name: m.name, id: String(m.id), ...(m.in > 0 ? { in: num(m.in) } : {}) })),
    ...(len > 0 ? { len: num(len) } : {}),
    ...(Array.isArray(words) && words.length ? { words: words.slice(0, 400).map((w) => ({ word: String(w.word || '').slice(0, 60), from: num(w.from), to: num(w.to) })) } : {}),
    ...(Array.isArray(beats) && beats.length ? { beats: beats.slice(0, 600).map(num) } : {}),
    ...(font ? { font: String(font).replace(/["\\]/g, '').slice(0, 60) } : {}),
  };
}

/** The fonts a scene writes with, and the letters it can show. */
export function sceneFonts(code) {
  const families = new Set([code.font || 'Inter']);
  for (const m of code.src.matchAll(/\bfont\s*:\s*(['"`])([A-Za-z][\w &-]{1,50})\1/g)) families.add(m[2]);
  for (const f of code.fields || []) if (f.type === 'font' && f.value) families.add(f.value);
  const all = `${(code.fields || []).map((f) => (f.type === 'text' ? f.value : '')).join('')}${code.src}`;
  if (/[\u0900-\u097f]/.test(all)) families.add('Noto Sans Devanagari');
  return { families: [...families].slice(0, 8), text: [...new Set(`${all}0123456789₹`)].filter((ch) => ch > ' ').join('') };
}

const NOT_THERE = [
  [/\b(document|window|localStorage|navigator)(\.[a-z]|\[)/, 'There is no page (document, window): draw on ctx'],
  [/\b(fetch|XMLHttpRequest|WebSocket|importScripts)\s*\(/, 'There is no network'],
  [/^\s*import\s|\bimport\s*\(|\brequire\s*\(/m, 'Nothing can be imported: the kit is already there'],
  [/\b(requestAnimationFrame|setTimeout|setInterval)\s*\(/, 'There are no timers: draw everything from t'],
  [/\bctx\.(filter)\s*=/, 'ctx.filter is too slow: use glow, bloom or a gradient'],
  [/\bnew\s+Image\s*\(/, 'There are no outside pictures: draw it, or use photo() with a name from s.media'],
];

/** The first mistake in a scene's code that shows without running it, or null: { text, line } */
export function checkCode(src) {
  const code = String(src || '');
  if (code.trim().length < 40) return { text: 'The code is empty' };
  if (code.length > MAX_CODE) return { text: `The code is too long (${code.length} characters, at most ${MAX_CODE})` };
  const bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
  for (const [re, text] of NOT_THERE) {
    const m = re.exec(bare);
    if (m) return { text, line: bare.slice(0, m.index).split('\n').length };
  }
  try {
    new Function(code); // (parsed, never run)
  } catch (e) {
    return { text: `The code can't be read: ${e.message}` };
  }
  return null;
}

/** The code out of an AI's answer: without the ``` fence around it. */
export const codeOf = (text) => {
  const all = [...String(text || '').matchAll(/```(?:js|javascript|jsx|ts)?\s*\n([\s\S]*?)(?:```|$)/g)].map((m) => m[1]);
  return (all.length ? all.sort((a, b) => b.length - a.length)[0] : String(text || '')).replace(/^\s*export\s+(default\s+)?/gm, '').trim();
};

/** The kit in words, for whoever writes a scene. `short`: for small models. */
/** What prop() can draw. */
export const KIT_PROPS = 'paper leaf flower fire lamp book scroll map door window boat kite plane train rocket gift coin coins trophy bulb clock cup well pot sword heart letter camera crown throne bag ladder bridge mountain puzzle target gear chain tent seed kurta shirt dress shoe watch bottle cake pizza plant headphones'.split(' ');

export const KIT_GUIDE = `# How a scene works
Write plain JavaScript (no imports, no TypeScript) with one function that draws ONE moment on a 2D canvas:
function draw(ctx, t, s) { const { W, H, dur, f } = s; ... }
t = seconds since the scene began, 0..dur. It is called for any t in any order, so everything must follow from t: never keep state between calls. ctx is a normal CanvasRenderingContext2D, already cleared, textAlign center, textBaseline middle. Everything canvas can do is allowed; the functions below are only help. The frame is W x H with the short side 1080 (upright 1080 x 1920, wide 1920 x 1080, square 1080 x 1080). Write sizes from W and H so nothing falls off. Constants and helper functions may stand outside draw. steady({x,y,zoom,rot,shake,t}) keeps a camera within what looks good.
s.f = the editable fields (words, colours). s.media = names of the user's own pictures and clips. s.beats = seconds of the music's beats. s.words = [{word, from, to}] what the voice says.
No network, no pictures from outside, no timers, no ctx.filter. Math.random is seeded, but rnd(i) is better.

# Kit (all global)
TIME  prog(t, start, len, how='inOut') 0..1 eased. ease(k, how) or ease.out(k): linear in out inOut expo quint sine back elastic bounce. inOut(t, a, b, fade) 0..1..0. spring(t, start, {stiff,damp}). wave(t, freq, phase) -1..1. pulse(t, every, sharp). mix(a,b,k) clamp(x,a,b) map(x,a,b,c,d). rnd(i, seed) 0..1. noise(x,y,z) -1..1 smooth. times(n, (i, k01) => ...). TAU. beat(t) 1 on the beat, falling. spoken(t) {word,i,k} or null.
COLOUR AND LIGHT  rgba(c, a) blend(c1,c2,k) shade(c, -1..1) isLight(c). linear(ctx,x0,y0,x1,y1, c1, c2...) and radial(ctx,x,y,r, c1, c2...) make a gradient for fillStyle; stops may be [0.3,'#abc']. fill(ctx, colour or [top,...,bottom], angle) whole frame. glow(ctx,x,y,r,colour,a). aurora(ctx,t,[colours],{a,size,speed}) drifting soft colours. vignette(ctx,a). grain(ctx,a,t). bloom(ctx,a) bright parts shine, call last. canvas(name,w,h) a second canvas context (draw it with ctx.drawImage(g.canvas,x,y,w,h)).
SPACE  at(ctx,{x,y,scale,sx,sy,rot,a,skew,mode}, (ctx) => ...) draws moved, turned (degrees), faded; 0,0 is then the point. camera(ctx,{x,y,zoom,rot,shake,t}, depth, (ctx) => ...) parallax: depth 0 far, 1 subject, 1.5 near; use the same camera for all layers. layer(ctx,'name',depth,cam,(ctx) => ...) the same as camera() for one layer, and a mistake in it only leaves out this layer: put every part of the scene in one. tilt(ctx,{x,y,w,h,rx,ry,rot,scale,a,shine,name}, (g) => draw from 0,0 to w,h) a flat thing turned in 3D. project([x,y,z],{rx,ry,dist}) => {x,y,s,z}.
SHAPES (o = {fill, stroke, width, shadow, glow, blur, dash}; x,y = the middle)  box(ctx,x,y,w,h,{r,...o}) circle(ctx,x,y,r,o) ring(ctx,x,y,r,k,o) star(ctx,x,y,r,{points,inner,rot,...o}) line(ctx,[[x,y],...],{k,smooth,arrow,stroke,width}) draws itself with k and returns the tip {x,y,angle}. shape(ctx,points,{smooth,...o}) closed. svg(ctx,'M... path',{x,y,size,view,rot,k,fill,stroke,width}) blob(ctx,x,y,r,t,{points,wobble,seed,...o}) morph(pointsA,pointsB,k) => points. icon(ctx,name,x,y,size,{stroke,width,k,fill}): ${'check cross plus arrow up heart star bolt clock user users chat mail bell lock shield search gear home cart phone camera play music pin globe cloud file folder chart trend card gift key leaf sun drop eye code layers rocket calendar tag'}.
WORDS  text(ctx,str,x,y,{size,weight,font,color,maxW,maxH,lines,align,valign,lh,spacing,upper,italic,k,by,anim,gap,t,wave,accent,words,stroke,width,shadow,glow,bg,pad,r}) always fits: wraps at maxW, shrinks past \`lines\` lines; returns {x,y,w,h,size,top,bottom,units:[{x,y,w,s}]}. x,y = the middle of the block (align left/right: that edge). k 0..1 = how far it has come in, by: letter word line all, anim: up down fade pop blur mask type scatter spin none. color may be a list (gradient) or (i,n)=>colour. words:['now'], accent:'#f80' colours words. measure(ctx,str,o) the same without drawing. textPoints(str,{size,step,maxW,font,weight}) => [[x,y]] around 0,0, for particles that become words. counter(from,to,k,{digits,prefix,suffix}) => string with Indian commas. Any Google font by name.
MANY THINGS  particles(ctx,n,(i,r)=>({x,y,size,color,a,rot,shape:'circle|box|line|star',len}),{mode:'lighter'}) r(1), r(2)... are fixed random numbers of particle i. confetti(ctx,t-start,{n,colors,x,y,power}) stars(ctx,t,{n,h,color}) bokeh(ctx,t,{colors}) sparks(ctx,t,{x,y,n,color,up,spread,a}) rain(ctx,t,{n,slant}) snow(ctx,t,{n}) rays(ctx,t,{x,y,n,color,speed,inner}).
PLACES  place(ctx,t,kind,{time,cam,view,weather,tint,accent,ground}) => y of the ground: a whole setting in depth, moved by cam (kind: village field palace city street forest garden desert mountains sea river snow space underwater sky room office hall stage studio; time: dawn day dusk night storm; weather: rain snow dust leaves fireflies; view: another number, another piece of it). Quick and solid for a story; for a look of your own draw the place yourself. hills(ctx,y,{color,top,amp,seed,scale}) hillY(x,y,{amp,seed,scale}) its height. sun(ctx,x,y,r,{color}) moon(ctx,x,y,r) cloud(ctx,x,y,s,{color,a}) tree(ctx,x,y,h,{kind:'round|pine|palm|bare',leaf,trunk,t,seed}) y = the ground. house(ctx,x,y,w,{wall,roof,door,light}) city(ctx,y,{color,lit,h,w,seed,t}) water(ctx,y,t,{color,light}) grass(ctx,y,t,{color,n,h}) bird(ctx,x,y,s,t,{color,belly,sit,near,face}) far away two wings; sit:true sits with its feet on y, near:true flies with a body. animal(ctx,x,groundY,height,{kind:'cow|horse|dog|cat|lion|deer|elephant|goat|rabbit',pose:'stand|walk|run',t,face:1|-1,color}).
PEOPLE  person(ctx,x,groundY,height,{pose,to,k,t,face:1|-1,mood:'calm|happy|sad|talk',skin,shirt,pants,shoes,hair,style:'short|long|pony|bun|scarf|turban|cap|crown|bald',accent,dress,beard,old,scarf,tool:'spade|phone',joints}) => {hand,hand2,head} points, to put things in the hand. Poses: stand walk run sit wave point dig carry sad cheer phone think pray type hold. {pose:'sad',to:'cheer',k} goes from one to the other. joints:{la:[upper,lower],ra,ll,rl,lean,head} in degrees overrides (0 = hanging down, plus = forwards). One look object per character, the same in every scene.
THINGS  prop(ctx,kind,x,y,size,{t,color}) a finished, moving thing: ${KIT_PROPS.join(' ')}. car(ctx,x,groundY,w,{color,t,moving}). badge(ctx,iconName,x,y,size,{color,t}) an icon on a glossy tile. screenOf(c,w,h,'dashboard|chat|list|map|shop|calendar|form|player',t,f,k) a believable app screen without words, for phone() and browser().
CLOSE-UPS  face(ctx,x,y,height,{...the same look,mood:'calm|happy|sad|angry|surprised|proud|talk',look:[-1..1,-1..1],open,tears:0..1,t}) head and shoulders from the front, for emotions: height W*0.6 or more. eye(ctx,x,y,width,{color,skin,open,look,t,inside:(ctx,r)=>...}) one huge eye with something mirrored in it. hand(ctx,x,y,size,{skin,pose:'open|point|fist|hold',rot,flip,sleeve}) comes from below. crown(ctx,x,y,w).
SCREENS  phone(ctx,x,y,w,(c,w,h)=>...,{color}) browser(ctx,x,y,w,h,(c,w,h)=>...,{url,dark}) clipBox(ctx,x,y,w,h,r,(c,w,h)=>...) (x,y = top left). button(ctx,label,x,y,{size,color,press}) cursor(ctx,x,y,{size,click}) bars(ctx,x,baseY,w,h,values,{k,color,labels,ink,show:(v)=>text}) graph(ctx,x,baseY,w,h,values,{k,color}) => tip.
OWN MEDIA  photo(ctx,name,x,y,w,h,{r,fit:'cover|contain',zoom,px,py,a,rot,shadow,stroke}) a picture, or a clip that plays by itself; returns false when it isn't there. media(name) the drawable ({width,height}).
GRAPHICS CARD  ctx.drawImage(shader(\`vec4 pixel(vec2 uv, vec2 p, float t){...}\`, t, {amount:1, tint:'#ff8800'}), 0,0,W,H) GLSL ES 1.0, uniforms are declared for you; noise(vec2) fbm(vec2) hash(vec2) are there; p = middle 0,0, short side -1..1. ctx.drawImage(world('name', t, (THREE, scene, camera) => { build once; return (t) => { set positions from t } }), 0,0,W,H) a real 3D world in three.js with shadows; camera stands at z 8.

# What makes it look made by a master
- One idea per scene: a picture that TELLS it. Show the thing, the place, the person, the change; words only support. Never a title in the middle of an empty background.
- Fill the frame: background, middle and front layers, each with its own movement. The subject takes 50 to 80 % of the frame's height or width. Nothing important in the outer 6 %, in upright videos nothing in the lowest 16 %.
- Always alive: a slow camera move all the time, one main action with a beginning, a turn and an end, and small life (light, dust, leaves, breathing). In the last half second it is still moving.
- Movement has weight: things speed up and slow down (ease, spring), overlap by 0.05 to 0.15 s, overshoot a little, never all at once.
- Light and depth: choose where the light comes from; shade one side, add a shadow on the ground, a glow where light is, a gradient instead of a flat colour, a little grain or vignette.
- Words: at most 7 at a time, large (at least W/14 upright, H/14 wide), strong contrast, two weights at most, off the busy part of the picture. Text sizes never under 30.
- Colours: 3 to 5 that belong together, one of them only for what matters.
- Each frame draws in under 30 ms: at most 1500 particles and 300 shadows or gradients; build heavy lists once, outside draw.`;

/** The kit's names, for checks. */
export const KIT_NAMES = 'prog ease inOut spring wave pulse mix clamp map rnd noise times TAU beat spoken rgba blend shade isLight linear radial fill glow aurora vignette grain bloom canvas at camera layer tilt project box circle ring star line shape svg blob morph icon text measure textPoints counter particles confetti stars bokeh sparks rain snow rays hills hillY sun moon cloud tree house city water grass bird animal place steady wordsOf stage backdrop screenOf badge car prop person face eye hand crown phone browser clipBox button cursor bars graph photo media shader world'.split(' ');
