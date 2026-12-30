/*
 * The big library of text styles, next to the hand-made ones of textStyles.js: every look (how letters,
 * outline, shadow and background work together) in every palette, each with fonts, words and an animation
 * that suit it. A style is written like in textStyles.js; its id is look-palette, so it never changes.
 */

// name, main, deep (dark, reads under light text), pale (light, reads on dark), second colour
const PALETTES = [
  ['cherry', 'Cherry', '#ff2d55', '#5c0a1e', '#ffe3e9', '#ff9f0a'], ['tangerine', 'Tangerine', '#ff7a1a', '#5a2400', '#ffedd9', '#ffd60a'], ['honey', 'Honey', '#ffc21a', '#4a3200', '#fff6d6', '#ff6b35'], ['lemon', 'Lemon', '#ffe92e', '#3f3a00', '#fffce0', '#2ee6a8'],
  ['lime', 'Lime', '#b6f22e', '#24380a', '#f4ffd9', '#00c2a8'], ['mint', 'Mint', '#3df5b0', '#06382a', '#dcfff1', '#5ac8fa'], ['jade', 'Jade', '#0fbf7f', '#04301f', '#d6f9ea', '#ffd77a'], ['lagoon', 'Lagoon', '#14d6d6', '#043838', '#d9fdfd', '#7c5cff'],
  ['sky', 'Sky', '#4db8ff', '#06304e', '#e0f3ff', '#ffffff'], ['ocean', 'Ocean', '#1f6bff', '#071f52', '#dfe9ff', '#2ee6d6'], ['royal', 'Royal', '#5b3df5', '#1a0f5c', '#e8e3ff', '#ffcf4d'], ['grape', 'Grape', '#9b3dff', '#300a5c', '#f1e1ff', '#ff5ca8'],
  ['orchid', 'Orchid', '#e05cff', '#470a55', '#fbe6ff', '#6ee7ff'], ['candy', 'Candy', '#ff5cb3', '#5c0a38', '#ffe4f3', '#7afcff'], ['rose', 'Rose', '#f29cab', '#4d1a26', '#fff0f2', '#c9a27a'], ['coral', 'Coral', '#ff6f61', '#571a14', '#ffe9e6', '#ffd1a8'],
  ['sunset', 'Sunset', '#ff5e3a', '#45102e', '#ffe8d9', '#c13dff'], ['gold', 'Gold', '#e8b84a', '#3d2b05', '#fff4d2', '#fff0b8'], ['copper', 'Copper', '#c9743c', '#361a08', '#f9e6d8', '#ffd9a8'], ['forest', 'Forest', '#5e9e4a', '#14290d', '#e8f5e1', '#e9d27a'],
  ['ice', 'Ice', '#a8ecff', '#123a47', '#f0fcff', '#c7b8ff'], ['steel', 'Steel', '#8fa3b8', '#1a2430', '#eef3f8', '#4db8ff'], ['ink', 'Ink', '#3a3f4b', '#0c0e12', '#ffffff', '#ff3b5c'], ['cream', 'Cream', '#f3e3c3', '#33291a', '#fffaf0', '#d9653b'],
].map(([id, name, main, deep, pale, second]) => ({ id, name, main, deep, pale, second }));

const alpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const grad = (angle, ...colors) => ({ type: 'linear', angle, stops: colors.map((color, i) => ({ pos: i / (colors.length - 1), color })) });
const box = (mode, color, pad, radius, more = {}) => ({ background: true, bgMode: mode, bgColor: color, bgPadding: pad, bgRadius: radius, ...more });
const glow = (color, blur) => ({ shadow: true, shadowColor: color, shadowBlur: blur });
const A = (text) => text.split(' ').map((one) => { const [move, loop] = one.split('+'), [name, unit] = move.split('/'); return { in: name, ...(unit && { inUnit: unit }), ...(loop && { loop }), ...(unit === 'letter' && { inDuration: 0.9 }) }; });
const F = (text) => text.split(', ').map((one) => { const [, name, weight] = /^(.*) (\d+)$/.exec(one); return { font: name, weight: Number(weight) }; });

const HEADS = [['BIG NEWS', 'बड़ी खबर'], ['WATCH THIS', 'यह देखो'], ['NO LIMITS', 'कोई हद नहीं'], ['LET\'S GO', 'चलो चलें'], ['NEW DAY', 'नया दिन'], ['MAKE IT', 'कर दिखाओ']];
const HOOKS = [['Stop scrolling', 'ज़रा रुको'], ['3 easy steps', '3 आसान स्टेप'], ['Did you know?', 'क्या पता था?'], ['Save this one', 'सेव कर लो'], ['Try it today', 'आज ही आज़माओ'], ['Wait for the end', 'अंत तक देखो']];
const SOFT = [['Good morning', 'सुप्रभात'], ['Our story', 'हमारी कहानी'], ['Little things', 'छोटी बातें'], ['Forever', 'हमेशा'], ['Slow down', 'थोड़ा ठहरो'], ['Golden hour', 'सुनहरी शाम']];
const SALES = [['50% OFF', '50% छूट'], ['SALE', 'सेल'], ['ONLY ₹499', 'सिर्फ ₹499'], ['BUY 1 GET 1', '1 पर 1 मुफ़्त'], ['LAST DAY', 'आखिरी दिन'], ['NEW IN', 'नया आया']];
const INFO = [['Breaking news', 'ताज़ा खबर'], ['Live from Delhi', 'दिल्ली से लाइव'], ['Chapter two', 'दूसरा भाग'], ['Riya Sharma', 'रिया शर्मा'], ['Fact 01', 'तथ्य 01'], ['Up next', 'आगे देखें']];
const HINDI = [['Namaste', 'नमस्ते'], ['Congratulations', 'बहुत बधाई'], ['Welcome', 'स्वागत है'], ['Good night', 'शुभ रात्रि'], ['My village', 'मेरा गाँव'], ['Mother\'s love', 'माँ का प्यार']];
const FEST = [['Happy Holi', 'शुभ होली'], ['Happy New Year', 'नया साल मुबारक'], ['Eid Mubarak', 'ईद मुबारक'], ['Happy Birthday', 'जन्मदिन मुबारक'], ['Happy Navratri', 'शुभ नवरात्रि'], ['Merry Christmas', 'क्रिसमस मुबारक']];

const BOLD = F('Montserrat 900, Anton 400, Archivo Black 400, Bebas Neue 400'), ROUND = F('Poppins 800, Fredoka 700, Nunito 900, Outfit 800'), CLEAN = F('Inter 700, Plus Jakarta Sans 800, Inter Tight 700, Poppins 600');
const FUN = F('Luckiest Guy 400, Bangers 400, Fredoka 700'), SERIF = F('Playfair Display 700, DM Serif Display 400'), HAND = F('Great Vibes 400, Dancing Script 700, Allura 400, Alex Brush 400'), TALL = F('Oswald 700, Anton 400, Bebas Neue 400');
const DEVA = F('Anek Devanagari 800, Khand 700, Mukta 700, Hind 700');

// [id, name, category, words, fonts, size, animations, look(palette), more]
const LOOKS = [
  ['solid', 'headline', 'Bold titles', HEADS, BOLD, 130, 'pop slideUp bounce wordPop/word splitUpDown/letter', (c) => ({ color: c.main })],
  ['duo', 'two-tone', 'Bold titles', HEADS, BOLD, 130, 'wordBounce/word slideLeft lineSlide/line pop', (c) => ({ color: c.pale, shadow: true, shadowColor: c.main, shadowBlur: 0 })],
  ['block3d', 'block shadow', 'Bold titles', HEADS, BOLD, 130, 'bounce slideDown wordPop/word', (c) => ({ color: c.main, strokeColor: c.deep, strokeWidth: 3, shadow: true, shadowColor: c.deep, shadowBlur: 0 })],
  ['heavy', 'heavy shadow', 'Bold titles', HEADS, BOLD, 130, 'blur fade wordRise/word', (c) => ({ color: '#ffffff', ...glow(c.deep, 26), strokeColor: c.main, strokeWidth: 2 })],
  ['tall', 'tall caps', 'Bold titles', HEADS, TALL, 150, 'letters/letter splitUpDown/letter slideUp', (c) => ({ color: c.pale, uppercase: true, letterSpacing: 6 })],
  ['line', 'outline', 'Outline & sticker', HEADS, BOLD, 130, 'pop wordPop/word slideRight', (c) => ({ color: c.main, strokeColor: '#000000', strokeWidth: 7 })],
  ['hollow', 'hollow', 'Outline & sticker', HEADS, BOLD, 130, 'fade letters/letter blur', (c) => ({ color: 'rgba(0,0,0,0.001)', strokeColor: c.main, strokeWidth: 4 })],
  ['sticker', 'sticker', 'Outline & sticker', HOOKS, ROUND, 100, 'pop+swing bounce rotate wordBounce/word', (c) => ({ color: c.main, strokeColor: '#ffffff', strokeWidth: 12, ...glow('rgba(0,0,0,0.45)', 10) })],
  ['cutout', 'dark sticker', 'Outline & sticker', HOOKS, ROUND, 100, 'bounce pop wordPop/word+float', (c) => ({ color: c.pale, strokeColor: c.deep, strokeWidth: 13 })],
  ['tint', 'tinted outline', 'Outline & sticker', HOOKS, BOLD, 110, 'slideUp wordRise/word', (c) => ({ color: '#ffffff', strokeColor: c.main, strokeWidth: 8 })],
  ['fade2', 'gradient', 'Gradient', HEADS, ROUND, 120, 'slideUp blur wordRise/word pop', (c) => ({ color: grad(90, c.main, c.second) })],
  ['fadeDown', 'top-lit gradient', 'Gradient', HEADS, BOLD, 130, 'fade slideDown splitUpDown/word', (c) => ({ color: grad(180, c.pale, c.main) })],
  ['fadeEdge', 'gradient with outline', 'Gradient', HEADS, BOLD, 130, 'pop bounce wordPop/word', (c) => ({ color: grad(180, c.second, c.main), strokeColor: c.deep, strokeWidth: 6 })],
  ['metal', 'metal', 'Gradient', HEADS, SERIF, 120, 'blur boxReveal/line softBlur/word', (c) => ({ color: grad(180, '#ffffff', c.main, c.deep, c.pale), ...glow('rgba(0,0,0,0.6)', 12) })],
  ['tri', 'three-colour', 'Gradient', HOOKS, CLEAN, 100, 'wordRise/word softBlur/word letters/letter', (c) => ({ color: grad(110, c.second, c.main, c.pale) })],
  ['neon', 'neon', 'Neon & glow', HEADS, ROUND, 120, 'fade+flicker blur+flicker softBlur/letter', (c) => ({ color: c.pale, ...glow(c.main, 42) })],
  ['tube', 'neon tube', 'Neon & glow', SOFT, HAND, 140, 'typewriter/letter fade+flicker blur', (c) => ({ color: '#ffffff', strokeColor: c.main, strokeWidth: 3, ...glow(c.main, 36) })],
  ['aura', 'aura', 'Neon & glow', SOFT, CLEAN, 100, 'softBlur/word+pulse fade+float blur', (c) => ({ color: c.main, ...glow(c.second, 48) })],
  ['pill', 'pill', 'Boxes & pills', HOOKS, CLEAN, 60, 'pop slideUp slideLeft bounce', (c) => ({ color: c.deep, ...box('block', c.main, 18, 999) })],
  ['pillDark', 'dark pill', 'Boxes & pills', HOOKS, CLEAN, 60, 'slideUp fade pop', (c) => ({ color: c.main, ...box('block', c.deep, 18, 999) })],
  ['pillFade', 'gradient pill', 'Boxes & pills', HOOKS, ROUND, 62, 'pop+pulse slideRight bounce', (c) => ({ color: '#ffffff', ...glow('rgba(0,0,0,0.35)', 6), ...box('block', grad(90, c.main, c.second), 20, 999) })],
  ['card', 'card', 'Boxes & pills', HOOKS, CLEAN, 62, 'slideUp boxReveal/line fade', (c) => ({ color: c.deep, ...box('fit', c.pale, 22, 16, { bgAnim: 'grow' }) })],
  ['cardDark', 'dark card', 'Boxes & pills', HOOKS, CLEAN, 62, 'wordRise/word fade slideLeft', (c) => ({ color: c.pale, ...box('fit', alpha(c.deep, 0.92), 22, 16, { bgAnim: 'fade' }) })],
  ['glass', 'glass', 'Boxes & pills', SOFT, CLEAN, 62, 'blur softBlur/word fade', (c) => ({ color: '#ffffff', ...box('block', alpha(c.main, 0.28), 24, 22) })],
  ['words', 'word boxes', 'Boxes & pills', HOOKS, ROUND, 60, 'wordPop/word wordBounce/word wordRise/word', (c) => ({ color: c.deep, ...box('words', c.main, 14, 10, { bgGap: 10, bgAnim: 'pop' }) })],
  ['tiles', 'dark word tiles', 'Boxes & pills', HOOKS, BOLD, 62, 'wordPop/word splitUpDown/word', (c) => ({ color: c.main, ...box('words', c.deep, 14, 2, { bgGap: 8, bgAnim: 'follow' }) })],
  ['marker', 'marker', 'Marker & highlight', HOOKS, CLEAN, 72, 'fade wordRise/word slideLeft', (c) => ({ color: '#ffffff', ...glow('rgba(0,0,0,0.5)', 8), ...box('underline', alpha(c.main, 0.85), 14, 3, { bgAnim: 'grow' }) })],
  ['sweep', 'highlighter', 'Marker & highlight', HOOKS, CLEAN, 70, 'highlight/word highlight/line', (c) => ({ color: c.deep, ...box('bars', c.main, 12, 3, { bgGap: 8, bgAnim: 'grow' }) })],
  ['bars', 'line bars', 'Marker & highlight', HOOKS, BOLD, 64, 'lineSlide/line slideRight boxReveal/line', (c) => ({ color: '#ffffff', ...box('bars', c.deep, 16, 0, { bgGap: 6, bgAnim: 'grow' }) })],
  ['serif', 'serif', 'Elegant', SOFT, SERIF, 110, 'blur fade wordRise/word softBlur/word', (c) => ({ color: c.pale, ...glow(alpha(c.deep, 0.8), 14) })],
  ['serifItalic', 'italic serif', 'Elegant', SOFT, F('Playfair Display 700, Playfair Display 500'), 112, 'softBlur/letter fade slideUp', (c) => ({ color: c.main, italic: true })],
  ['airy', 'airy caps', 'Elegant', SOFT, F('Outfit 400, Inter 400, Plus Jakarta Sans 500'), 62, 'letters/letter softBlur/letter fade', (c) => ({ color: c.pale, uppercase: true, letterSpacing: 18 })],
  ['script', 'handwriting', 'Handwritten', SOFT, HAND, 150, 'typewriter/letter fade blur', (c) => ({ color: c.pale, ...glow(alpha(c.deep, 0.85), 12) })],
  ['scriptInk', 'coloured script', 'Handwritten', SOFT, HAND, 150, 'fade+float softBlur/word typewriter/letter', (c) => ({ color: c.main, strokeColor: '#ffffff', strokeWidth: 5 })],
  ['comic', 'comic', 'Retro & comic', HEADS, FUN, 130, 'bounce+shake pop+swing rotate wordBounce/word', (c) => ({ color: c.main, strokeColor: '#000000', strokeWidth: 8, shadow: true, shadowColor: c.second, shadowBlur: 0 })],
  ['arcade', 'arcade', 'Retro & comic', HEADS, FUN, 126, 'typewriter/letter wordPop/word+wave', (c) => ({ color: grad(180, c.pale, c.second), strokeColor: c.deep, strokeWidth: 9 })],
  ['poster', 'old poster', 'Retro & comic', HEADS, F('Alfa Slab One 400, Bebas Neue 400, DM Serif Display 400'), 126, 'slideDown fade splitUpDown/word', (c) => ({ color: '#f7ecd3', strokeColor: c.main, strokeWidth: 3, shadow: true, shadowColor: c.deep, shadowBlur: 0 })],
  ['news', 'news bar', 'News & info', INFO, TALL, 74, 'lineSlide/line slideRight boxReveal/line', (c) => ({ color: '#ffffff', ...box('bars', c.main, 16, 2, { bgGap: 6, bgAnim: 'grow' }), ...glow('rgba(0,0,0,0.4)', 4) })],
  ['label', 'label', 'News & info', INFO, CLEAN, 50, 'slideRight typewriter/letter fade', (c) => ({ color: c.deep, uppercase: true, letterSpacing: 4, ...box('block', c.pale, 14, 4) })],
  ['price', 'price tag', 'Sale & price', SALES, BOLD, 110, 'pop+pulse bounce+swing rotate', (c) => ({ color: c.pale, ...box('block', c.main, 26, 18), strokeColor: c.deep, strokeWidth: 4 })],
  ['burst', 'sale burst', 'Sale & price', SALES, FUN, 140, 'bounce+pulse pop+shake wordPop/word', (c) => ({ color: c.second === '#ffffff' ? c.pale : c.second, strokeColor: c.main, strokeWidth: 12, ...glow('rgba(0,0,0,0.6)', 14) })],
  ['hindi', 'हिंदी', 'Hindi', HINDI, DEVA, 110, 'wordPop/word wordRise/word softBlur/word pop', (c) => ({ color: c.main, strokeColor: '#ffffff', strokeWidth: 7, ...glow('rgba(0,0,0,0.5)', 8) }), { hindi: true }],
  ['hindiBox', 'हिंदी पट्टी', 'Hindi', HINDI, DEVA, 80, 'lineSlide/line wordRise/word slideUp', (c) => ({ color: c.pale, ...box('fit', c.deep, 20, 12, { bgAnim: 'grow' }) }), { hindi: true }],
  ['festive', 'festive', 'Festivals', FEST, F('Fredoka 700, Playfair Display 700, Luckiest Guy 400'), 110, 'bounce+float softBlur/word pop+pulse wordBounce/word', (c) => ({ color: grad(180, c.pale, c.main), strokeColor: c.deep, strokeWidth: 5, ...glow(c.second, 30) }), { hiFont: 'Anek Devanagari' }],
];

const HI_FOR = { Anton: 'Khand', 'Bebas Neue': 'Khand', Oswald: 'Khand', 'Luckiest Guy': 'Anek Devanagari', Bangers: 'Anek Devanagari', 'Archivo Black': 'Anek Devanagari', 'Alfa Slab One': 'Anek Devanagari' };

export const MORE_STYLE_CATEGORIES = ['Bold titles', 'Outline & sticker', 'Gradient', 'Boxes & pills', 'Marker & highlight', 'Handwritten', 'Retro & comic', 'News & info', 'Sale & price', 'Festivals'];

export const MORE_TEXT_STYLES = LOOKS.flatMap(([id, look, category, words, fonts, size, moves, paint, more = {}], row) => {
  const anims = A(moves);
  return PALETTES.map((c, i) => {
    const n = i + row, [en, hi] = words[n % words.length], font = fonts[i % fonts.length], anim = anims[Math.floor(i / fonts.length + i) % anims.length], hiFont = more.hiFont || HI_FOR[font.font];
    return {
      id: `${id}-${c.id}`, name: `${c.name} ${look}`, category, text: more.hindi ? hi : en, sampleEn: en, sampleHi: hi,
      style: { ...font, size, ...paint(c), ...(hiFont && { hiFont }), anim: { ...anim } },
    };
  });
});
