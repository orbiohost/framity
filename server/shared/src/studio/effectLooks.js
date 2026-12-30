/*
 * The big effects library: ready-made looks. A look is one or more layer effects (layerCatalog.js)
 * with their settings, and expressions on the ones that move. Putting it on a clip leaves ordinary
 * effects there, so every setting stays open for changes. The id is `family-name` and never changes
 * (favourites and assistants use it).
 *
 *   { id, name, cat, about, effects: [{ type, params, expr, points }] }
 *   expr: { setting: expression }      points: { setting: [0..1, 0..1] } places in the frame
 */
const e = (type, params = {}, expr, points) => ({ type, params, ...(expr && { expr }), ...(points && { points }) });
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rows = (text) => text.trim().split('\n').map((line) => line.split('|').map((x) => x.trim()));
const N = (text) => (text ? text.split(/\s+/).map(Number) : []);
const ramp = (...colors) => ({ type: 'linear', angle: 90, center: [0.5, 0.5], stops: colors.map((color, i) => ({ pos: i / (colors.length - 1), color })) });
const mid = { center: [0.5, 0.5] };

export const EFFECT_LOOKS = [];
/** family: the start of the ids. list: [name, effects] or [name, effects, about]. */
const add = (family, cat, about, list) => {
  for (const [name, effects, more] of list) EFFECT_LOOKS.push({ id: `${family}-${slug(name)}`, name, cat, about: more ? `${more}, ${about}` : about, effects });
};

/* ---- colour ---------------------------------------------------------------------------------- */

add('duo', 'Duotone', 'the picture in two colours, dark parts one and light parts the other', rows(`
Midnight gold|#0d1b3e #ffd98a
Plum peach|#3c1053 #ffb88c
Deep sea mint|#03263b #8ff7d0
Ruby cream|#5c0520 #ffeedb
Forest lemon|#0b2e13 #f6ff8f
Ink coral|#141a2b #ff7f6b
Violet lime|#33007a #ccff4d
Navy pink|#0a1a5c #ff9ad5
Coffee milk|#2b160a #f8ead3
Teal orange|#003d47 #ff9d4d
Aubergine sky|#2d0a31 #93d8ff
Cobalt sand|#0b2fa8 #f7dfae
Wine rose|#3f0a1f #ff9fb2
Black acid|#0a0a0a #d4ff00
Black red|#080303 #ff3b30
Black cyan|#02080b #4df3ff
Black magenta|#0a0209 #ff4fe0
Blue yellow|#1536f1 #fff04a
Red sky|#c1121f #cdeeff
Green pink|#006b4f #ffc2e2
Purple orange|#5a189a #ffa23a
Indigo aqua|#240046 #5ef2e4
Rust ice|#7a2e0e #d5f5ff
Olive blush|#3a3d10 #ffd4c4
Slate butter|#25303b #ffedb0
Mocha mint|#36241c #bdf5d6
Royal lilac|#1b1a7d #e3c6ff
Emerald gold|#00392b #ffcb3d
Maroon aqua|#54041c #7ff0ea
Petrol peach|#0a2e36 #ffc9a3
Cherry lemon|#a4002f #fff3a1
Grape lime|#48105e #c4ff7a
Storm lavender|#1d2433 #cfc4ff
Bronze cream|#4d2f0c #fff5dd
Denim blossom|#183a63 #ffc6dd
Jungle mango|#06351f #ffb02e
Sunken pearl|#0e2f3f #f3f0e6
Brick turquoise|#7d2316 #86f0df
Night neon|#12002e #00ffa8
Rose smoke|#4a2b35 #f7d9dd
`).map(([name, c]) => [name, [e('gradientMap', { ramp: ramp(...c.split(' ')) })]]));

add('tri', 'Colour maps', 'three or more colours laid over dark, middle and light parts', rows(`
Sunset map|#1a0b3b #d8375f #ffd57a
Ocean map|#021526 #0f78a8 #c8fff4
Lava map|#120000 #d62300 #ffe45e
Aurora map|#0b0830 #16b98a #e5ffb0
Candy map|#4a1fb8 #ff5cc8 #fff0a6
Desert map|#33160d #c76a2c #ffe9c0
Vaporwave|#2a0a5e #ff48c4 #2bf0ff
Cyberpunk|#0b0221 #ff2a6d #05d9e8
Peacock|#04172b #00897b #ffd166
Autumn map|#1e0f0a #a63c06 #f6c667
Berry ice|#1c0b2b #8e2f8a #d6f3ff
Matrix map|#000500 #0b7a2a #b4ffb0
Thermal soft|#0a0a50 #c2185b #ffee58
Rose gold|#2a1216 #c67b7b #ffe8d6
Arctic map|#0b1b33 #5fa8d3 #ffffff
Tropic map|#063b3a #ff7f50 #fff3b0
Royal map|#12063d #7b2ff7 #ffd700
Moss map|#10160b #6b8e23 #f2f5d0
Flamingo|#3a0ca3 #f72585 #ffd6e8
Copper map|#1a0d08 #b5651d #ffe0b8
Blueberry|#0a0f3d #4361ee #e0f0ff
Watermelon|#0b3d20 #ff4d6d #ffe5ec
Nebula|#050014 #5b2a9d #ff8fd2 #fff5d1
Rainbow soft|#3a1c71 #d76d77 #ffaf7b #fff7c2
Prism map|#1b1464 #ed1e79 #ffcc00 #ffffff
Toxic|#0c1400 #6cbf00 #f0ff00 #ffffff
Deep space|#000000 #1a2a6c #b21f1f #fdbb2d
Mermaid|#0f0c29 #0f9b8e #a8ff78 #f7ffe0
Inferno|#000004 #781c6d #ed6925 #fcffa4
Plasma|#0d0887 #9c179e #ed7953 #f0f921
Ice fire|#00c6ff #0a1a3a #ff3d00 #ffe57f
Pastel map|#7f7fd5 #f5a3c7 #ffe6b3 #ffffff
`).map(([name, c]) => [name, [e('gradientMap', { ramp: ramp(...c.split(' ')) })]]));

// exposure contrast saturation temperature tint faded vignette | shadows RGB | highlights RGB | grain halation
add('film', 'Film & cinema', 'a film colour grade', rows(`
Kodak morning|0.15 8 104 12 2 6 -0.4|2 0 -4|6 2 -8|14 20
Fuji green|0.05 6 96 -4 -12 5 -0.3|-4 6 2|4 6 -2|14 12
Portrait 400|0.2 -4 94 8 4 10 -0.2|4 0 4|8 3 -4|10 18
Tungsten night|-0.1 14 92 -26 6 4 -1|-8 0 16|10 4 -10|18 45
Bleach street|0 34 48 -4 0 0 -1|0 0 4|2 2 0|22 10
Teal blockbuster|0 20 112 0 0 2 -1|-14 4 14|16 4 -14|8 14
Golden hour|0.25 6 118 30 4 6 -0.5|4 -2 -8|14 8 -14|8 30
Cold case|-0.15 18 62 -24 -4 6 -1.4|-6 0 10|-4 2 6|16 6
Western dust|0.1 12 82 28 2 16 -1.2|10 2 -8|10 6 -16|26 16
Seventies album|0.1 -8 88 20 8 28 -0.8|12 0 6|10 6 -12|24 26
Eighties flash|0.3 16 124 4 14 10 -0.6|6 -4 12|6 0 4|16 34
Nineties tape|0.05 -6 86 -6 8 22 -0.3|4 -2 10|2 4 0|30 20
Polaroid soft|0.2 -10 84 10 6 30 -0.9|4 4 14|12 8 -10|12 22
Expired roll|0.1 4 100 6 26 24 -0.8|14 -6 12|4 10 -12|34 30
Cross processed|0.05 30 128 -6 -10 0 -0.7|-16 2 18|14 12 -22|14 14
Noir classic|0 38 0 0 0 0 -1.8|0 0 0|0 0 0|26 18
Silver screen|0.15 14 0 0 0 10 -0.8|0 0 0|0 0 0|14 40
Sepia diary|0.05 6 0 0 0 14 -1.2|18 6 -14|16 8 -12|20 14
Selenium print|0 20 0 0 0 8 -0.9|-4 -4 10|8 2 -2|14 10
Cyan print|0 16 0 0 0 10 -0.8|-18 4 16|-6 4 8|14 8
Moonlit blue|-0.35 16 58 -40 4 4 -1.6|-10 0 22|-6 0 10|14 20
Sci-fi steel|-0.05 22 70 -16 -8 0 -1|-10 4 10|0 4 6|8 24
Desert planet|0.1 16 92 38 -2 8 -1.1|12 2 -14|16 8 -18|12 16
Toxic city|0 20 96 8 -30 4 -1.1|-6 12 -4|8 14 -12|14 20
Romance pink|0.25 -8 98 6 22 16 -0.4|8 -2 10|12 2 4|6 36
Winter milk|0.35 -14 62 -14 2 22 0|-2 2 10|4 6 8|6 14
Autumn walk|0.05 12 116 24 6 6 -0.8|8 -2 -8|14 6 -14|12 16
Spring air|0.3 -4 112 -2 -6 10 0|-2 6 4|6 8 0|4 12
Summer pool|0.25 10 128 -8 -4 4 -0.2|-8 4 12|8 6 -4|6 16
Rainy city|-0.1 14 72 -14 -2 10 -0.9|-6 2 12|2 4 6|16 34
Neon street|-0.1 26 138 -10 20 0 -1.2|-4 -8 20|10 -4 8|10 60
Diner light|0.05 14 112 16 -8 6 -0.9|-4 6 2|16 8 -12|16 30
Wedding white|0.4 -6 88 6 4 12 0.2|2 2 4|8 6 0|2 20
Food magazine|0.2 18 126 12 4 0 -0.3|2 0 -4|8 4 -6|0 8
Product clean|0.25 14 106 -2 0 0 0|0 0 2|2 2 2|0 4
Travel poster|0.15 22 138 6 2 2 -0.4|-6 2 8|12 6 -10|4 10
Cinema matte|0 -12 78 2 0 26 -0.8|0 2 8|6 4 -4|12 14
Dark drama|-0.4 30 72 -4 2 0 -2.2|-4 0 6|8 2 -4|14 12
Horror green|-0.3 24 54 -8 -22 2 -2|-8 8 0|0 8 -4|26 8
Candle light|-0.1 10 96 44 6 6 -1.8|10 0 -10|18 6 -20|12 50
Emerald thriller|-0.15 22 84 -8 -16 2 -1.4|-10 8 6|6 8 -6|12 14
Lilac dream|0.2 -10 92 -6 24 20 -0.3|10 -4 18|6 2 10|6 40
Chocolate|0.05 14 58 22 6 12 -1|14 4 -8|10 6 -8|14 12
Matte olive|0.05 -4 72 8 -12 22 -0.7|2 6 -4|8 8 -8|14 10
Crisp news|0.1 16 102 0 0 0 0|0 0 0|0 0 0|0 0
Bollywood colour|0.2 20 146 16 8 0 -0.4|4 -4 6|14 4 -8|4 22
Monsoon green|0 10 112 -8 -14 8 -0.6|-6 8 4|4 8 -2|8 12
Royal palace|0.05 18 116 22 6 2 -1.1|8 -4 4|18 8 -16|8 26
`).map(([name, main, lo, hi, tex]) => {
  const [exposure, contrast, saturation, temperature, tint, faded, vignette] = N(main), [sR, sG, sB] = N(lo), [hR, hG, hB] = N(hi), [grain, halation] = N(tex);
  return [name, [
    e('lumetri', { exposure, contrast, saturation, temperature, tint, faded, vignette }),
    ...([sR, sG, sB, hR, hG, hB].some(Boolean) ? [e('colorBalance', { sR: sR * 2, sG: sG * 2, sB: sB * 2, hR: hR * 1.6, hG: hG * 1.6, hB: hB * 1.6, preserve: 1 })] : []),
    ...(grain || halation ? [e('filmLook', { stock: 0, strength: 25, halation, size: 14, grain })] : []),
  ]];
}));

add('pop', 'Colour play', 'changes what the colours do', [
  ['Colour cycle', [e('hueSaturation', { saturation: 20 }, { hue: 'time * 60' })]],
  ['Fast colour cycle', [e('hueSaturation', { saturation: 40 }, { hue: 'time * 260' })]],
  ['Colour swing', [e('hueSaturation', { saturation: 10 }, { hue: 'Math.sin(time * 2) * 40' })]],
  ['Rainbow by light', [e('colorama', { palette: 0, cycles: 1, speed: 0.15, blend: 35 })]],
  ['Fire by light', [e('colorama', { palette: 1, cycles: 1, blend: 10 })]],
  ['Ocean by light', [e('colorama', { palette: 2, cycles: 1, blend: 10 })]],
  ['Rainbow waves', [e('colorama', { palette: 0, cycles: 4, speed: 0.4, blend: 20 })]],
  ['Fire waves', [e('colorama', { palette: 1, cycles: 5, speed: 0.5, blend: 0 })]],
  ['Ocean waves', [e('colorama', { palette: 2, cycles: 5, speed: 0.4, blend: 0 })]],
  ['Neon bands', [e('colorama', { palette: 3, cycles: 6, speed: 0.3, c1: '#0b0033', c2: '#ff2bd6', c3: '#22e1ff', c4: '#ffffff' })]],
  ['Gold bands', [e('colorama', { palette: 3, cycles: 4, speed: 0.2, c1: '#1c0f00', c2: '#a86b10', c3: '#ffd766', c4: '#fffbe2' })]],
  ['Candy bands', [e('colorama', { palette: 3, cycles: 3, speed: 0.3, c1: '#ff7eb6', c2: '#ffe66d', c3: '#7afcff', c4: '#ffffff' })]],
  ['Negative', [e('invert')]],
  ['Negative blue', [e('invert'), e('tint', { black: '#001233', white: '#9fe7ff', amount: 75 })]],
  ['Solarized', [e('curves', { curve: { m: [[0, 0], [0.25, 0.85], [0.5, 0.2], [0.75, 0.9], [1, 0.1]], r: [[0, 0], [1, 1]], g: [[0, 0], [1, 1]], b: [[0, 0], [1, 1]] } })]],
  ['Acid colours', [e('curves', { curve: { m: [[0, 0], [1, 1]], r: [[0, 0.1], [0.4, 0.9], [1, 0.5]], g: [[0, 0], [0.5, 0.35], [1, 1]], b: [[0, 0.5], [0.5, 0.2], [1, 0.9]] } }), e('vibrance', { vibrance: 60 })]],
  ['Swapped red and blue', [e('shiftChannels', { r: 2, g: 1, b: 0 })]],
  ['Swapped green and red', [e('shiftChannels', { r: 1, g: 0, b: 2 })]],
  ['Swapped blue and green', [e('shiftChannels', { r: 0, g: 2, b: 1 })]],
  ['Infrared trees', [e('channelMixer', { rr: 20, rg: 180, rb: -90, gr: 20, gg: 40, gb: 40, br: 10, bg: 10, bb: 90 }), e('vibrance', { vibrance: 20 })]],
  ['Posters in four colours', [e('posterize', { levels: 3 }), e('vibrance', { vibrance: 60 })]],
  ['Posters in many colours', [e('bilateralBlur', { radius: 14, threshold: 24 }), e('posterize', { levels: 6 }), e('vibrance', { vibrance: 45 })]],
  ['Black and white cut', [e('threshold', { level: 118 })]],
  ['Red and white cut', [e('threshold', { level: 118 }), e('tint', { black: '#c1121f', white: '#ffffff' })]],
  ['Blue and cream cut', [e('threshold', { level: 118 }), e('tint', { black: '#1d3fbb', white: '#fdf3d8' })]],
  ['Breathing colour', [e('hueSaturation', {}, { saturation: 'Math.sin(time * 1.6) * 60 - 20' })]],
  ['Colour comes and goes', [e('hueSaturation', {}, { saturation: 'Math.sin(time * 0.8) > 0 ? 25 : -100' })]],
  ['Rainbow film', [e('oilSlick', { amount: 55 })]],
  ['Rainbow film, bright', [e('oilSlick', { amount: 60, mode: 1, bands: 1.4, size: 520 })]],
  ['Holographic foil', [e('oilSlick', { amount: 85, mode: 2, bands: 5, size: 180, speed: 1.2 })]],
  ['Oil on water', [e('oilSlick', { amount: 80, bands: 7, size: 420, speed: 0.4 }), e('turbulentDisplace', { amount: 18, size: 180 }, { evolution: 'time * 40' })]],
  ['Pearl shine', [e('oilSlick', { amount: 28, mode: 1, bands: 0.8, size: 900 }), e('lumetri', { exposure: 0.1, faded: 14, saturation: 80 })]],
]);

/* ---- print and drawing ----------------------------------------------------------------------- */

const INKS = rows(`
Black|#15151a #f6f1e6
Blue|#1b3fae #f3f4ee
Red|#b3202a #fbf1e4
Green|#125c3c #f1f3e2
Sepia|#5a3417 #f3e4c6
Chalk|#f3f3ee #22312b
Night|#e9f0ff #101a38
Rose|#a83a68 #fff0f0
Violet|#4b2a9b #f4effc
Golden|#ffd76a #1b1405
Orange|#e2571e #fff4df
Neon|#39ffb6 #0b0716
`).map(([name, c]) => [name, ...c.split(' ')]);

add('hatch', 'Pen & ink', 'drawn in crossed pen lines', INKS.map(([n, ink, paper], i) => [`${n} pen lines`, [e('crossHatch', { ink, paper, size: [9, 7, 12, 8, 10, 13, 9, 7, 11, 8, 15, 10][i], angle: 42 + ((i * 23) % 70), rough: [2, 1, 5, 2, 7, 6, 1, 3, 0, 2, 4, 0][i] })]]));
add('hatch', 'Pen & ink', 'pen lines that keep the colours', [
  ['Coloured pencils', [e('crossHatch', { size: 7, tint: 85, rough: 5, paper: '#fbf7ee' })]],
  ['Coloured pencils, bold', [e('crossHatch', { size: 13, tint: 100, rough: 8, paper: '#ffffff', angle: 70 }), e('vibrance', { vibrance: 50 })]],
  ['Pen over the photo', [e('crossHatch', { size: 9, blend: 55 })]],
  ['Moving sketch', [e('crossHatch', { size: 10, rough: 6, tint: 30 }, { angle: 'Math.floor(time * 6) * 37 % 90' })]],
]);
add('engrave', 'Pen & ink', 'engraved like on a banknote', INKS.map(([n, ink, paper], i) => [`${n} engraving`, [e('engraving', { ink, paper, size: [9, 7, 11, 9, 8, 14, 10, 7, 12, 8, 16, 10][i], angle: [0, 30, 90, 0, 12, 45, 60, 0, 135, 8, 20, 90][i], wave: [14, 0, 24, 30, 6, 10, 0, 40, 18, 12, 0, 26][i], relief: [30, 60, 0, 45, 25, 80, 110, 10, 40, 70, 150, 90][i] })]]));
add('stipple', 'Pen & ink', 'made of thousands of small dots', INKS.slice(0, 10).map(([n, ink, paper], i) => [`${n} dots`, [e('stipple', { ink, paper, size: [5, 7, 10, 6, 5, 8, 6, 12, 7, 5][i] })]]));
add('stipple', 'Pen & ink', 'made of small dots', [
  ['Paint dots', [e('stipple', { size: 14, tint: 100, paper: '#fffaf0' }), e('vibrance', { vibrance: 40 })]],
  ['Dancing dots', [e('stipple', { size: 8 }, { seed: 'Math.floor(time * 8)' })]],
]);
add('blue', 'Pen & ink', 'a technical drawing with a grid', rows(`
Blueprint|#e8f4ff #123c7c 1.6 54
Whiteprint|#1c4fa3 #f4f8ff 1.6 54
Blackboard|#f4f4ea #1f2d27 2.6 0
Green screen plan|#7dffb0 #04140c 1.4 40
Copper plan|#ffcfa0 #3b1c0c 1.8 70
Pencil on paper|#3a3a40 #f7f4ec 1.3 0
Graph paper|#22262e #f3f8f1 1.8 30
Neon outline|#ff48e0 #0b0218 2.2 0
Cyan outline|#38f0ff #03101c 2.4 90
Gold outline|#ffd76a #120c02 2 0
`).map(([name, c]) => { const [line1, paper, width, grid] = c.split(' '); return [name, [e('blueprint', { line1, paper, width: +width, grid: +grid, shade: +grid ? 18 : 6 })]]; }));
add('contour', 'Pen & ink', 'height lines that follow light and dark', rows(`
White map lines|#ffffff 12 1.4 55
Gold map lines|#ffd15c 14 1.6 75
Neon map lines|#39ffd0 10 2.2 88
Pink map lines|#ff5cc8 18 1.2 80
Topographic dark|#c8f5a8 24 0.9 92
Red map lines|#ff3b30 8 3 70
Blue map lines|#4db8ff 16 1.4 85
Black map lines|#0a0a0a 14 1.8 0
Dense lines|#ffffff 40 0.7 80
Wide lines|#ffb02e 5 5 60
`).map(([name, c]) => { const [color, levels, width, dark] = c.split(' '); return [name, [e('contourLines', { color, levels: +levels, width: +width, dark: +dark })]]; }));

add('riso', 'Print', 'printed in two inks that do not quite meet', rows(`
Riso pink and blue|#ff48b0 #0078bf #f6f0e1 6
Riso red and teal|#f15060 #00838a #f7f2e6 8
Riso orange and green|#ff6c2f #00a95c #fbf5e4 7
Riso yellow and purple|#ffe800 #765ba7 #ffffff 10
Riso coral and navy|#ff665e #1d2a6b #f5ede0 5
Riso mint and red|#3bceac #ee4266 #fffaf0 9
Riso violet and gold|#9d7ad2 #bb8b41 #f8f3e8 6
Riso aqua and pink|#5ec8e5 #ff48b0 #ffffff 14
Riso black and red|#2b2b2b #e63946 #f1e9d8 5
Riso forest and peach|#407060 #ff8e91 #fbf3e6 8
Riso sun and sky|#ffb511 #3255a4 #fffdf5 7
Riso grass and berry|#67b346 #914e72 #f7f3ea 11
`).map(([name, c], i) => { const [ink1, ink2, paper, shift] = c.split(' '); return [name, [e('risograph', { ink1, ink2, paper, shift: +shift, size: 4 + (i % 4) * 2, grain: 30 + ((i * 17) % 50) })]]; }));
add('dots', 'Print', 'printed with a dot screen', [
  ['Newspaper', [e('halftone', { size: 7, angle: 45 }), e('tint', { black: '#26231f', white: '#ece5d5' })]],
  ['Big newspaper dots', [e('halftone', { size: 18, angle: 30 }), e('tint', { black: '#1c1c1c', white: '#f4eee0' })]],
  ['Comic print', [e('cartoon', { levels: 5, edges: 80, width: 2 }), e('halftone', { size: 9, kind: 1, blend: 45 }), e('vibrance', { vibrance: 40 })]],
  ['Colour magazine', [e('halftone', { size: 6, kind: 1 })]],
  ['Pop art blue', [e('halftone', { size: 14, angle: 20 }), e('tint', { black: '#0a2fd6', white: '#ffe94a' })]],
  ['Pop art pink', [e('halftone', { size: 14, angle: 60 }), e('tint', { black: '#e6007e', white: '#d9fff5' })]],
  ['Pop art red', [e('halftone', { size: 20, angle: 45 }), e('tint', { black: '#d90429', white: '#fff3b0' })]],
  ['Mint print', [e('halftone', { size: 10, angle: 15 }), e('tint', { black: '#0b4f3a', white: '#c7ffe4' })]],
  ['Night print', [e('halftone', { size: 11, angle: 75 }), e('invert'), e('tint', { black: '#0b1030', white: '#9fd6ff' })]],
  ['Turning dots', [e('halftone', { size: 16, blend: 20 }, { angle: 'time * 25' })]],
  ['Growing dots', [e('halftone', { blend: 10 }, { size: '14 + Math.sin(time * 2) * 9' })]],
  ['Photocopy', [e('levels', { inBlack: 60, inWhite: 190, gamma: 0.9 }), e('blackWhite'), e('addGrain', { intensity: 1.8, size: 1.6 }), e('halftone', { size: 4, blend: 55 })]],
  ['Stamp ink', [e('threshold', { level: 122 }), e('roughenEdges', { border: 4, scale: 22 }), e('tint', { black: '#1d3a8a', white: '#f5efe0' }), e('addGrain', { intensity: 0.9 })]],
  ['Screen print orange', [e('median', { radius: 6 }), e('posterize', { levels: 3 }), e('gradientMap', { ramp: ramp('#2b1055', '#ff6b35', '#fff1c9') }), e('addGrain', { intensity: 0.5 })]],
  ['Screen print green', [e('median', { radius: 6 }), e('posterize', { levels: 4 }), e('gradientMap', { ramp: ramp('#00261c', '#2a9d6f', '#f4f7c5') }), e('addGrain', { intensity: 0.5 })]],
  ['Election poster', [e('median', { radius: 7 }), e('posterize', { levels: 4 }), e('gradientMap', { ramp: ramp('#00304a', '#d7181e', '#7196a0', '#fde4a7') })]],
]);
add('cut', 'Paper & paint', 'cut out of coloured paper in layers', rows(`
Paper cut sunset|#2d1b4e #ffc48a 5
Paper cut forest|#0c2b1f #dcf2b0 6
Paper cut ocean|#06284a #b8f3ff 6
Paper cut candy|#7b2cbf #ffd1ea 5
Paper cut desert|#5a2310 #ffe6bd 7
Paper cut night|#05070f #5b7cc9 8
Paper cut mint|#0f5b57 #effff6 4
Paper cut red|#4a0610 #ffd9cf 5
Paper cut grey|#202226 #f1f1f1 9
Paper cut lemon|#3f5b00 #fff9a8 5
`).map(([name, c]) => { const [low, high, levels] = c.split(' '); return [name, [e('paperCut', { low, high, levels: +levels, depth: 6 + levels * 1.2 })]]; }));
add('cut', 'Paper & paint', 'layers of paper in the picture’s own colours', [
  ['Paper cut photo', [e('paperCut', { own: 85, levels: 6 })]],
  ['Thick paper photo', [e('paperCut', { own: 90, levels: 4, depth: 22, soft: 22 })]],
]);
add('paint', 'Paper & paint', 'painted by hand', [
  ['Watercolour', [e('waterColor')]],
  ['Watercolour, wet', [e('waterColor', { size: 46, wet: 90, wash: 40 })]],
  ['Watercolour, fine', [e('waterColor', { size: 14, wet: 45, wash: 12 })]],
  ['Watercolour, faded', [e('waterColor', { size: 30, wet: 60, wash: 75 })]],
  ['Watercolour, bright', [e('vibrance', { vibrance: 80, saturation: 20 }), e('waterColor', { size: 24, wet: 70, wash: 10 })]],
  ['Ink wash', [e('blackWhite'), e('waterColor', { size: 36, wet: 95, wash: 35, paper: '#f3efe4' })]],
  ['Oil painting', [e('oilPaint', { radius: 7 }), e('vibrance', { vibrance: 25 })]],
  ['Oil painting, thick', [e('oilPaint', { radius: 14 }), e('emboss', { relief: 1.4, blend: 75 }), e('vibrance', { vibrance: 40 })]],
  ['Brush strokes', [e('brushStrokes', { size: 11, length: 60 })]],
  ['Brush strokes, wild', [e('brushStrokes', { size: 26, length: 130, random: 95 }), e('vibrance', { vibrance: 35 })]],
  ['Strokes along the shapes', [e('brushStrokes', { size: 9, length: 70, follow: 1, random: 20 })]],
  ['Van Gogh swirls', [e('turbulentDisplace', { amount: 26, size: 90 }), e('brushStrokes', { size: 10, length: 90, follow: 1 }), e('vibrance', { vibrance: 60 })]],
  ['Moving paint', [e('brushStrokes', { size: 14, length: 70 }, { seed: 'Math.floor(time * 6)' })]],
  ['Cartoon', [e('cartoon', { levels: 6, edges: 75, width: 1.8 }), e('vibrance', { vibrance: 40 })]],
  ['Cartoon, thick lines', [e('bilateralBlur', { radius: 14, threshold: 22 }), e('cartoon', { levels: 4, edges: 100, width: 5 }), e('vibrance', { vibrance: 55 })]],
  ['Cartoon, black and white', [e('blackWhite'), e('cartoon', { levels: 3, edges: 100, width: 3 })]],
  ['Pastel chalk', [e('median', { radius: 5 }), e('lumetri', { exposure: 0.3, faded: 30, saturation: 85 }), e('addGrain', { intensity: 1.4, size: 2.4, animated: 0 })]],
  ['Smooth painting', [e('median', { radius: 12 }), e('vibrance', { vibrance: 30 })]],
]);

/* ---- craft and tiles ------------------------------------------------------------------------- */

add('glass', 'Mosaic & tiles', 'made of pieces', [
  ['Church window', [e('stainedGlass')]],
  ['Church window, small', [e('stainedGlass', { size: 30, lead: 3 })]],
  ['Church window, large', [e('stainedGlass', { size: 140, lead: 9, light: 65, rich: 180 })]],
  ['White mosaic', [e('stainedGlass', { size: 40, lead: 6, color: '#f3f0e8', light: 0, rich: 110 })]],
  ['Gold lined glass', [e('stainedGlass', { size: 80, lead: 5, color: '#c8973a', light: 40 })]],
  ['Broken colours', [e('stainedGlass', { size: 55, lead: 0, light: 0, rich: 170 })]],
  ['Changing window', [e('stainedGlass', { size: 70 }, { seed: 'Math.floor(time * 3)' })]],
  ['Low poly', [e('lowPoly')]],
  ['Low poly, small', [e('lowPoly', { size: 26, facet: 20 })]],
  ['Low poly, large', [e('lowPoly', { size: 130, facet: 60 })]],
  ['Low poly wire', [e('lowPoly', { size: 70, edge: 1.6, color: '#ffffff', facet: 25 })]],
  ['Low poly neon wire', [e('hueSaturation', { lightness: -45 }), e('lowPoly', { size: 64, edge: 2.4, color: '#2bf0ff' }), e('glow', { threshold: 55, radius: 18, intensity: 1.2 })]],
  ['Origami', [e('lowPoly', { size: 180, facet: 100 }), e('lumetri', { faded: 14, saturation: 80 })]],
  ['Honeycomb', [e('hexTiles')]],
  ['Honeycomb, small', [e('hexTiles', { size: 20, gap: 1.5 })]],
  ['Honeycomb, large', [e('hexTiles', { size: 110, gap: 6, raise: 80 })]],
  ['White hexagons', [e('hexTiles', { size: 50, gap: 5, color: '#ffffff', raise: 15 })]],
  ['Gold hexagons', [e('hexTiles', { size: 60, gap: 4, color: '#d9a441', raise: 60 })]],
  ['Blinking hexagons', [e('hexTiles', { size: 46, pop: 25, speed: 1.4 })]],
  ['Toy bricks', [e('toyBricks')]],
  ['Toy bricks, small', [e('toyBricks', { size: 18, colors: 8 })]],
  ['Toy bricks, large', [e('toyBricks', { size: 74, colors: 5, raise: 85 })]],
  ['Cross stitch', [e('crossStitch')]],
  ['Cross stitch, large', [e('crossStitch', { size: 30, thick: 55, colors: 6 })]],
  ['Cross stitch, blue cloth', [e('crossStitch', { size: 18, cloth: '#1d3557', thick: 38 })]],
  ['Cross stitch, black cloth', [e('crossStitch', { size: 14, cloth: '#121212', thick: 34, colors: 12 })]],
  ['Pixel art', [e('mosaic', { h: 96, v: 54 }), e('posterize', { levels: 8 })]],
  ['Pixel art, tiny screen', [e('mosaic', { h: 48, v: 27 }), e('posterize', { levels: 5 }), e('vibrance', { vibrance: 50 })]],
  ['Handheld console', [e('blackWhite'), e('dither', { levels: 4, scale: 6 }), e('gradientMap', { ramp: ramp('#0f380f', '#306230', '#8bac0f', '#9bbc0f') })]],
  ['Old computer', [e('dither', { levels: 3, scale: 5 }), e('scanlines', { count: 300, intensity: 25 })]],
  ['One bit', [e('dither', { levels: 2, scale: 3, mono: 1 })]],
  ['One bit, amber', [e('dither', { levels: 2, scale: 4, mono: 1 }), e('tint', { black: '#1a0b00', white: '#ffb000' })]],
  ['One bit, pink', [e('dither', { levels: 2, scale: 4, mono: 1 }), e('tint', { black: '#2b0a3d', white: '#ff9ee5' })]],
  ['Wooden balls', [e('ballAction', { size: 34, gap: 96 })]],
  ['Swinging balls', [e('ballAction', { size: 44, gap: 80 }, { twist: 'Math.sin(time) * 30' })]],
  ['Letters', [e('ascii', { size: 12 })]],
  ['Letters, large', [e('ascii', { size: 26 })]],
  ['Green terminal', [e('ascii', { size: 12, kind: 1 }), e('glow', { threshold: 40, radius: 12, intensity: 0.8 })]],
  ['Typewriter picture', [e('ascii', { size: 9, kind: 2 }), e('invert')]],
]);
add('led', 'Screens', 'shown on a wall of lamps', [
  ['Stadium screen', [e('ledWall')]],
  ['Stadium screen, close', [e('ledWall', { size: 28, lamp: 70, bright: 200 })]],
  ['Stadium screen, fine', [e('ledWall', { size: 7, bright: 210, speed: 0 })]],
  ['Square lamps', [e('ledWall', { size: 18, shape: 1, lamp: 78 })]],
  ['Monitor close-up', [e('ledWall', { size: 16, shape: 2, lamp: 82, bright: 240, speed: 0.2 })]],
  ['Red message board', [e('blackWhite'), e('levels', { inBlack: 50, inWhite: 190 }), e('tint', { black: '#160000', white: '#ff2a12' }), e('ledWall', { size: 15, lamp: 72, bright: 230, speed: 0 })]],
  ['Amber message board', [e('blackWhite'), e('levels', { inBlack: 50, inWhite: 190 }), e('tint', { black: '#120900', white: '#ffa800' }), e('ledWall', { size: 15, lamp: 72, bright: 230, speed: 0 })]],
  ['Blue message board', [e('blackWhite'), e('levels', { inBlack: 50, inWhite: 190 }), e('tint', { black: '#00040f', white: '#2f8dff' }), e('ledWall', { size: 18, lamp: 66, bright: 240, speed: 0 })]],
  ['Glowing lamps', [e('ledWall', { size: 20, lamp: 50, bright: 260 }), e('glow', { threshold: 40, radius: 24, intensity: 1 })]],
  ['Security camera', [e('blackWhite'), e('lensDistortion', { amount: 32, zoom: 112 }), e('scanlines', { count: 420, intensity: 30 }), e('addGrain', { intensity: 1.1 }), e('vignette', { amount: 55 })]],
  ['Security camera, green', [e('blackWhite', { tint: '#b6ffc4' }), e('lensDistortion', { amount: 26, zoom: 110 }), e('scanlines', { count: 360, intensity: 40 }), e('addGrain', { intensity: 1.5 }), e('vignette', { amount: 60 })]],
  ['Projector', [e('lumetri', { faded: 18, saturation: 80, vignette: -2 }), e('exposure', {}, { exposure: 'wiggle(9, 0.18)' }), e('addGrain', { intensity: 0.8 })]],
  ['Tube television', [e('lensDistortion', { amount: 24, zoom: 108 }), e('scanlines', { count: 260, intensity: 45 }), e('chromaticAberration', { amount: 6 }), e('vignette', { amount: 60, size: 70 })]],
  ['Tube television, warm', [e('lumetri', { temperature: 22, saturation: 118, faded: 8 }), e('lensDistortion', { amount: 30, zoom: 112 }), e('scanlines', { count: 200, intensity: 50 }), e('glow', { threshold: 60, radius: 26, intensity: 0.7 }), e('vignette', { amount: 65 })]],
]);

/* ---- glass, water and metal ------------------------------------------------------------------ */

add('fluted', 'Glass & lens', 'seen through ribbed glass', [
  ['Fluted glass', [e('flutedGlass')]],
  ['Fluted glass, wide ribs', [e('flutedGlass', { size: 150, bend: 140, split: 8 })]],
  ['Fluted glass, fine ribs', [e('flutedGlass', { size: 22, bend: 34, shine: 20, split: 2 })]],
  ['Fluted glass, sideways', [e('flutedGlass', { angle: 90, size: 60 })]],
  ['Fluted glass, slanted', [e('flutedGlass', { angle: 30, size: 80, bend: 90 })]],
  ['Fluted glass, sliding', [e('flutedGlass', { size: 90, bend: 110, speed: 2 })]],
  ['Fluted glass, frosted', [e('gaussianBlur', { blurriness: 9 }), e('flutedGlass', { size: 48, bend: 80, shine: 50 })]],
  ['Fluted glass, rainbow', [e('flutedGlass', { size: 70, bend: 70, split: 26 })]],
  ['Glass blocks', [e('flutedGlass', { size: 90, bend: 60 }), e('flutedGlass', { size: 90, bend: 60, angle: 90 })]],
  ['Breathing ribs', [e('flutedGlass', { size: 70 }, { bend: 'Math.sin(time * 1.5) * 120' })]],
  ['Crystal', [e('crystalFacets')]],
  ['Crystal, small', [e('crystalFacets', { size: 60, bend: 34, split: 8 })]],
  ['Crystal, large', [e('crystalFacets', { size: 320, bend: 120, split: 24 })]],
  ['Ice wall', [e('lumetri', { temperature: -35, faded: 10, saturation: 70 }), e('crystalFacets', { size: 90, bend: 40, shine: 80, speed: 0 }), e('photoFilter', { color: '#7fd4ff', density: 25 })]],
  ['Diamond light', [e('crystalFacets', { size: 180, bend: 160, split: 50, shine: 70, speed: 1.4 })]],
  ['Broken mirror', [e('crystalFacets', { size: 240, bend: 90, split: 0, shine: 85, speed: 0 })]],
  ['Rain on the window', [e('rainGlass')]],
  ['Heavy rain on the window', [e('rainGlass', { amount: 95, size: 70, mist: 70, speed: 1.8 })]],
  ['A few drops', [e('rainGlass', { amount: 25, size: 150, mist: 5, speed: 0.5 })]],
  ['Steamy window', [e('rainGlass', { amount: 45, size: 110, mist: 100, speed: 0.4 }), e('lumetri', { faded: 24, exposure: 0.15 })]],
  ['Night window rain', [e('lumetri', { exposure: -0.4, temperature: -20, contrast: 14 }), e('rainGlass', { amount: 70, mist: 55 }), e('bokehLights', { amount: 30, bright: 45, c1: '#ffcf7a', c2: '#7ab8ff' })]],
  ['Fish-eye', [e('lensDistortion', { amount: 70, zoom: 130 })]],
  ['Fish-eye, breathing', [e('lensDistortion', { zoom: 120 }, { amount: '35 + Math.sin(time * 2) * 35' })]],
  ['Pinched lens', [e('lensDistortion', { amount: -45, zoom: 100 })]],
  ['Magnifying glass', [e('magnify', { amount: 220, size: 230, ring: 8, ringColor: '#d8d8de' }, null, mid)]],
  ['Wandering magnifying glass', [e('magnify', { amount: 200, size: 200, ring: 8 }, { centerX: 'value + Math.sin(time) * 320', centerY: 'value + Math.sin(time * 1.7) * 160' }, mid)]],
  ['Crystal ball', [e('spherize', { radius: 420, amount: 100 }, null, mid), e('vignette', { amount: 45 })]],
]);
add('water', 'Water & liquid', 'under or in moving water', [
  ['Under water', [e('underwater')]],
  ['Deep sea', [e('underwater', { color: '#063a6b', depth: 90, light: 35, amount: 16 }), e('vignette', { amount: 60 })]],
  ['Swimming pool', [e('underwater', { color: '#17c3d6', depth: 40, light: 85, size: 160 })]],
  ['Green lagoon', [e('underwater', { color: '#0a8a62', depth: 65, light: 55 })]],
  ['Swamp', [e('underwater', { color: '#5a6b1a', depth: 80, light: 15, speed: 0.4 })]],
  ['Purple sea', [e('underwater', { color: '#5b2ab8', depth: 65, light: 70 })]],
  ['Rough water', [e('underwater', { amount: 60, size: 340, depth: 25, light: 40, speed: 2 })]],
  ['Light on the sea floor', [e('caustics', { scale: 180, intensity: 90 })]],
  ['Golden water light', [e('caustics', { scale: 260, intensity: 85, color: '#ffdc8a' })]],
  ['Two drops in the pond', [e('waveWorld')]],
  ['One big ring', [e('waveWorld', { second: 0, amplitude: 90, wavelength: 260, speed: 420, damping: 0.5 }, null, { one: [0.5, 0.5], two: [0.7, 0.5] })]],
  ['Fine ripples', [e('waveWorld', { amplitude: 24, wavelength: 60, speed: 200, damping: 0.4 }, null, { one: [0.3, 0.6], two: [0.7, 0.4] })]],
  ['Heat haze', [e('turbulentDisplace', { amount: 14, size: 60, complexity: 2 }, { evolution: 'time * 200' })]],
  ['Liquid picture', [e('turbulentDisplace', { amount: 90, size: 240, complexity: 2 }, { evolution: 'time * 70' })]],
  ['Melting', [e('turbulentDisplace', { size: 130, complexity: 2 }, { amount: 'Math.min(160, time * 45)', evolution: 'time * 40' })]],
  ['Jelly', [e('waveWarp', { height: 14, width: 260, speed: 1.4 })]],
  ['Flag in the wind', [e('waveWarp', { height: 26, width: 520, direction: 90, speed: 0.8 }), e('waveWarp', { height: 8, width: 200, direction: 0, speed: 1.1 })]],
  ['Drunk', [e('waveWarp', { height: 34, width: 900, speed: 0.4 }), e('echo', { echoes: 3, decay: 0.5, operator: 3 })]],
  ['Lava lamp', [e('mrMercury', { count: 16, size: 160, gravity: -120, velocity: 60, life: 6, refract: 110 }, null, { emitter: [0.5, 0.9] })]],
  ['Mercury drops', [e('mrMercury', { metal: 90, count: 20, gravity: 300 }, null, { emitter: [0.5, 0.3] })]],
  ['Soap bubbles', [e('foam', { rate: 18, size: 110, opacity: 12 }, null, { emitter: [0.5, 1] })]],
  ['Fizzy drink', [e('foam', { rate: 140, size: 24, rise: 420, wobble: 14, opacity: 30 }, null, { emitter: [0.5, 1] })]],
]);
add('chrome', 'Metal & plastic', 'like polished material', [
  ...rows(`
Liquid chrome|#15181f #ffffff 15
Liquid gold|#3a2004 #ffe9a3 5
Liquid copper|#2d1008 #ffc6a0 5
Liquid rose|#3b0f24 #ffd4e2 8
Liquid sapphire|#020a33 #8cc8ff 8
Liquid emerald|#01251a #9dffcf 8
Liquid ruby|#2a0006 #ff9aa2 8
Liquid violet|#180539 #e0b8ff 8
Black oil|#000000 #7b8794 4
Pearl|#c9bfd6 #ffffff 20
`).map(([name, c], i) => { const [dark, bright, own] = c.split(' '); return [name, [e('liquidChrome', { dark, bright, own: +own, relief: 30 + (i % 5) * 14, soft: 9 + (i % 4) * 6, bands: 1.2 + (i % 3) * 0.6 })]]; }),
  ['Chrome photo', [e('liquidChrome', { own: 75, relief: 30, bands: 1 })]],
  ['Fast flowing chrome', [e('liquidChrome', { speed: 4, bands: 3, relief: 60 })]],
  ['Rainbow chrome', [e('liquidChrome', { bands: 1.8 }), e('oilSlick', { mode: 2, amount: 75, bands: 1.6 })]],
  ['Plastic wrap', [e('plastic', { height: 90, shine: 140 })]],
  ['Wet paint', [e('plastic', { softness: 14, height: 120, shine: 110, light: 90 }), e('vibrance', { vibrance: 35 })]],
  ['Hammered metal', [e('blackWhite'), e('plastic', { softness: 4, height: 60, shine: 130 }), e('tint', { black: '#1a1d22', white: '#eef2f7' })]],
  ['Stone relief', [e('emboss', { relief: 2.4, direction: 135 }), e('tint', { black: '#4b463f', white: '#e8e2d6' }), e('addGrain', { intensity: 0.7, animated: 0 })]],
  ['Bronze relief', [e('emboss', { relief: 2.6, direction: 135 }), e('gradientMap', { ramp: ramp('#1c0e04', '#9a5c22', '#ffe2ab') })]],
]);

/* ---- light ----------------------------------------------------------------------------------- */

add('holo', 'Hologram & x-ray', 'made of light', [
  ...rows(`
Blue hologram|#35e8ff
Red hologram|#ff4a3d
Green hologram|#4dff88
Purple hologram|#b86bff
Gold hologram|#ffc94d
White hologram|#e8f4ff
`).map(([name, color], i) => [name, [e('hologram', { color, lines: 4 + (i % 4) * 2, own: (i % 3) * 14 })]]),
  ['Broken hologram', [e('hologram', { jitter: 150, flicker: 90, clear: 40 }), e('glitch', { amount: 45, split: 20 })]],
  ['Calm hologram', [e('hologram', { jitter: 0, flicker: 8, lines: 12, own: 45, clear: 10 })]],
  ['Hologram with glow', [e('hologram', { color: '#5ad1ff', clear: 0 }), e('glow', { threshold: 35, radius: 34, intensity: 1.3 })]],
  ['X-ray', [e('xRay')]],
  ['X-ray, green', [e('xRay', { color: '#a6ffb8', dark: '#020c04' })]],
  ['X-ray, violet', [e('xRay', { color: '#cba6ff', dark: '#08020f', edge: 2.4 })]],
  ['X-ray, warm', [e('xRay', { color: '#ffc58a', dark: '#120602', edge: 1.2, contrast: 170 })]],
  ['Heat vision', [e('gaussianBlur', { blurriness: 5 }), e('gradientMap', { ramp: ramp('#00004d', '#0066ff', '#00e676', '#ffeb3b', '#ff3d00', '#ffffff') })]],
  ['Night goggles', [e('blackWhite'), e('exposure', { exposure: 0.7 }), e('gradientMap', { ramp: ramp('#001200', '#1fae3a', '#d8ffd0') }), e('addGrain', { intensity: 1.4 }), e('vignette', { amount: 80, size: 50 })]],
]);
add('glow', 'Glow & neon', 'with glowing light', [
  ['Soft glow', [e('bloom', { threshold: 55, radius: 90, intensity: 0.8 })]],
  ['Strong glow', [e('bloom', { threshold: 40, radius: 140, intensity: 1.8 })]],
  ['Warm glow', [e('bloom', { threshold: 45, radius: 110, intensity: 1.2, tint: '#ffb066' })]],
  ['Cold glow', [e('bloom', { threshold: 45, radius: 110, intensity: 1.2, tint: '#7ac4ff' })]],
  ['Pink glow', [e('bloom', { threshold: 45, radius: 120, intensity: 1.3, tint: '#ff7ad1' })]],
  ['Pulsing glow', [e('bloom', { threshold: 45, radius: 100 }, { intensity: '1 + Math.sin(time * 5) * 0.9' })]],
  ['Heavenly', [e('lumetri', { exposure: 0.35, faded: 22, saturation: 78 }), e('bloom', { threshold: 35, radius: 170, intensity: 1.2 })]],
  ['Dream blur', [e('gaussianBlur', { blurriness: 4 }), e('bloom', { threshold: 40, radius: 120, intensity: 1.1 }), e('lumetri', { faded: 16 })]],
  ['Neon edges', [e('edgeGlow', { rainbow: 1, intensity: 2.6, radius: 14 })]],
  ['Neon edges, blue', [e('hueSaturation', { lightness: -40 }), e('edgeGlow', { rainbow: 0, color: '#1fc8ff', intensity: 3 })]],
  ['Neon edges, pink', [e('hueSaturation', { lightness: -40 }), e('edgeGlow', { rainbow: 0, color: '#ff2bd6', intensity: 3 })]],
  ['Neon edges, green', [e('hueSaturation', { lightness: -40 }), e('edgeGlow', { rainbow: 0, color: '#37ff6a', intensity: 3 })]],
  ['Neon edges, gold', [e('hueSaturation', { lightness: -45 }), e('edgeGlow', { rainbow: 0, color: '#ffc23a', intensity: 3 })]],
  ['Neon edges in the dark', [e('hueSaturation', { lightness: -88 }), e('edgeGlow', { rainbow: 1, threshold: 6, intensity: 6, radius: 18 })]],
  ['Neon edges, turning colours', [e('hueSaturation', { lightness: -50 }), e('edgeGlow', { rainbow: 1, intensity: 3 }), e('hueSaturation', {}, { hue: 'time * 120' })]],
  ['Blue streaks', [e('anamorphic', { threshold: 78, length: 500, intensity: 1.5 })]],
  ['Gold streaks', [e('anamorphic', { threshold: 78, length: 420, intensity: 1.4, tint: '#ffc36b' })]],
  ['Pink streaks', [e('anamorphic', { threshold: 76, length: 620, intensity: 1.4, tint: '#ff7ad8' })]],
  ['Rays from above', [e('lightRays', { length: 70, threshold: 66, intensity: 0.9 }, null, { center: [0.5, -0.1] })]],
  ['Rays from the left', [e('lightRays', { length: 80, threshold: 66, intensity: 0.9, tint: '#ffe0a8' }, null, { center: [-0.05, 0.25] })]],
  ['Rays from the middle', [e('lightRays', { length: 60, threshold: 64, intensity: 1 }, null, mid)]],
  ['Swinging rays', [e('lightRays', { length: 75, threshold: 65, intensity: 1 }, { centerX: 'value + Math.sin(time * 0.8) * 700' }, { center: [0.5, 0] })]],
  ['Spotlight', [e('spotlight', { cone: 38, ambient: 14 }, null, { from: [0.5, -0.1], to: [0.5, 0.55] })]],
  ['Searching spotlight', [e('spotlight', { cone: 26, ambient: 8, softness: 70 }, { toX: 'value + Math.sin(time * 1.1) * 520', toY: 'value + Math.sin(time * 1.9) * 180' }, { from: [0.5, -0.1], to: [0.5, 0.5] })]],
  ['Interrogation lamp', [e('blackWhite', { amount: 60 }), e('spotlight', { cone: 30, ambient: 4, color: '#ffe9b8', intensity: 150 }, null, { from: [0.5, -0.2], to: [0.5, 0.5] })]],
]);
const LIGHTS = rows(`
Golden|#ffd27a #ff9a4d
Rose|#ff9ac8 #ffd6e8
Blue|#6ab8ff #c9f0ff
City|#ffb347 #5aa9ff
Christmas|#ff3b3b #35e07a
Violet|#b07aff #ff7ae0
Mint|#7affd0 #e6ff9a
`).map(([name, c]) => [name, ...c.split(' ')]);
add('bokeh', 'Bokeh & sparkles', 'soft lights that float by', [
  ...LIGHTS.map(([n, c1, c2], i) => [`${n} bokeh`, [e('bokehLights', { c1, c2, size: 70 + i * 22, amount: 60 - i * 4, bright: 80 })]]),
  ['Golden hexagon bokeh', [e('bokehLights', { shape: 1, bright: 90, size: 120 })]],
  ['Blue hexagon bokeh', [e('bokehLights', { shape: 1, bright: 85, size: 80, c1: '#5ab4ff', c2: '#b58aff' })]],
  ['Red heart bokeh', [e('bokehLights', { shape: 2, bright: 100, size: 110, c1: '#ff3b6b', c2: '#ff9ab8' })]],
  ['Pink heart bokeh', [e('bokehLights', { shape: 2, bright: 85, size: 170, amount: 40, c1: '#ffb0d8', c2: '#ffffff' })]],
  ['Golden star bokeh', [e('bokehLights', { shape: 3, bright: 100, size: 120, c1: '#ffe08a', c2: '#fff7d8' })]],
  ['Colourful star bokeh', [e('bokehLights', { shape: 3, bright: 95, size: 90, amount: 60, c1: '#ff5cc8', c2: '#4de3ff' })]],
  ['Small fast bokeh', [e('bokehLights', { size: 36, amount: 75, bright: 90, speed: 3 })]],
  ['Huge slow bokeh', [e('bokehLights', { size: 380, amount: 60, bright: 55, speed: 0.3, c1: '#ff9a6b', c2: '#9a7aff' })]],
  ['Bokeh in the dark', [e('lumetri', { exposure: -0.9, contrast: 10 }), e('bokehLights', { amount: 70, bright: 120 })]],
  ['Sparkles', [e('sparkles')]],
  ['Sparkles everywhere', [e('sparkles', { only: 0, amount: 55 })]],
  ['Gold dust', [e('sparkles', { only: 0, size: 26, amount: 60, color: '#ffd166', rays: 60 })]],
  ['Diamond sparkles', [e('sparkles', { size: 140, amount: 60, rays: 180, color: '#ffffff' })]],
  ['Pink sparkles', [e('sparkles', { only: 0, color: '#ffa8dc', size: 70 })]],
  ['Blue sparkles', [e('sparkles', { only: 0, color: '#9fdcff', size: 50, speed: 2 })]],
  ['Glitter', [e('sparkles', { only: 20, size: 16, amount: 90, rays: 50, speed: 3 })]],
  ['Fairy dust', [e('particles', { rate: 90, life: 2.4, velocity: 120, spread: 360, gravity: -60, size: 15, sizeEnd: 0, radius: 500, color: '#fff2b8', colorEnd: '#ff9ae0', composite: 1 }, null, { emitter: [0.5, 0.6] })]],
]);
add('party', 'Party & celebration', 'for parties, wins and festivals', [
  ['Disco lights', [e('discoLights')]],
  ['Pink and blue club', [e('discoLights', { palette: 1, dark: 50, count: 6 })]],
  ['Warm stage lights', [e('discoLights', { palette: 2, dark: 40, size: 460, count: 4 })]],
  ['Green and violet club', [e('discoLights', { palette: 3, dark: 55, speed: 1.8 })]],
  ['Mirror ball', [e('discoLights', { spots: 100, dark: 45 })]],
  ['Mirror ball, slow', [e('discoLights', { spots: 90, dark: 60, speed: 0.4, bright: 60 })]],
  ['Fast club lights', [e('discoLights', { speed: 4, count: 8, size: 240, dark: 55 })]],
  ['Strobe club', [e('discoLights', { dark: 50, count: 7, speed: 2 }), e('exposure', {}, { exposure: '(time * 6) % 1 < 0.35 ? 0.9 : -0.5' })]],
  ...rows(`
Confetti|#ff4d6d #ffd23f #3bceac 0
Gold confetti|#ffd76a #fff0b8 #c8973a 0
Silver confetti|#e8edf3 #aab4c2 #ffffff 0
Tricolour confetti|#ff9933 #ffffff #138808 0
Wedding confetti|#ffffff #ffe3ea #f8d7a8 1
Colour dots|#5b5bff #ff5bb8 #5bffd0 1
Streamers|#ff3b6b #37c6ff #ffd23f 2
Gold streamers|#ffcf4d #fff2c2 #d99a2b 2
Rose petals|#e0355f #ff8fa8 #b3123c 3
Cherry blossom|#ffd3e2 #ffb3cc #ffffff 3
Marigold petals|#ff9a1f #ffb84d #ff7a00 3
Autumn leaves|#c8541a #e09a2b #8a2f10 3
`).map(([name, c], i) => { const [c1, c2, c3, shape] = c.split(' '); return [name, [e('confetti', { c1, c2, c3, shape: +shape, size: 18 + (i % 5) * 5, amount: 38 + (i % 4) * 12, fall: +shape === 3 ? 170 : 340 })]]; }),
  ['Confetti storm', [e('confetti', { amount: 95, fall: 900, size: 26 })]],
  ['Confetti rising', [e('confetti', { fall: -420, amount: 55 })]],
  ['Slow big confetti', [e('confetti', { size: 60, fall: 140, amount: 30 })]],
]);
add('sky', 'Sky & space', 'the sky and beyond', [
  ['Northern lights', [e('aurora')]],
  ['Northern lights, pink', [e('aurora', { c1: '#ff5cc8', c2: '#6a5cff', amount: 75 })]],
  ['Northern lights, red', [e('aurora', { c1: '#ff4d4d', c2: '#ffb04d' })]],
  ['Northern lights, blue', [e('aurora', { c1: '#4de1ff', c2: '#3a5cff', height: 90 })]],
  ['Northern lights in the dark', [e('lumetri', { exposure: -1, temperature: -20 }), e('aurora', { amount: 100, height: 85 })]],
  ['Star flight', [e('starFlight')]],
  ['Hyperspace', [e('starFlight', { speed: 5, streak: 260, amount: 90, dark: 55, color: '#bcd8ff' })]],
  ['Slow stars', [e('starFlight', { speed: 0.3, streak: 0, size: 2.4, amount: 80 })]],
  ['Golden star flight', [e('starFlight', { color: '#ffdf9a', size: 4.5, dark: 35 })]],
  ['Deep space flight', [e('gradientMap', { ramp: ramp('#02000f', '#33106b', '#b8c9ff'), blend: 25 }), e('starFlight', { amount: 85, dark: 30 })]],
  ['Synthwave', [e('gradientMap', { ramp: ramp('#1a0538', '#ff2f92', '#ffd36b'), blend: 25 }), e('synthGrid')]],
  ['Synthwave, blue', [e('synthGrid', { color: '#22d3ff', sky: '#7a5cff' })]],
  ['Synthwave, green', [e('synthGrid', { color: '#2bff88', sky: '#0affc0', dark: 85 })]],
  ['Synthwave, fast', [e('synthGrid', { speed: 6, size: 1.6, color: '#ff7a1a', sky: '#ff2f6b' })]],
  ['Synthwave, high floor', [e('synthGrid', { horizon: 40, size: 0.6, color: '#c77dff', sky: '#ff9ad5' })]],
]);

/* ---- weather --------------------------------------------------------------------------------- */

add('weather', 'Weather & fire', 'weather, smoke and fire over the shot', [
  ['Morning fog', [e('fogDrift', { amount: 50, floor1: 60 })]],
  ['Thick fog', [e('fogDrift', { amount: 95, size: 600 })]],
  ['Low fog', [e('fogDrift', { floor1: 25, amount: 85, wind: 90 })]],
  ['Dust storm', [e('lumetri', { temperature: 35, faded: 14 }), e('fogDrift', { color: '#d9a566', amount: 85, wind: 520, size: 500, speed: 1.6 })]],
  ['Purple smoke', [e('fogDrift', { color: '#9a4dff', amount: 75, size: 320 })]],
  ['Red smoke', [e('fogDrift', { color: '#ff3b30', amount: 75, size: 320, floor1: 70 })]],
  ['Green smoke', [e('fogDrift', { color: '#3dff8f', amount: 70, size: 360, floor1: 60 })]],
  ['Black smoke', [e('fogDrift', { color: '#0c0c10', amount: 90, size: 380, wind: 120 })]],
  ['Holi colours', [e('fogDrift', { color: '#ff2f92', amount: 70, size: 300, wind: 80 }), e('fogDrift', { color: '#ffc21a', amount: 65, size: 420, wind: -110 }), e('fogDrift', { color: '#21d07a', amount: 50, size: 360, wind: 40, floor1: 60 })]],
  ['Fire below', [e('fireRise')]],
  ['High flames', [e('fireRise', { height: 95, size: 220, sparks: 70 })]],
  ['Small flames', [e('fireRise', { height: 20, size: 80 })]],
  ['Blue fire', [e('fireRise', { c1: '#0a4dff', c2: '#7af0ff' })]],
  ['Green fire', [e('fireRise', { c1: '#0a9a3a', c2: '#d8ff6b' })]],
  ['Purple fire', [e('fireRise', { c1: '#7a1aff', c2: '#ff9af0' })]],
  ['Sparks only', [e('fireRise', { height: 2, sparks: 100 })]],
  ['Light rain', [e('rain', { amount: 35, opacity: 40, length: 40 })]],
  ['Heavy rain', [e('lumetri', { exposure: -0.3, temperature: -14, contrast: 8 }), e('rain', { amount: 95, speed: 2400, length: 110, opacity: 60, wind: 14 })]],
  ['Storm', [e('lumetri', { exposure: -0.6, temperature: -22 }), e('rain', { amount: 100, speed: 3000, length: 140, wind: 32 }), e('exposure', {}, { exposure: '(time % 2.7) < 0.08 || ((time % 2.7) > 0.16 && (time % 2.7) < 0.22) ? 1.8 : 0' })]],
  ['Neon rain', [e('rain', { amount: 80, color: '#ff4de0', opacity: 80, length: 90 }), e('rain', { amount: 60, color: '#37e8ff', opacity: 80, seed: 7, wind: 4 })]],
  ['Light snow', [e('snow', { amount: 35, size: 5 })]],
  ['Heavy snow', [e('snow', { amount: 95, size: 10, speed: 200, sway: 50 })]],
  ['Blizzard', [e('lumetri', { exposure: 0.2, faded: 18, temperature: -20 }), e('snow', { amount: 100, speed: 700, wind: 60, size: 7 }), e('fogDrift', { amount: 50, color: '#ffffff', wind: 500 })]],
  ['Gold snow', [e('snow', { amount: 60, color: '#ffd76a', size: 6, speed: 90 })]],
  ['Ashes', [e('blackWhite', { amount: 45 }), e('snow', { amount: 55, color: '#8a8a8a', size: 6, speed: 70, sway: 80 })]],
  ['Embers', [e('particles', { rate: 70, life: 3, velocity: 190, spread: 70, gravity: -120, size: 14, sizeEnd: 0, radius: 900, color: '#ffd166', colorEnd: '#ff3a0a', composite: 1 }, null, { emitter: [0.5, 1.02] })]],
  ['Lightning', [e('lumetri', { exposure: -0.5, temperature: -20 }), e('advancedLightning', { kind: 1, speed: 8, forking: 45 }, null, { origin: [0.5, 0], target: [0.6, 0.95] })]],
  ['Purple lightning', [e('advancedLightning', { kind: 1, speed: 6, glowColor: '#b04dff', coreColor: '#f3dcff', forking: 60 }, null, { origin: [0.3, 0], target: [0.45, 1] })]],
  ['Electric ball', [e('advancedLightning', { kind: 4, speed: 10, glowColor: '#37e8ff', forking: 30 }, null, { origin: [0.5, 0.5], target: [0.8, 0.5] })]],
]);

/* ---- glitch and old video -------------------------------------------------------------------- */

add('glitch', 'Glitch', 'digital errors', [
  ['Light glitch', [e('glitch', { amount: 25, split: 6 })]],
  ['Heavy glitch', [e('glitch', { amount: 100, blocks: 26, split: 36, speed: 14 })]],
  ['Small block glitch', [e('glitch', { amount: 60, blocks: 160, split: 16 })]],
  ['Slow glitch', [e('glitch', { amount: 70, speed: 2, blocks: 12, split: 20 })]],
  ['Glitch now and then', [e('glitch', { split: 24 }, { amount: '(time % 1.6) < 0.25 ? 90 : 0' })]],
  ['Red and blue split', [e('chromaticAberration', { amount: 18, kind: 1 })]],
  ['Red and blue split, wide', [e('chromaticAberration', { amount: 60, kind: 1 })]],
  ['Shaking colour split', [e('chromaticAberration', { kind: 1 }, { amount: 'wiggle(10, 40)', angle: 'time * 200' })]],
  ['Lens colour split', [e('chromaticAberration', { amount: 34, kind: 0 })]],
  ['Pulsing lens split', [e('chromaticAberration', { kind: 0 }, { amount: 'Math.abs(Math.sin(time * 4)) * 60' })]],
  ['3D glasses', [e('chromaticAberration', { amount: 26, kind: 1 }), e('blackWhite', { amount: 30 })]],
  ['Melting pixels', [e('pixelSort', { direction: 1, lower: 30, upper: 90 })]],
  ['Stretched pixels', [e('pixelSort', { direction: 0, lower: 20, upper: 80 })]],
  ['Pixel storm', [e('pixelSort', { direction: 0 }, { lower: '50 + Math.sin(time * 2) * 45' }), e('chromaticAberration', { amount: 12, kind: 1 })]],
  ['Colour-sorted pixels', [e('pixelSort', { direction: 1, sortBy: 1, lower: 10, upper: 95, blend: 25 })]],
  ['Slices in a wave', [e('sliceShift')]],
  ['Slices, jumping', [e('sliceShift', { kind: 1, count: 22, amount: 130, split: 18 })]],
  ['Slices, in turn', [e('sliceShift', { kind: 2, count: 8, amount: 160 })]],
  ['Thin slices', [e('sliceShift', { count: 90, amount: 40, speed: 2 })]],
  ['Upright slices', [e('sliceShift', { angle: 90, count: 16, amount: 90 })]],
  ['Slanted slices', [e('sliceShift', { angle: 32, count: 12, amount: 110 })]],
  ['Upright slices, jumping', [e('sliceShift', { angle: 90, kind: 1, count: 26, amount: 220, split: 30 })]],
  ['Slices with colour split', [e('sliceShift', { count: 30, amount: 34, split: 40, speed: 2 })]],
  ['Bad signal', [e('sliceShift', { kind: 1, count: 60, amount: 90, speed: 3 }), e('noise', { amount: 25 }), e('scanlines', { count: 240, intensity: 45 })]],
  ['Broken file', [e('mosaic', { h: 160, v: 90 }), e('glitch', { amount: 80, blocks: 18, split: 30 }), e('posterize', { levels: 5 })]],
  ['Code rain', [e('codeRain')]],
  ['Code rain, blue', [e('codeRain', { color: '#37b8ff', size: 20 })]],
  ['Code rain, red', [e('codeRain', { color: '#ff3b3b', speed: 1.8 })]],
  ['Code rain, large', [e('codeRain', { size: 56, amount: 55, tail: 9 })]],
  ['Inside the computer', [e('gradientMap', { ramp: ramp('#000300', '#0a6b2a', '#c8ffcf') }), e('codeRain', { amount: 95, dark: 30 }), e('glow', { threshold: 45, radius: 20, intensity: 0.9 })]],
]);
add('tape', 'Old video', 'like an old camera or tape', [
  ['Home video 1995', [e('lumetri', { saturation: 120, faded: 14, temperature: 8 }), e('chromaticAberration', { amount: 7, kind: 1 }), e('scanlines', { count: 240, intensity: 28 }), e('noise', { amount: 9 })]],
  ['Worn tape', [e('waveWarp', { height: 3, width: 260, speed: 0.7 }), e('lumetri', { saturation: 70, faded: 28 }), e('sliceShift', { kind: 1, count: 40, amount: 16, speed: 2 }), e('noise', { amount: 18 })]],
  ['Tape stuck', [e('sliceShift', { kind: 1, count: 14, amount: 70, split: 12, speed: 4 }), e('scanlines', { count: 220, intensity: 50, speed: 4 }), e('noise', { amount: 22 })]],
  ['Super 8', [e('lumetri', { temperature: 24, faded: 18, contrast: 12, vignette: -1.8 }), e('posterizeTime', { fps: 16 }), e('filmLook', { stock: 1, grain: 55, halation: 45 }), e('exposure', {}, { exposure: 'wiggle(12, 0.15)' })]],
  ['Silent film', [e('blackWhite', { tint: '#f5e6c8' }), e('posterizeTime', { fps: 14 }), e('levels', { inBlack: 25, inWhite: 225 }), e('addGrain', { intensity: 1.8 }), e('vignette', { amount: 75 }), e('exposure', {}, { exposure: 'wiggle(14, 0.3)' })]],
  ['Old projector', [e('posterizeTime', { fps: 18 }), e('handheld', { amount: 6, speed: 6, rotation: 0.2, zoom: 3 }), e('filmLook', { stock: 1, grain: 60 }), e('burnFilm', { burn: 6 })]],
  ['Burning film', [e('burnFilm', {}, { burn: 'Math.min(100, time * 30)' })]],
  ['Burnt edges', [e('burnFilm', { burn: 28, scale: 260 }), e('lumetri', { temperature: 20, faded: 10 })]],
  ['Newsreel', [e('blackWhite'), e('lumetri', { contrast: 24, faded: 6 }), e('posterizeTime', { fps: 18 }), e('scanlines', { count: 500, intensity: 14 }), e('addGrain', { intensity: 1.2 })]],
  ['Web camera 2005', [e('mosaic', { h: 200, v: 112 }), e('posterizeTime', { fps: 10 }), e('lumetri', { saturation: 80, temperature: -8 }), e('noise', { amount: 6 })]],
  ['Flip phone video', [e('mosaic', { h: 144, v: 81 }), e('posterize', { levels: 12 }), e('posterizeTime', { fps: 12 }), e('sharpen', { amount: 90 })]],
  ['Disposable camera', [e('lumetri', { exposure: 0.25, contrast: 22, saturation: 116, temperature: 6, vignette: -1.4 }), e('filmLook', { stock: 1, grain: 40, halation: 55 }), e('lightLeak', { intensity: 45 })]],
  ['Light leak, orange', [e('lightLeak')]],
  ['Light leak, pink', [e('lightLeak', { color1: '#ff3da8', color2: '#ffb0e0', seed: 12 })]],
  ['Light leak, blue', [e('lightLeak', { color1: '#2f7dff', color2: '#9af0ff', seed: 25 })]],
  ['Light leak, green', [e('lightLeak', { color1: '#1fc86b', color2: '#f0ff9a', seed: 41 })]],
  ['Light leak, strong', [e('lightLeak', { intensity: 100, speed: 2.4, seed: 60 }), e('bloom', { threshold: 60, radius: 90, intensity: 0.8 })]],
  ['Stop motion', [e('posterizeTime', { fps: 8 })]],
  ['Stop motion, shaky', [e('posterizeTime', { fps: 6 }), e('handheld', { amount: 10, speed: 8, rotation: 0.6, zoom: 4 })]],
]);

/* ---- movement -------------------------------------------------------------------------------- */

const zoomed = (scale) => ({ scale });
add('move', 'Shake & camera', 'moves the whole picture', [
  ['Handheld, calm', [e('handheld', { amount: 9, speed: 0.6 })]],
  ['Handheld, walking', [e('handheld', { amount: 24, speed: 1.8, rotation: 1.6, zoom: 8 })]],
  ['Handheld, running', [e('handheld', { amount: 60, speed: 4, rotation: 3, zoom: 14 })]],
  ['Slow push in', [e('autoZoom', { amount: 15, duration: 6 })]],
  ['Fast push in', [e('autoZoom', { amount: 60, duration: 1 })]],
  ['Slow pull out', [e('autoZoom', { amount: 20, duration: 6, direction: 1 })]],
  ['Fast pull out', [e('autoZoom', { amount: 80, duration: 0.8, direction: 1 })]],
  ['Beat zoom, 120', [e('transform', {}, { scale: '100 + 14 * Math.exp(-((time * 2) % 1) * 5)' })]],
  ['Beat zoom, 90', [e('transform', {}, { scale: '100 + 16 * Math.exp(-((time * 1.5) % 1) * 5)' })]],
  ['Beat zoom, 140', [e('transform', {}, { scale: '100 + 12 * Math.exp(-((time * 2.3333) % 1) * 5)' })]],
  ['Heartbeat', [e('transform', {}, { scale: 'b = (time * 1.2) % 1\n100 + 12 * (Math.exp(-b * 14) + 0.6 * (b > 0.22 ? Math.exp(-(b - 0.22) * 14) : 0))' })]],
  ['Shake', [e('transform', zoomed(108), { positionX: 'wiggle(14, 26)', positionY: 'wiggle(13, 26)' })]],
  ['Hard shake', [e('transform', zoomed(118), { positionX: 'wiggle(20, 80)', positionY: 'wiggle(19, 80)', rotation: 'wiggle(12, 3)' })]],
  ['Shake that settles', [e('transform', zoomed(106), { positionX: 'k = Math.max(0, 1 - time / 0.7)\nvalue + (wiggle(18, 90) - value) * k', positionY: 'k = Math.max(0, 1 - time / 0.7)\nvalue + (wiggle(17, 90) - value) * k' })]],
  ['Earthquake', [e('transform', zoomed(112), { positionX: 'wiggle(16, 40)', positionY: 'wiggle(18, 60)' }), e('directionalBlur', { length: 14, direction: 0 })]],
  ['Shake with colour split', [e('transform', zoomed(110), { positionX: 'wiggle(12, 40)', positionY: 'wiggle(12, 40)' }), e('chromaticAberration', { kind: 1 }, { amount: 'wiggle(12, 30)' })]],
  ['Swing', [e('transform', zoomed(124), { rotation: 'Math.sin(time * 2) * 7' })]],
  ['Boat', [e('transform', zoomed(120), { rotation: 'Math.sin(time * 1.1) * 4', positionY: 'value + Math.sin(time * 1.6) * 26' })]],
  ['Floating', [e('transform', zoomed(110), { positionY: 'value + Math.sin(time * 1.8) * 28' })]],
  ['Slow turn', [e('transform', zoomed(205), { rotation: 'time * 12' })]],
  ['Spinning', [e('transform', zoomed(205), { rotation: 'time * 180' })]],
  ['Jump cuts', [e('transform', {}, { scale: '[100, 122, 108, 135][Math.floor(time * 1.5) % 4]' })]],
  ['Jump cuts, turned', [e('transform', {}, { scale: '[112, 130, 118, 142][Math.floor(time * 2) % 4]', rotation: '[0, -5, 4, -2][Math.floor(time * 2) % 4]' })]],
  ['Bouncing', [e('transform', zoomed(108), { positionY: 'value - Math.abs(Math.sin(time * 5)) * 38' })]],
  ['Scrolling sideways', [e('motionTile', { tileW: 100, tileH: 100, mirror: 1 }, { centerX: 'value + time * 300' }, mid)]],
  ['Scrolling up', [e('motionTile', { tileW: 100, tileH: 100, mirror: 1 }, { centerY: 'value - time * 300' }, mid)]],
  ['Scrolling very fast', [e('motionTile', { tileW: 100, tileH: 100, mirror: 1 }, { centerX: 'value + time * 3200' }, mid), e('directionalBlur', { direction: 90, length: 90 })]],
  ['Leaning', [e('transform', zoomed(122), { skew: 'Math.sin(time * 2) * 12' })]],
  ['Squash and stretch', [e('transform', zoomed(112), { stretch: '100 + Math.sin(time * 6) * 9' })]],
]);
add('trail', 'Trails & blur', 'leaves traces or blurs', [
  ['Ghost trails', [e('echo', { echoes: 6, echoTime: -0.05, decay: 0.7, operator: 1 })]],
  ['Long ghost trails', [e('echo', { echoes: 16, echoTime: -0.08, decay: 0.85, operator: 1 })]],
  ['Bright trails', [e('echo', { echoes: 5, echoTime: -0.06, decay: 0.45, operator: 0 })]],
  ['Many copies', [e('echo', { echoes: 5, echoTime: -0.35, decay: 0.8, operator: 2 })]],
  ['Zoom blur', [e('radialBlur', { amount: 28, kind: 1 }, null, mid)]],
  ['Pulsing zoom blur', [e('radialBlur', { kind: 1 }, { amount: '38 * Math.exp(-((time * 2) % 1) * 5)' }, mid)]],
  ['Spin blur', [e('radialBlur', { amount: 22, kind: 0 }, null, mid)]],
  ['Pulsing spin blur', [e('radialBlur', { kind: 0 }, { amount: 'Math.abs(Math.sin(time * 3)) * 30' }, mid)]],
  ['Sideways blur', [e('directionalBlur', { direction: 90, length: 70 })]],
  ['Falling blur', [e('directionalBlur', { direction: 0, length: 70 })]],
  ['Focus in and out', [e('gaussianBlur', {}, { blurriness: 'Math.abs(Math.sin(time * 1.2)) * 24' })]],
  ['Out of focus', [e('lensBlur', { radius: 26, gain: 2.5 })]],
  ['Sharp above, soft below', [e('progressiveBlur', { amount: 90 }, null, { from: [0.5, 0.45], to: [0.5, 1] })]],
  ['Soft above, sharp below', [e('progressiveBlur', { amount: 90 }, null, { from: [0.5, 0.55], to: [0.5, 0] })]],
  ['Soft picture', [e('gaussianBlur', { blurriness: 12 })]],
  ['Heavy blur', [e('gaussianBlur', { blurriness: 60 })]],
]);
add('lines', 'Speed & impact', 'speed lines and hits', [
  ['Speed lines', [e('speedLines')]],
  ['Black speed lines', [e('speedLines', { color: '#0a0a0a' })]],
  ['Speed lines, thin', [e('speedLines', { count: 320, amount: 70, hole: 60 })]],
  ['Speed lines, close', [e('speedLines', { hole: 12, count: 90, opacity: 80 })]],
  ['Speed lines, sideways', [e('speedLines', { kind: 1, hole: 30, count: 110 })]],
  ['Speed lines, falling', [e('speedLines', { kind: 2, hole: 30, count: 140 })]],
  ['Yellow power lines', [e('speedLines', { color: '#ffe14d', count: 160, amount: 70 }), e('radialBlur', { amount: 8, kind: 1 }, null, mid)]],
  ['Manga hit', [e('blackWhite'), e('levels', { inBlack: 40, inWhite: 200 }), e('speedLines', { color: '#000000', count: 200, amount: 85, hole: 38 })]],
  ['Manga hit, white', [e('invert'), e('blackWhite'), e('speedLines', { count: 220, amount: 85, hole: 34 })]],
  ['Super power', [e('speedLines', { color: '#6be4ff', count: 180, amount: 70, hole: 50 }), e('glow', { threshold: 78, radius: 24, intensity: 0.8 }), e('transform', zoomed(108), { positionX: 'wiggle(16, 24)', positionY: 'wiggle(16, 24)' })]],
  ['Flash hits', [e('exposure', {}, { exposure: '2.4 * Math.exp(-((time * 2) % 1) * 9)' })]],
  ['Black and white hits', [e('blackWhite', {}, { amount: '(time * 2) % 1 < 0.2 ? 100 : 0' }), e('levels', { inBlack: 10, inWhite: 240 })]],
  ['Negative hits', [e('invert', {}, { blend: '(time * 2) % 1 < 0.14 ? 0 : 100' })]],
]);

/* ---- shapes, copies and frames ---------------------------------------------------------------- */

add('copies', 'Copies & mirrors', 'the picture more than once', [
  ['Endless picture', [e('endlessZoom')]],
  ['Endless picture, turning', [e('endlessZoom', { turn1: 14, step1: 80 })]],
  ['Endless picture, outwards', [e('endlessZoom', { speed: -0.5 })]],
  ['Endless picture, white frames', [e('endlessZoom', { edge: 14, step1: 68, round: 0 })]],
  ['Endless picture, neon frames', [e('endlessZoom', { edge: 6, color: '#2bf0ff', step1: 82, round: 60 }), e('glow', { threshold: 60, radius: 20, intensity: 1 })]],
  ['Endless picture, fast', [e('endlessZoom', { speed: 2.2, step1: 60 })]],
  ['Time spiral', [e('endlessZoom', { turn1: 45, step1: 86, round: 0, speed: 0.8 })]],
  ['Kaleidoscope, six', [e('kaleidoscope', { segments: 6 }, { angle: 'time * 15' }, mid)]],
  ['Kaleidoscope, twelve', [e('kaleidoscope', { segments: 12 }, { angle: 'time * 25' }, mid)]],
  ['Kaleidoscope, four', [e('kaleidoscope', { segments: 4 }, { angle: 'time * 10' }, mid)]],
  ['Mandala', [e('kaleidoscope', { segments: 24 }, { angle: 'time * 12' }, mid), e('vibrance', { vibrance: 50 })]],
  ['Mirror, left and right', [e('mirror', { angle: 0 }, null, mid)]],
  ['Mirror, up and down', [e('mirror', { angle: 90 }, null, mid)]],
  ['Mirror, slanted', [e('mirror', { angle: 45 }, null, mid)]],
  ['Turning mirror', [e('mirror', {}, { angle: 'time * 30' }, mid)]],
  ['Four screens', [e('multiScreen', { tiles: 2 })]],
  ['Nine screens', [e('multiScreen', { tiles: 3 })]],
  ['Sixteen screens', [e('multiScreen', { tiles: 4 })]],
  ['Four mirrored screens', [e('multiScreen', { tiles: 2, mirror: 1 })]],
  ['Nine mirrored screens', [e('multiScreen', { tiles: 3, mirror: 1 })]],
  ['Pop art four', [e('multiScreen', { tiles: 2 }), e('posterize', { levels: 4 }), e('hueSaturation', { saturation: 60 }, { hue: 'Math.floor(time * 2) * 90' })]],
  ['Wall of screens, sliding', [e('motionTile', { tileW: 25, tileH: 25 }, { centerX: 'value + time * 120' }, mid)]],
  ['Mirrored wall', [e('motionTile', { tileW: 34, tileH: 34, mirror: 1 }, { centerY: 'value - time * 90' }, mid)]],
  ['Tiny planet', [e('polarCoordinates', { interp: 100 })]],
  ['Whirlpool', [e('twirl', { radius: 60 }, { angle: 'Math.sin(time) * 260' }, mid)]],
  ['Twisted middle', [e('twirl', { radius: 35, angle: 200 }, null, mid)]],
  ['Big head', [e('bulge', { radius: 420, height: 1.8 }, null, { center: [0.5, 0.4] })]],
  ['Breathing bubble', [e('bulge', { radius: 460 }, { height: '1 + Math.sin(time * 3)' }, mid)]],
  ['Turning cards', [e('cardDance')]],
  ['Waving cards', [e('cardDance', { rows: 1, columns: 24, ry: 0, z: -260, y: 60, source: 0 })]],
  ['Rolled picture', [e('cylinder', {}, { turn: 'time * 40' }, mid)]],
  ['Globe', [e('sphere', { radius: 440 }, { ry: 'time * 40' }, mid)]],
]);
const SHAPES = ['rounded', 'circle', 'heart', 'star', 'hexagon', 'diamond', 'torn paper', 'film strip', 'blob', 'arch', 'stamp'];
add('frame', 'Frames & shapes', 'the picture cut into a shape', SHAPES.flatMap((name, shape) => [
  [`White ${name}`, { width: 14, color: '#ffffff', back: 1, fill: ['#1b1f2a', '#243b6b', '#5a1230', '#1a1442', '#14322b', '#33204d', '#5b4a35', '#101010', '#0f3b46', '#6b3a24', '#2f4a3a'][shape] }],
  [`Cut-out ${name}`, { width: 0, back: 0 }],
  [`Gold ${name}`, { width: 9, color: '#e0b04a', back: 1, fill: '#15100a', size: 80 }],
  [`${name[0].toUpperCase()}${name.slice(1)} on blur`, { width: 6, color: '#ffffff', back: 3, size: 78 }],
  [`${name[0].toUpperCase()}${name.slice(1)}, hand drawn`, { width: 12, color: ['#ff5fa8', '#ffd23f', '#ff3b5c', '#ffe14d', '#3bceac', '#4db8ff', '#c98a4b', '#e6e6e6', '#9b5dff', '#ff8a5c', '#7a9e5a'][shape], back: 1, fill: '#fff6ea', wobble: 26, size: 84 }],
].map(([n, p]) => [n, [e('shapeFrame', { shape, ...p })]])));
add('frame', 'Frames & shapes', 'bars and edges', [
  ['Cinema bars', [e('letterbox', { ratio: 2.39 })]],
  ['Square', [e('letterbox', { ratio: 1 })]],
  ['White square', [e('letterbox', { ratio: 1, color: '#ffffff' })]],
  ['Upright', [e('letterbox', { ratio: 0.5625 })]],
  ['Old television bars', [e('letterbox', { ratio: 1.33 })]],
  ['Cinema bars that close', [e('letterbox', { ratio: 2.39 }, { amount: 'Math.min(100, time * 120)' })]],
  ['Dark corners', [e('vignette', { amount: 80, size: 50 })]],
  ['Breathing dark corners', [e('vignette', { size: 50 }, { amount: '55 + Math.sin(time * 2) * 30' })]],
]);

/* ---- patterns -------------------------------------------------------------------------------- */

add('pattern', 'Patterns & lines', 'a pattern laid over the picture', [
  ['White dots', [e('patternOverlay', { pattern: 0, opacity: 45 })]],
  ['Pink dots', [e('patternOverlay', { pattern: 0, color: '#ff5cb3', opacity: 80, scale: 160 })]],
  ['White stripes', [e('patternOverlay', { pattern: 1, angle: 45, opacity: 30 })]],
  ['Moving stripes', [e('patternOverlay', { pattern: 1, angle: 45, opacity: 40, scale: 220 }, { moveX: 'time * 90' })]],
  ['Warning stripes', [e('patternOverlay', { pattern: 1, angle: 45, color: '#ffd60a', opacity: 85, scale: 320, blend: 1 })]],
  ['Checks', [e('patternOverlay', { pattern: 2, color: '#000000', opacity: 35, scale: 180 })]],
  ['Race flag', [e('patternOverlay', { pattern: 2, color: '#000000', opacity: 80, scale: 360 }, { moveX: 'time * 160' })]],
  ['Fishing net', [e('patternOverlay', { pattern: 3, angle: 45, opacity: 45 })]],
  ['Zigzag', [e('patternOverlay', { pattern: 4, color: '#ffd23f', opacity: 70, scale: 160 })]],
  ['Moving zigzag', [e('patternOverlay', { pattern: 4, color: '#37e8ff', opacity: 70, scale: 240 }, { moveY: 'time * 120' })]],
  ['White grid', [e('grid', { size: 90, border: 2, opacity: 45 })]],
  ['Neon grid', [e('grid', { size: 120, border: 4, color: '#2bf0ff', opacity: 90 }), e('glow', { threshold: 82, radius: 18, intensity: 0.7 })]],
  ['Turning grid', [e('grid', { size: 140, border: 3, opacity: 50 }, { angle: 'time * 12' })]],
  ['Radio waves', [e('radioWaves', { frequency: 1.2, speed: 340 }, null, mid)]],
  ['Pink radio waves', [e('radioWaves', { frequency: 2.4, speed: 520, width: 12, color: '#ff4fd8' }, null, mid)]],
  ['Fine radio waves', [e('radioWaves', { frequency: 8, speed: 240, width: 2, color: '#ffe08a' }, null, mid)]],
  ['Bubbles pattern', [e('cellPattern', { kind: 0, size: 110, blend: 3 }, { evolution: 'time * 90' })]],
  ['Crystal pattern', [e('cellPattern', { kind: 1, size: 150, blend: 3 }, { evolution: 'time * 60' })]],
  ['Plates pattern', [e('cellPattern', { kind: 2, size: 120, blend: 1, brightness: 35 }, { evolution: 'time * 50' })]],
  ['Marble veins', [e('fractalNoise', { scale: 260, contrast: 260, complexity: 6, blend: 3 }, { evolution: 'time * 20' })]],
  ['Clouds over it', [e('fractalNoise', { scale: 420, contrast: 150, complexity: 6, blend: 2, brightness: -30 }, { evolution: 'time * 30', offsetX: 'time * 60' })]],
  ['Four soft colours', [e('fourColorGradient', { mode: 4, opacity: 90 }, null, { p1: [0.1, 0.1], p2: [0.9, 0.1], p3: [0.1, 0.9], p4: [0.9, 0.9] })]],
  ['Four strong colours', [e('fourColorGradient', { mode: 3, opacity: 90 }, null, { p1: [0.1, 0.1], p2: [0.9, 0.1], p3: [0.1, 0.9], p4: [0.9, 0.9] })]],
  ['Sunset tint', [e('fourColorGradient', { mode: 2, opacity: 60, c1: '#3a1c71', c2: '#d76d77', c3: '#ff7a1a', c4: '#ffd36b' }, null, { p1: [0.2, 0], p2: [0.8, 0], p3: [0.2, 1], p4: [0.8, 1] })]],
  ['Moving colours', [e('fourColorGradient', { mode: 4, opacity: 100 }, { p1X: 'value + Math.sin(time) * 500', p4X: 'value - Math.sin(time * 1.3) * 500', p2Y: 'value + Math.cos(time) * 300' }, { p1: [0.2, 0.2], p2: [0.8, 0.2], p3: [0.2, 0.8], p4: [0.8, 0.8] })]],
  ['Hand scribble', [e('scribble', { spacing: 26, width: 4, opacity: 70 })]],
  ['Yellow scribble', [e('scribble', { color: '#ffd60a', spacing: 40, width: 9, variation: 70 })]],
]);

/* ---- whole scenes ----------------------------------------------------------------------------- */

add('scene', 'Moods & scenes', 'several effects that set a mood', [
  ['Horror night', [e('lumetri', { exposure: -0.5, saturation: 45, temperature: -14, contrast: 20, vignette: -2.4 }), e('fogDrift', { amount: 45, floor1: 40, color: '#8fa3a0' }), e('exposure', {}, { exposure: 'wiggle(11, 0.25)' })]],
  ['Haunted tape', [e('blackWhite', { tint: '#d9f2dd' }), e('sliceShift', { kind: 1, count: 50, amount: 30, speed: 3 }), e('addGrain', { intensity: 1.6 }), e('vignette', { amount: 80 })]],
  ['Love story', [e('lumetri', { exposure: 0.2, temperature: 14, tint: 12, faded: 12 }), e('bokehLights', { shape: 2, c1: '#ff7a9c', c2: '#ffd0dc', bright: 70, amount: 35 })]],
  ['Wedding dream', [e('lumetri', { exposure: 0.25, faded: 14, saturation: 90 }), e('bloom', { threshold: 50, radius: 120, intensity: 0.8 }), e('confetti', { c1: '#ffffff', c2: '#ffe3ea', c3: '#f8d7a8', shape: 3, amount: 30, fall: 130 })]],
  ['Birthday', [e('vibrance', { vibrance: 40 }), e('confetti', { amount: 45 }), e('bokehLights', { amount: 30, bright: 45 })]],
  ['Diwali night', [e('lumetri', { exposure: -0.25, temperature: 24, contrast: 12 }), e('bokehLights', { c1: '#ffb02e', c2: '#ff6b1a', amount: 60, bright: 90 }), e('sparkles', { only: 0, color: '#ffe08a', amount: 40 })]],
  ['Holi party', [e('vibrance', { vibrance: 70 }), e('fogDrift', { color: '#ff2f92', amount: 55, size: 300 }), e('confetti', { c1: '#ff2f92', c2: '#ffd23f', c3: '#21d07a', shape: 1, size: 12, amount: 80, fall: 200 })]],
  ['Eid evening', [e('lumetri', { exposure: -0.15, temperature: -6 }), e('photoFilter', { color: '#0fa37a', density: 22 }), e('bokehLights', { shape: 3, c1: '#ffe08a', c2: '#c9ffe6', amount: 35, bright: 85 })]],
  ['Christmas', [e('lumetri', { temperature: 12 }), e('snow', { amount: 50, size: 6 }), e('bokehLights', { c1: '#ff3b3b', c2: '#35e07a', amount: 45, bright: 70 })]],
  ['New year', [e('lumetri', { exposure: -0.3 }), e('confetti', { c1: '#ffd76a', c2: '#fff0b8', c3: '#c8973a', amount: 60 }), e('sparkles', { only: 0, amount: 55, size: 90 })]],
  ['Patriotic', [e('fourColorGradient', { mode: 2, opacity: 38, c1: '#ff9933', c2: '#ff9933', c3: '#138808', c4: '#138808' }, null, { p1: [0.2, 0], p2: [0.8, 0], p3: [0.2, 1], p4: [0.8, 1] }), e('confetti', { c1: '#ff9933', c2: '#ffffff', c3: '#138808', amount: 45 })]],
  ['Gym energy', [e('lumetri', { contrast: 30, saturation: 80, vignette: -1.4 }), e('sharpen', { amount: 60 }), e('transform', { scale: 104 }, { scale: '104 + 9 * Math.exp(-((time * 2) % 1) * 6)' })]],
  ['Street racing', [e('lumetri', { contrast: 22, saturation: 130, temperature: -10 }), e('anamorphic', { threshold: 78, length: 520, intensity: 1.4 }), e('speedLines', { kind: 1, hole: 62, opacity: 45 })]],
  ['Gaming stream', [e('vibrance', { vibrance: 50 }), e('edgeGlow', { rainbow: 1, intensity: 1.2 }), e('scanlines', { count: 360, intensity: 18 })]],
  ['Retro arcade', [e('mosaic', { h: 160, v: 90 }), e('posterize', { levels: 7 }), e('scanlines', { count: 180, intensity: 45 }), e('lensDistortion', { amount: 22, zoom: 108 }), e('glow', { threshold: 55, radius: 24, intensity: 0.8 })]],
  ['Robot eyes', [e('gradientMap', { ramp: ramp('#120000', '#c1121f', '#ffd0c8') }), e('grid', { size: 160, border: 2, color: '#ff4a3d', opacity: 45 }), e('scanlines', { count: 300, intensity: 30 })]],
  ['Drone screen', [e('lumetri', { saturation: 60, contrast: 12 }), e('grid', { size: 540, border: 2, opacity: 50 }), e('vignette', { amount: 45 }), e('handheld', { amount: 5, speed: 0.5 })]],
  ['Space ship window', [e('starFlight', { amount: 70, dark: 45, speed: 2 }), e('shapeFrame', { shape: 1, back: 1, fill: '#1a1f29', width: 26, color: '#4d5766', size: 96 })]],
  ['Fairy tale', [e('lumetri', { exposure: 0.2, tint: 14, faded: 10, saturation: 112 }), e('sparkles', { only: 0, amount: 50, color: '#fff2b8' }), e('bloom', { threshold: 48, radius: 110, intensity: 0.9, tint: '#ffd6f2' })]],
  ['Memory', [e('blackWhite', { amount: 55, tint: '#f5e3c4' }), e('gaussianBlur', { blurriness: 3 }), e('bloom', { threshold: 45, radius: 120, intensity: 0.9 }), e('vignette', { amount: 50 })]],
  ['Bad dream', [e('waveWarp', { height: 20, width: 700, speed: 0.5 }), e('hueSaturation', { saturation: -30 }, { hue: 'Math.sin(time) * 50' }), e('echo', { echoes: 4, decay: 0.7, operator: 1 })]],
  ['Dizzy', [e('waveWarp', { height: 26, width: 800, speed: 0.6 }), e('chromaticAberration', { kind: 1 }, { amount: '18 + Math.sin(time * 2) * 16', angle: 'time * 60' })]],
  ['Bullet time', [e('blackWhite', { amount: 70, tint: '#cfe6ff' }), e('radialBlur', { amount: 14, kind: 1 }, null, mid), e('echo', { echoes: 4, echoTime: -0.07, decay: 0.6, operator: 1 })]],
  ['Desert heat', [e('lumetri', { temperature: 38, exposure: 0.2, saturation: 108 }), e('turbulentDisplace', { amount: 12, size: 50, complexity: 2 }, { evolution: 'time * 220' }), e('lightRays', { length: 60, threshold: 70, intensity: 0.6, tint: '#ffd9a0' }, null, { center: [0.5, -0.1] })]],
  ['Winter window', [e('lumetri', { temperature: -24, faded: 10 }), e('snow', { amount: 60 }), e('vignette', { amount: 60, softness: 90 }), e('crystalFacets', { size: 60, bend: 5, split: 2, shine: 22, speed: 0 })]],
  ['Rainy romance', [e('lumetri', { temperature: 10, exposure: -0.15, faded: 10 }), e('rain', { amount: 55, opacity: 35 }), e('bokehLights', { amount: 40, bright: 60, c1: '#ffb86b', c2: '#ff7a9c' })]],
  ['Volcano', [e('gradientMap', { ramp: ramp('#0a0202', '#a11a06', '#ffcf5c'), blend: 45 }), e('fireRise', { height: 55 }), e('snow', { color: '#6a6a6a', amount: 40, size: 5, speed: 80 })]],
  ['Underground club', [e('lumetri', { exposure: -0.4, contrast: 20 }), e('discoLights', { palette: 1, dark: 35 }), e('fogDrift', { color: '#6a4dff', amount: 40, floor1: 50 })]],
  ['Concert', [e('discoLights', { palette: 0, dark: 45, size: 420 }), e('lightRays', { length: 70, threshold: 72, intensity: 0.7 }, null, { center: [0.5, -0.05] }), e('confetti', { amount: 25 })]],
  ['Luxury', [e('lumetri', { contrast: 18, saturation: 72, temperature: 8, vignette: -1.6 }), e('sparkles', { color: '#ffd98a', amount: 30, only: 80, size: 110 }), e('letterbox', { ratio: 2 })]],
  ['Product launch', [e('lumetri', { contrast: 16, exposure: -0.1, temperature: -8 }), e('anamorphic', { threshold: 80, length: 700, intensity: 1.2 }), e('bloom', { threshold: 65, radius: 70, intensity: 0.6 })]],
  ['Tech demo', [e('lumetri', { temperature: -12, contrast: 12 }), e('grid', { size: 72, border: 1, color: '#6bb8ff', opacity: 30 }), e('edgeGlow', { rainbow: 0, color: '#3a9dff', intensity: 1.2 })]],
  ['Food close-up', [e('lumetri', { exposure: 0.15, contrast: 14, saturation: 128, temperature: 12 }), e('sharpen', { amount: 40 }), e('vignette', { amount: 30 })]],
  ['Travel diary', [e('lumetri', { temperature: 14, saturation: 116, faded: 12 }), e('shapeFrame', { shape: 10, back: 1, fill: '#c9a77a', width: 18, color: '#fffaf0', size: 88 })]],
  ['Detective story', [e('blackWhite'), e('lumetri', { contrast: 34, vignette: -2 }), e('rain', { amount: 60, opacity: 40 }), e('addGrain', { intensity: 1 })]],
  ['Comic hero', [e('cartoon', { levels: 5, edges: 90, width: 3 }), e('vibrance', { vibrance: 70 }), e('speedLines', { hole: 55, opacity: 80, color: '#fff3a0' })]],
  ['Anime spring', [e('bilateralBlur', { radius: 10, threshold: 16 }), e('lumetri', { exposure: 0.25, saturation: 126, temperature: -4 }), e('confetti', { c1: '#ffd3e2', c2: '#ffb3cc', c3: '#ffffff', shape: 3, fall: 160, amount: 40 })]],
  ['Lo-fi room', [e('lumetri', { temperature: 18, faded: 22, saturation: 84, tint: 10 }), e('scanlines', { count: 360, intensity: 14 }), e('addGrain', { intensity: 0.7 }), e('rain', { amount: 25, opacity: 22 })]],
  ['Meditation', [e('lumetri', { faded: 18, temperature: 6, saturation: 80 }), e('aurora', { c1: '#ffd9a0', c2: '#c7a6ff', amount: 45, height: 110, speed: 0.3 })]],
  ['Ancient legend', [e('lumetri', { temperature: 30, faded: 12, saturation: 74, vignette: -2 }), e('snow', { color: '#ffcf7a', amount: 30, size: 4, speed: 50, sway: 60 }), e('letterbox', { ratio: 2.39 })]],
]);

add('season', 'Time of day & seasons', 'changes the hour or the season of the picture', [
  ['Day for night', [e('lumetri', { exposure: -1, temperature: -34, saturation: 62, contrast: 12, vignette: -1.6 })]],
  ['Blue hour', [e('lumetri', { exposure: -0.35, temperature: -28, tint: 8, saturation: 88 }), e('bloom', { threshold: 60, radius: 80, intensity: 0.5 })]],
  ['First light', [e('lumetri', { exposure: 0.1, temperature: 16, tint: 10, faded: 16 }), e('fogDrift', { amount: 40, floor1: 30, color: '#ffe6d2' })]],
  ['Hard midday', [e('lumetri', { exposure: 0.3, contrast: 28, saturation: 112 }), e('sharpen', { amount: 35 })]],
  ['Last sun', [e('lumetri', { exposure: -0.1, temperature: 42, tint: 8, saturation: 116 }), e('lightRays', { length: 65, threshold: 72, intensity: 0.7, tint: '#ffb066' }, null, { center: [0.95, 0.2] })]],
  ['Full moon', [e('lumetri', { exposure: -0.7, temperature: -26, saturation: 40, contrast: 16 }), e('fogDrift', { amount: 30, floor1: 50, color: '#a9bddb' }), e('sparkles', { only: 0, amount: 18, size: 30, color: '#dfe9ff' })]],
  ['Monsoon', [e('lumetri', { exposure: -0.2, temperature: -10, saturation: 82 }), e('rain', { amount: 80, opacity: 45 }), e('fogDrift', { amount: 35, color: '#b8c4c9' })]],
  ['Deep winter', [e('lumetri', { exposure: 0.15, temperature: -26, saturation: 56 }), e('snow', { amount: 70, size: 8 }), e('fogDrift', { amount: 35, color: '#eef5ff' })]],
  ['Spring blossom', [e('lumetri', { exposure: 0.2, tint: 14, saturation: 108, faded: 8 }), e('confetti', { shape: 3, c1: '#ffc1d8', c2: '#ffffff', c3: '#ff9dc0', amount: 35, fall: 120 })]],
  ['High summer', [e('lumetri', { exposure: 0.25, temperature: 22, saturation: 128 }), e('turbulentDisplace', { amount: 5, size: 60, complexity: 1 }, { evolution: 'time * 160' })]],
  ['October', [e('lumetri', { temperature: 26, saturation: 92, contrast: 10, faded: 8 }), e('confetti', { shape: 3, c1: '#d9651b', c2: '#a63a14', c3: '#e8b23a', amount: 30, fall: 150 })]],
  ['Power cut', [e('lumetri', { exposure: -0.9, temperature: 20, saturation: 60 }), e('spotlight', { cone: 24, ambient: 10, softness: 80, color: '#ffd9a0' }, { toX: 'value + Math.sin(time * 0.9) * 420' }, { from: [0.5, 1.1], to: [0.5, 0.45] })]],
]);

/* ---- fills for words and shapes ---------------------------------------------------------------- */

const across = { start: [0.5, 0.36], end: [0.5, 0.64] }, along = { start: [0.2, 0.5], end: [0.8, 0.5] };
add('fill', 'Text fills', 'a new fill for words, stickers and shapes', rows(`
Sunrise fill|#ff5f6d #ffc371
Ocean fill|#2193b0 #6dd5ed
Violet fill|#8e2de2 #4a00e0
Peach fill|#ed4264 #ffedbc
Mint fill|#00b09b #96c93d
Royal fill|#141e30 #3a7bd5
Bubblegum fill|#ff6fd8 #3813c2
Lime fill|#f4ff61 #a8ff3e
Rose gold fill|#f7d9cf #b76e79
Fire fill|#ffe259 #ff2a00
Ice fill|#ffffff #74c7ff
Chocolate fill|#c79a6b #3b1f0f
Saffron fill|#ffcf4d #ff6a00
Emerald fill|#7dffb8 #00704a
Night fill|#8a9bff #1a1147
Candy fill|#ff9a9e #fad0c4
`).map(([name, c], i) => { const [startColor, endColor] = c.split(' '); return [name, [e('gradientRamp', { startColor, endColor }, null, i % 2 ? along : across)]]; }));
add('fill', 'Text fills', 'a moving fill for words, stickers and shapes', [
  ['Running rainbow', [e('colorama', { source: 6, palette: 0 }), e('gradientRamp', { startColor: '#000000', endColor: '#ffffff' }, null, along), e('colorama', { palette: 0, speed: 0.4 })]],
  ['Running gold', [e('gradientRamp', { startColor: '#000000', endColor: '#ffffff' }, null, along), e('colorama', { palette: 3, speed: 0.35, cycles: 2, c1: '#8a5a12', c2: '#ffe9a8', c3: '#c98a22', c4: '#fff6d8' })]],
  ['Running neon', [e('gradientRamp', { startColor: '#000000', endColor: '#ffffff' }, null, along), e('colorama', { palette: 3, speed: 0.5, cycles: 2, c1: '#ff2bd6', c2: '#7a5cff', c3: '#22e1ff', c4: '#ff2bd6' }), e('glow', { threshold: 40, radius: 26, intensity: 1 })]],
  ['Cloud fill', [e('fractalNoise', { scale: 120, contrast: 170 }, { evolution: 'time * 60', offsetX: 'time * 80' })]],
  ['Fire letters', [e('fractalNoise', { scale: 90, contrast: 190 }, { evolution: 'time * 120', offsetY: 'time * 260' }), e('gradientMap', { ramp: ramp('#5a0500', '#ff4a00', '#ffe45c', '#ffffff') }), e('glow', { threshold: 45, radius: 30, intensity: 1, tint: '#ff8a3a' })]],
  ['Water letters', [e('fractalNoise', { scale: 110, contrast: 170 }, { evolution: 'time * 90' }), e('gradientMap', { ramp: ramp('#003a7a', '#1f9fe0', '#c8f7ff') })]],
  ['Lava letters', [e('cellPattern', { kind: 1, size: 60 }, { evolution: 'time * 80' }), e('gradientMap', { ramp: ramp('#ffe066', '#ff4a00', '#2a0500') })]],
  ['Striped letters', [e('patternOverlay', { pattern: 1, angle: 45, color: '#ff2d92', opacity: 100, scale: 60 }, { moveX: 'time * 30' })]],
  ['Dotted letters', [e('patternOverlay', { pattern: 0, color: '#0a84ff', opacity: 100, scale: 50 })]],
  ['Chrome letters', [e('gradientRamp', { startColor: '#ffffff', endColor: '#0d1220' }, null, across), e('colorama', { palette: 3, cycles: 1.6, c1: '#1b2230', c2: '#e9f1fb', c3: '#5d6b80', c4: '#ffffff' }), e('bevel', { size: 8 })]],
]);

/* ---- outlines and shadows (words, stickers, cut-out people) ------------------------------------ */

add('edge', 'Outline & shadow', 'for text, stickers and cut-out people', [
  ...rows(`
White outline|#ffffff 10
Black outline|#000000 10
Yellow outline|#ffd60a 12
Red outline|#ff3b30 12
Blue outline|#0a84ff 12
Green outline|#30d158 12
Pink outline|#ff4fa8 12
Purple outline|#a24dff 12
Thick white sticker|#ffffff 26
Thick black sticker|#0a0a0a 26
`).map(([name, c]) => { const [color, size] = c.split(' '); return [name, [e('stroke', { color, size: +size }), ...(+size > 20 ? [e('dropShadow', { opacity: 45, distance: 12, softness: 22 })] : [])]]; }),
  ['Double outline', [e('stroke', { color: '#ffffff', size: 9 }), e('stroke', { color: '#ff2d92', size: 9 })]],
  ['Triple outline', [e('stroke', { color: '#ffffff', size: 8 }), e('stroke', { color: '#0a84ff', size: 8 }), e('stroke', { color: '#ffd60a', size: 8 })]],
  ['Rainbow outline', [e('stroke', { color: '#ff3b30', size: 7 }), e('stroke', { color: '#ffcc00', size: 7 }), e('stroke', { color: '#34c759', size: 7 }), e('stroke', { color: '#0a84ff', size: 7 })]],
  ['Neon outline, pink', [e('stroke', { color: '#ff4fd8', size: 6 }), e('glow', { threshold: 40, radius: 36, intensity: 1.8, tint: '#ff4fd8' })]],
  ['Neon outline, blue', [e('stroke', { color: '#38d9ff', size: 6 }), e('glow', { threshold: 40, radius: 36, intensity: 1.8, tint: '#38d9ff' })]],
  ['Neon outline, green', [e('stroke', { color: '#4dff7a', size: 6 }), e('glow', { threshold: 40, radius: 36, intensity: 1.8, tint: '#4dff7a' })]],
  ['Flickering outline', [e('stroke', { color: '#ffffff', size: 7 }, { opacity: '(Math.floor(time * 12) % 3) ? 100 : 25' })]],
  ['Outline only', [e('stroke', { color: '#ffffff', size: 6, only: 1 })]],
  ['Soft shadow', [e('dropShadow', { opacity: 50, distance: 16, softness: 40 })]],
  ['Hard shadow', [e('dropShadow', { opacity: 100, distance: 14, softness: 0 })]],
  ['Pink hard shadow', [e('dropShadow', { opacity: 100, distance: 14, softness: 0, color: '#ff2d92' })]],
  ['Yellow hard shadow', [e('dropShadow', { opacity: 100, distance: 14, softness: 0, color: '#ffd60a' })]],
  ['Floating shadow', [e('dropShadow', { opacity: 40, direction: 180, distance: 60, softness: 60 })]],
  ['Glowing shadow', [e('dropShadow', { opacity: 100, distance: 0, softness: 60, color: '#6b8cff' })]],
  ['Long shadow', [e('longShadow')]],
  ['Long shadow, solid', [e('longShadow', { opacity: 100, fade: 0, color: '#1f2a44', length: 90 })]],
  ['Long shadow, very long', [e('longShadow', { length: 700, fade: 100, opacity: 60 })]],
  ['Two-colour split shadow', [e('dropShadow', { opacity: 100, distance: 9, softness: 0, direction: 90, color: '#ff2d55' }), e('dropShadow', { opacity: 100, distance: 9, softness: 0, direction: 270, color: '#25f4ee' })]],
  ['Raised', [e('bevel', { size: 14 })]],
  ['Raised, soft', [e('bevel', { size: 34, depth: 70, shadeOpacity: 35 })]],
  ['Pressed in', [e('innerShadow', { distance: 14, softness: 24, opacity: 75 })]],
  ['Glow inside', [e('innerGlow', { size: 40, intensity: 1.4 })]],
  ['Gold letters', [e('gradientRamp', { startColor: '#fff3b8', endColor: '#a86b10' }, null, { start: [0.5, 0.35], end: [0.5, 0.65] }), e('bevel', { size: 10 }), e('dropShadow', { opacity: 60, distance: 10, softness: 18 })]],
  ['Silver letters', [e('gradientRamp', { startColor: '#ffffff', endColor: '#6b7684' }, null, { start: [0.5, 0.35], end: [0.5, 0.65] }), e('bevel', { size: 10 }), e('dropShadow', { opacity: 60, distance: 10, softness: 18 })]],
  ['Torn edges', [e('roughenEdges', { border: 14, scale: 40 })]],
  ['Shaking torn edges', [e('roughenEdges', { border: 12, scale: 34 }, { evolution: 'Math.floor(time * 8) * 60' }), e('stroke', { color: '#ffffff', size: 6 })]],
  ['Satin', [e('satin', { color: '#000000', opacity: 45 })]],
  ['Solid white', [e('fill', { color: '#ffffff' })]],
  ['Black shape', [e('fill', { color: '#000000' })]],
]);

const byId = new Map(EFFECT_LOOKS.map((l) => [l.id, l]));
export const effectLookOf = (id) => byId.get(id);
/** The look categories in the order they are listed: [id, label]. */
export const LOOK_CATEGORIES = [...new Set(EFFECT_LOOKS.map((l) => l.cat))].map((c) => [c, c]);
/** A look's settings for one effect, with its places turned into the frame's own pixels. */
export function lookParams(effect, size) {
  const out = structuredClone(effect.params || {});
  for (const [key, [x, y]] of Object.entries(effect.points || {})) Object.assign(out, { [`${key}X`]: Math.round(x * size.width), [`${key}Y`]: Math.round(y * size.height) });
  return out;
}
