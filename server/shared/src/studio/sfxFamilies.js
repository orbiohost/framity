/*
 * The big library of sound effects, as families: every "what" (a) of a family is made in every "way" (b).
 * This is only the list (names, lengths and settings); sfxMakers.js makes them with the same settings.
 * An id is family_what_way and never changes: projects and favourites keep it.
 *
 *   [family, category, { name(a, b), about, s: seconds, start: its moment is the start, maker }, a: [[name, settings]], b: [[name, settings]]]
 *   settings.s sets the length, settings.x multiplies it
 */
const TIMBRES = [['marimba', { v: 'wood' }], ['glass', { v: 'glass' }], ['soft', { v: 'sine' }], ['electric', { v: 'electric' }], ['flute', { v: 'flute' }], ['retro', { v: 'retro' }], ['bubble', { v: 'bubble' }]];
const LENGTHS = (...list) => list.map((s) => [`${s} seconds`, { s }]);

export const FAMILIES = [
  // ---- whooshes ----
  ['air', 'whoosh', { name: (a, b) => `${a} whoosh, ${b}`, about: 'something moves past: transitions, titles flying in', s: 0.9 }, [
    ['Paper', { c: 'white', lo: 1800, hi: 6200, q: 0.6 }], ['Silk', { c: 'pink', lo: 500, hi: 2200, q: 0.5 }], ['Steel', { c: 'pink', lo: 1300, hi: 5200, q: 6 }], ['Cloth', { c: 'brown', lo: 180, hi: 950, q: 0.8 }],
    ['Windy', { c: 'pink', lo: 240, hi: 1300, q: 2.4 }], ['Arrow', { c: 'white', lo: 3200, hi: 9500, q: 3 }], ['Heavy', { c: 'brown', lo: 60, hi: 320, q: 0.9 }], ['Breathy', { c: 'pink', lo: 900, hi: 2600, q: 1.3 }], ['Hollow', { c: 'pink', lo: 380, hi: 900, q: 9 }],
  ], [
    ['rising', { m: 'up' }], ['falling', { m: 'down' }], ['passing by', { m: 'pass', x: 1.4 }], ['left to right', { m: 'lr' }], ['short', { m: 'pass', x: 0.42 }], ['slow', { m: 'pass', x: 2.4 }], ['fluttering', { m: 'flutter', x: 1.3 }], ['twice', { m: 'twice', x: 1.2 }], ['into a stop', { m: 'stop' }],
  ]],
  ['rotor', 'whoosh', { name: (a, b) => `${a}, ${b}`, about: 'something turning in the air: rotations, wheels, spinning logos', s: 1.8 }, [
    ['Swinging rope', { lo: 300, hi: 1500, q: 1.4, c: 'pink' }], ['Turning blade', { lo: 1500, hi: 6000, q: 3, c: 'white' }], ['Spinning fan', { lo: 160, hi: 700, q: 1, c: 'brown' }], ['Twirling stick', { lo: 700, hi: 2600, q: 5, c: 'pink' }], ['Helicopter blades', { lo: 70, hi: 380, q: 0.8, c: 'brown' }],
  ], [['slow', { r: [3, 3] }], ['fast', { r: [9, 9] }], ['speeding up', { r: [2, 14] }], ['slowing down', { r: [13, 2] }], ['very fast', { r: [19, 19] }]]],
  ['synthwhoosh', 'whoosh', { name: (a, b) => `${a} sweep, ${b}`, about: 'a sweep with a note in it: tech, games, modern product videos', s: 1 }, [
    ['Saw', { w: 'saw', n: [45, 52, 57], f: 5000 }], ['Square', { w: 'square', n: [48, 60], f: 2600 }], ['Choir', { w: 'saw', n: [57, 60, 64, 69], f: 1300, vowel: true }], ['Glassy', { w: 'sine', n: [76, 83, 88], f: 9000 }], ['Bass', { w: 'saw', n: [28, 40], f: 700 }], ['Bent', { w: 'triangle', n: [50, 51, 57], f: 4000 }],
  ], [['up', { m: [0.5, 2] }], ['down', { m: [2, 0.5] }], ['up and down', { m: [0.7, 1.8, 0.7], x: 1.4 }], ['short', { m: [0.8, 1.6], x: 0.45 }], ['long and wide', { m: [0.5, 1, 2.2], x: 2.4 }]]],

  // ---- hits ----
  ['impact', 'hit', { name: (a, b) => `${a} hit, ${b}`, about: 'something lands: titles, reveals, hard cuts', s: 1, start: true }, [
    ['Deep', { f: 95, to: 34, d: 0.9, dirt: 1.6, n: 400, g: 0.7 }], ['Tight', { f: 240, to: 70, d: 0.22, dirt: 2, n: 2600, g: 0.9 }], ['Distorted', { f: 170, to: 48, d: 0.6, dirt: 9, n: 1800, g: 1.2 }], ['Wooden', { f: 330, to: 190, d: 0.16, dirt: 1.2, n: 1300, g: 0.8, m: [410, 890, 1420] }],
    ['Muffled', { f: 120, to: 55, d: 0.45, dirt: 1, n: 260, g: 1.3 }], ['Giant', { f: 80, to: 26, d: 1.4, dirt: 4, n: 900, g: 1.8 }], ['Hollow', { f: 210, to: 120, d: 0.5, dirt: 1, n: 600, g: 0.5, m: [262, 415, 700] }], ['Cracking', { f: 180, to: 60, d: 0.35, dirt: 3, n: 6500, g: 1.7 }],
  ], [['dry', { r: 0, x: 0.8 }], ['in a small room', { r: 0.25, l: 0.45 }], ['in a hall', { r: 0.4, l: 1.8, x: 2.2 }], ['in a cathedral', { r: 0.6, l: 3.6, x: 3.8 }], ['double', { at: [0, 0.16], r: 0.1, l: 0.5, x: 1.2 }], ['three times', { at: [0, 0.22, 0.44], r: 0.15, l: 0.6, x: 1.5 }], ['with a bass tail', { sub: true, r: 0.1, l: 0.8, x: 2 }], ['backwards', { back: true, r: 0, x: 1.1 }]]],
  ['metal', 'hit', { name: (a, b) => `${a}, ${b}`, about: 'struck metal: sport, action, workshops, hard logos', s: 1.6, start: true }, [
    ['Anvil', { f: 1150, p: [1, 1.51, 2.27, 3.41, 4.6], d: 1.1 }], ['Iron pipe', { f: 390, p: [1, 2.76, 5.4, 8.93], d: 1.2 }], ['Frying pan', { f: 560, p: [1, 1.34, 1.87, 2.9, 4.1], d: 0.6 }], ['Gong', { f: 96, p: [1, 1.48, 2.1, 2.67, 3.4, 4.7, 6.1], d: 1.9 }], ['Steel plate', { f: 240, p: [1, 1.18, 1.93, 2.45, 3.86, 5.2], d: 1.3 }],
    ['Railing', { f: 310, p: [1, 2.1, 3.7, 6.4], d: 1.5 }], ['Tin can', { f: 880, p: [1, 1.7, 2.3, 3.9], d: 0.22 }], ['Sword', { f: 1900, p: [1, 1.62, 2.41, 3.3, 4.2], d: 1.4 }], ['Coin on a table', { f: 3700, p: [1, 1.52, 2.05], d: 0.5 }], ['Manhole cover', { f: 175, p: [1, 1.4, 2.3, 3.1, 4.9], d: 0.8 }],
  ], [['light', { h: 0.25 }], ['hard', { h: 1.6 }], ['stopped by hand', { h: 0.9, damp: 0.16, x: 0.45 }], ['in a hall', { h: 0.8, r: 0.45, l: 2.4, x: 1.8 }], ['rolling to a stop', { h: 0.5, roll: true, x: 1.2 }], ['scraped', { h: 0, scrape: true }]]],
  ['wood', 'hit', { name: (a, b) => `${a}, ${b}`, about: 'wood and furniture: something put down, moved or shut', s: 0.7, start: true }, [
    ['Box', { m: [210, 380, 610], d: 0.12, n: 900 }], ['Door', { m: [96, 172, 305, 540], d: 0.2, n: 1500 }], ['Plank', { m: [330, 905, 1770], d: 0.16, n: 2400 }], ['Crate', { m: [150, 260, 470, 820], d: 0.14, n: 1900, loose: true }], ['Bamboo', { m: [620, 1720, 3300], d: 0.13, n: 3000 }], ['Table', { m: [125, 290, 420], d: 0.18, n: 700 }],
  ], [['one knock', { at: [0] }], ['two knocks', { at: [0, 0.19] }], ['dropped', { at: [0, 0.13, 0.21, 0.255], fall: true }], ['slammed', { at: [0], hard: true, x: 1.5 }], ['from the next room', { at: [0, 0.2, 0.4], far: true, x: 1.4 }]]],
  ['shatter', 'hit', { name: (a, b) => `${a}, ${b}`, about: 'glass and china: breaking a rule, an old way ending', s: 1.4, start: true }, [
    ['Small glass', { lo: 3400, hi: 9500, n: 26 }], ['Bottle', { lo: 1500, hi: 6000, n: 34, body: 620 }], ['Window', { lo: 1800, hi: 8000, n: 80, body: 240 }], ['Crystal', { lo: 4200, hi: 12000, n: 40 }], ['Plate', { lo: 1100, hi: 3800, n: 24, body: 900 }], ['Light bulb', { lo: 5000, hi: 13000, n: 18, body: 1500 }],
  ], [['cracking', { n: 0.3, spread: 0.1, x: 0.4 }], ['smashed', { n: 1, spread: 0.6 }], ['falling pieces', { n: 1.2, spread: 1.6, soft: true, x: 1.7 }], ['in slow motion', { n: 1, spread: 2.2, slow: true, x: 2.4 }], ['swept up', { n: 1.6, spread: 0.9, soft: true, sweep: true }]]],
  ['sub', 'hit', { name: (a, b) => `${a} bass, ${b}`, about: 'felt more than heard: a drop, a deep moment', s: 1.6, start: true }, [
    ['Short', { f: [70, 48], x: 0.45 }], ['Long', { f: [52, 46, 42], x: 1.8 }], ['Falling', { f: [170, 60, 28] }], ['Wobbling', { f: [55, 50], wob: 6 }], ['Climbing', { f: [32, 48, 92] }], ['Gliding', { f: [60, 90, 45], x: 1.3 }],
  ], [['clean', { dirt: 1 }], ['warm', { dirt: 3 }], ['distorted', { dirt: 12 }], ['with a click', { dirt: 2, click: true }], ['in a tunnel', { dirt: 5, r: 0.9, x: 1.5 }]]],

  // ---- risers ----
  ['rise', 'riser', { name: (a, b) => `${a} riser, ${b}`, about: 'tension that grows to its end: before a reveal or a drop', s: 3 }, [
    ['Air', { k: 'noise', q: 1.4 }], ['Narrow air', { k: 'noise', q: 7 }], ['Siren', { k: 'tone', w: 'sine', n: [57], vib: 5 }], ['String', { k: 'tone', w: 'saw', n: [50, 53, 57, 62], f: 4500 }], ['Digital', { k: 'tone', w: 'square', n: [45, 57], crush: true, f: 8000 }], ['Bass', { k: 'tone', w: 'saw', n: [26, 38], f: 1400 }], ['Engine', { k: 'tone', w: 'saw', n: [33, 33.4], f: 2400, trem: 24 }],
  ], [...LENGTHS(1, 2, 4, 6), ['stuttering', { s: 2.5, stutter: true }], ['with drums', { s: 3, drums: true }], ['cut before the end', { s: 2.6, gap: 0.35 }]]],
  ['backwards', 'riser', { name: (a, b) => `Backwards ${a}, ${b}`, about: 'played backwards into a cut: a new scene, a chorus', s: 2 }, [
    ['cymbal', { k: 'cymbal' }], ['piano', { k: 'tones', v: 'piano', n: [48, 55, 60, 64] }], ['bell', { k: 'tones', v: 'glass', n: [72, 79] }], ['snare', { k: 'snare' }], ['guitar', { k: 'tones', v: 'pluck', n: [40, 47, 52, 56, 59] }], ['gong', { k: 'gong' }],
  ], [...LENGTHS(1, 2, 3.5), ['dark', { s: 2, dark: true }], ['far away', { s: 2.4, r: 0.9 }]]],
  ['drop', 'riser', { name: (a, b) => `${a} fall, ${b}`, about: 'energy falls away: after the big moment', s: 2.5, start: true }, [
    ['Air', { k: 'noise', q: 1.3 }], ['Synth', { k: 'tone', w: 'saw', n: [50, 57], f: 5000 }], ['Siren', { k: 'tone', w: 'sine', n: [69], vib: 5 }], ['Bass', { k: 'tone', w: 'square', n: [38], f: 900 }], ['Digital', { k: 'tone', w: 'square', n: [57, 60], crush: true, f: 7000 }],
  ], [...LENGTHS(0.8, 2, 4), ['stuttering', { s: 2, stutter: true }], ['in a hall', { s: 3, r: 0.45 }]]],

  // ---- app and interface ----
  ['press', 'ui', { name: (a, b) => `${a} button, ${b}`, about: 'a button, key or switch: app demos, product videos', s: 0.2, start: true }, [
    ['Plastic', { f: 2700, b: 640, d: 0.022 }], ['Rubber', { f: 700, b: 210, d: 0.045 }], ['Metal', { f: 4200, b: 1500, d: 0.03, ring: [3100, 5200] }], ['Glass', { f: 5200, b: 2400, d: 0.02, ring: [2900] }], ['Wooden', { f: 1300, b: 420, d: 0.035, ring: [820] }], ['Paper', { f: 5600, b: 0, d: 0.03 }],
    ['Velvet', { f: 420, b: 300, d: 0.06 }], ['Hollow', { f: 1500, b: 330, d: 0.05, ring: [520] }], ['Crisp', { f: 7200, b: 900, d: 0.012 }], ['Deep', { f: 520, b: 110, d: 0.07 }],
  ], [['one press', { at: [[0, 1]] }], ['two presses', { at: [[0, 1], [0.13, 0.95]], s: 0.32 }], ['down and up', { at: [[0, 1], [0.085, 0.45, 1.4]], s: 0.26 }], ['light', { at: [[0, 0.5, 1.5]] }], ['firm', { at: [[0, 1, 0.7]], thump: true, s: 0.24 }], ['with an echo', { at: [[0, 1]], echo: 0.09, s: 0.5 }]]],
  ['cue', 'ui', { name: (a, b) => `${a}, ${b}`, about: 'a small answer of an app: chosen, opened, changed', s: 0.7, start: true, maker: 'motif' }, [
    ['One step up', { n: [76, 78] }], ['A third up', { n: [72, 76] }], ['A fifth up', { n: [72, 79] }], ['An octave up', { n: [72, 84] }], ['One step down', { n: [78, 76] }], ['A third down', { n: [76, 72] }], ['A fifth down', { n: [79, 72] }], ['An octave down', { n: [84, 72] }], ['Same note twice', { n: [79, 79] }], ['Three up', { n: [72, 76, 79] }], ['Three down', { n: [79, 76, 72] }],
  ], TIMBRES.map(([n, p]) => [n, { ...p, g: 0.075, d: 0.35 }])],
  ['slide', 'ui', { name: (a, b) => `${a} sliding ${b}`, about: 'a panel, card or menu moves on the screen', s: 0.5 }, [
    ['Drawer', { lo: 300, hi: 1100, q: 1.2, end: 260 }], ['Card', { lo: 1300, hi: 3800, q: 0.8, end: 900 }], ['Sheet', { lo: 2200, hi: 6000, q: 0.6, end: 0 }], ['Panel', { lo: 500, hi: 1900, q: 2.5, end: 420 }], ['Tile', { lo: 900, hi: 2400, q: 5, end: 1300 }],
  ], [['in', { m: 'up' }], ['out', { m: 'down' }], ['in quickly', { m: 'up', x: 0.5 }], ['out quickly', { m: 'down', x: 0.5 }], ['across slowly', { m: 'pass', x: 1.7 }]]],

  // ---- success and alerts ----
  ['chirp', 'alert', { name: (a, b) => `${a}, ${b}`, about: 'a message, a reminder, something finished', s: 1.5, start: true, maker: 'motif' }, [
    ['Good news', { n: [72, 76, 79, 84], g: 0.08 }], ['A question', { n: [74, 72, 81], g: 0.14 }], ['Reminder', { n: [79, 79, 84], g: 0.13 }], ['Gentle nudge', { n: [67, 72], g: 0.22 }], ['Hello', { n: [76, 72, 79], g: 0.12 }], ['Two taps', { n: [81, 81], g: 0.18 }], ['Rising star', { n: [67, 71, 74, 78, 83], g: 0.07 }], ['Falling star', { n: [88, 83, 79, 76, 71], g: 0.07 }],
    ['Morning', { n: [64, 71, 76, 80], g: 0.19 }], ['The answer', { n: [79, 74, 83], g: 0.1 }], ['Ping pong', { n: [84, 77, 84, 77], g: 0.12 }], ['Little fanfare', { n: [72, 72, 72, 79], g: 0.1 }],
  ], TIMBRES.map(([n, p]) => [n, { ...p, d: 0.75, r: 0.14 }])],
  ['alarm', 'alert', { name: (a, b) => `${a}, ${b}`, about: 'danger, a limit, wake up', s: 1.6, start: true }, [
    ['Beeper', { k: 'beep', f: 1000, w: 'square', r: 4 }], ['Siren', { k: 'siren', f: 620, to: 1150, w: 'triangle', r: 1.2 }], ['Buzzer', { k: 'beep', f: 130, w: 'saw', r: 2, duty: 0.75 }], ['Digital clock', { k: 'clock', f: 2050, w: 'square', r: 2 }], ['Submarine horn', { k: 'siren', f: 180, to: 330, w: 'saw', r: 0.9 }], ['Reactor alarm', { k: 'siren', f: 400, to: 800, w: 'square', r: 3 }], ['Phone ring', { k: 'trill', f: 1320, to: 1580, w: 'sine', r: 18 }], ['Old telephone', { k: 'bells', f: 1180, to: 1490, w: 'sine', r: 22 }],
  ], [['short', { x: 0.5 }], ['long', { x: 2.2 }], ['fast', { rate: 2 }], ['slow', { rate: 0.55, x: 1.6 }], ['far away', { far: true }]]],

  // ---- typing and writing ----
  ['keys', 'typing', { name: (a, b) => `${a} keyboard, ${b}`, about: 'somebody types: text, code, a search', s: 1.5, start: true }, [
    ['Laptop', { f: 2700, low: 480, d: 0.016 }], ['Mechanical', { f: 3400, low: 620, d: 0.026, two: true }], ['Clicky', { f: 5200, low: 760, d: 0.012, two: true }], ['Office', { f: 1900, low: 380, d: 0.028 }], ['Phone', { f: 1500, low: 900, d: 0.012, soft: true }], ['Wooden', { f: 1100, low: 300, d: 0.03 }], ['Toy', { f: 2400, low: 1300, d: 0.03, ring: true }],
  ], [['one key', { n: 1, s: 0.2 }], ['two keys', { n: 2, gap: 0.12, s: 0.35 }], ['a word', { n: 6, gap: 0.12, s: 0.95 }], ['a sentence', { n: 18, gap: 0.12, s: 2.6 }], ['very fast', { n: 24, gap: 0.065, s: 1.8 }], ['slow and careful', { n: 7, gap: 0.3, s: 2.4 }], ['the space bar', { n: 1, big: true, s: 0.25 }]]],
  ['write', 'typing', { name: (a, b) => `${a}, ${b}`, about: 'writing or drawing by hand: notes, sketches, signatures', s: 1 }, [
    ['Pencil', { f: 3300, q: 1.4, g: 420 }], ['Marker', { f: 1500, q: 4, g: 60, squeak: 2300 }], ['Chalk', { f: 2300, q: 2, g: 190, tap: true }], ['Fountain pen', { f: 5400, q: 2, g: 260 }], ['Crayon', { f: 1000, q: 1, g: 120 }], ['Paint brush', { f: 1900, q: 0.6, g: 30 }],
  ], [['one stroke', { l: [0.3], s: 0.4 }], ['a word', { l: [0.11, 0.09, 0.14, 0.1, 0.12], s: 0.8 }], ['a line of text', { l: [0.1, 0.12, 0.08, 0.13, 0.1, 0.09, 0.14, 0.1, 0.12, 0.11, 0.09, 0.15], s: 1.9 }], ['a circle', { l: [0.6], turn: true, s: 0.7 }], ['a tick', { l: [0.08, 0.2], s: 0.4 }], ['crossed out', { l: [0.16, 0.16, 0.16, 0.16, 0.16], hard: true, s: 1 }]]],

  // ---- pops and cartoon ----
  ['pops', 'pop', { name: (a, b) => `${a} pop, ${b}`, about: 'an icon, sticker or bubble appears', s: 0.3, start: true }, [
    ['Bubble', { f: [420, 1500], d: 0.075 }], ['Cork', { f: [640, 230], d: 0.09, n: 1100 }], ['Lip', { f: [260, 780, 420], d: 0.07, n: 700 }], ['Balloon', { f: [900, 160], d: 0.05, n: 3200, loud: true }], ['Chewing gum', { f: [190, 520], d: 0.12, n: 500 }], ['Water', { f: [950, 520, 2100], d: 0.13 }], ['Rubber', { f: [150, 330, 170], d: 0.14 }], ['Snappy', { f: [2900, 1300], d: 0.035, n: 6500 }],
  ], [['small', { p: 1.6, at: [0] }], ['medium', { p: 1, at: [0] }], ['big', { p: 0.55, at: [0], x: 1.5 }], ['double', { p: 1, at: [0, 0.11], step: 1.25, x: 1.2 }], ['a run of five', { p: 0.8, at: [0, 0.08, 0.16, 0.24, 0.32], step: 1.17, x: 2 }], ['with an echo', { p: 1, at: [0], echo: 0.12, x: 2.4 }]]],
  ['spring', 'pop', { name: (a, b) => `${a}, ${b}`, about: 'a joke, something bouncing or wobbling', s: 1, start: true }, [
    ['Small spring', { f: 330, w: 11, i: 2.2, r: 2 }], ['Big spring', { f: 105, w: 7, i: 3.5, r: 2 }], ['Wobbling ruler', { f: 82, w: 23, i: 1.2, r: 3, buzz: true }], ['Jaw harp', { f: 98, w: 5, i: 5, r: 1, buzz: true }], ['Rubber band', { f: 220, w: 16, i: 1, r: 1 }], ['Trampoline', { f: 60, w: 4, i: 1.4, r: 1.5 }],
  ], [['short', { x: 0.45 }], ['long', { x: 1.8 }], ['going up', { m: [0.7, 1.9] }], ['going down', { m: [1.8, 0.6] }], ['twice', { twice: true, x: 1.4 }]]],
  ['cartoon', 'pop', { name: (a, b) => `${a}, ${b}`, about: 'cartoon movement: something rises, falls or fails', s: 0.9 }, [
    ['Slide whistle', { w: 'sine', lo: 500, hi: 1800, air: 0.12 }], ['Kazoo', { w: 'saw', lo: 190, hi: 420, buzz: 1500 }], ['Trombone', { w: 'saw', lo: 87, hi: 233, buzz: 900 }], ['Squeaky balloon', { w: 'square', lo: 900, hi: 2600, buzz: 5000, rough: true }], ['Theremin', { w: 'sine', lo: 260, hi: 900, vib: 6 }], ['Toy siren', { w: 'triangle', lo: 420, hi: 1200, vib: 3 }],
  ], [['up', { m: [0, 1] }], ['down', { m: [1, 0] }], ['up and down', { m: [0, 1, 0], x: 1.3 }], ['wobbling', { m: [0.4, 0.8, 0.3, 0.75, 0.35, 0.7], x: 1.4 }], ['quick up', { m: [0.2, 1], x: 0.35 }], ['sad, four notes', { m: 'sad', x: 2.4 }]]],

  // ---- shine and reveal ----
  ['stardust', 'magic', { name: (a, b) => `${a} sparkles, ${b}`, about: 'clean, new, magic: beauty, jewellery, AI', s: 1.6 }, [
    ['Happy', { scale: [0, 4, 7, 11] }], ['Clear', { scale: [0, 2, 4, 7, 9] }], ['Dreamy', { scale: [0, 2, 4, 6, 7, 11] }], ['Mysterious', { scale: [0, 3, 7, 8, 10] }], ['Eastern', { scale: [0, 1, 4, 5, 7, 8] }], ['Floating', { scale: [0, 2, 4, 6, 8, 10] }],
  ], [['rising', { m: 1, n: 20 }], ['falling', { m: -1, n: 20 }], ['a cloud', { m: 0, n: 40, x: 1.6 }], ['a few', { m: 0, n: 6 }], ['all at once', { m: 0, n: 16, quick: true }], ['slowly, one by one', { m: 1, n: 8, x: 2.2 }]]],
  ['bloom', 'magic', { name: (a, b) => `${a} glow, ${b}`, about: 'a light that opens: a calm title, a product on screen', s: 2.4 }, [
    ['Warm', { n: [48, 55, 60, 64] }], ['Hopeful', { n: [50, 57, 62, 66, 69] }], ['Thoughtful', { n: [45, 52, 57, 60, 64] }], ['Floating', { n: [53, 60, 64, 67, 71] }], ['Wondering', { n: [48, 54, 58, 62] }], ['Proud', { n: [43, 50, 55, 59, 62, 67] }],
  ], [['soft', { f: 900, top: 0.5 }], ['bright', { f: 5200, top: 0.45 }], ['dark', { f: 420, top: 0.5, low: 12 }], ['short', { f: 2200, top: 0.35, x: 0.5 }], ['long', { f: 2000, top: 0.55, x: 2 }], ['opening at the end', { f: 6000, top: 0.94 }]]],
  ['bells', 'magic', { name: (a, b) => `${a}, ${b}`, about: 'one clear ring: a point made, a calm moment', s: 2, start: true }, [
    ['Music box', { p: [1, 3.0, 5.1], g: [1, 0.3, 0.12], d: 1.1, o: 12 }], ['Celesta', { p: [1, 4.02, 10.1], g: [1, 0.55, 0.12], d: 0.9, a: 0.004, o: 2 }], ['Glass harp', { p: [1, 2.32, 4.25], g: [1, 0.2, 0.06], d: 2, a: 0.12, o: 12 }], ['Tubular bell', { p: [0.5, 1, 1.5, 2, 2.76, 4.1], g: [0.3, 1, 0.5, 0.45, 0.3, 0.2], d: 2, o: 0 }], ['Hand bell', { p: [1, 2, 3.01, 4.2], g: [1, 0.6, 0.35, 0.15], d: 1.6, o: 7 }],
    ['Singing bowl', { p: [1, 1.004, 2.71, 5.1], g: [1, 0.9, 0.4, 0.15], d: 2, a: 0.03, o: -12 }], ['Thumb piano', { p: [1, 5.4, 8.9], g: [1, 0.2, 0.08], d: 0.7, o: 0 }], ['Triangle', { p: [1, 1.42, 2.13, 2.9, 3.8], g: [0.6, 1, 0.7, 0.6, 0.4], d: 1.8, o: 31 }], ['Temple bell', { p: [0.5, 1, 1.19, 1.56, 2, 2.66], g: [0.6, 1, 0.7, 0.4, 0.5, 0.3], d: 2, o: -10 }], ['Ankle bells', { p: [1, 1.31, 1.73, 2.2], g: [1, 0.8, 0.7, 0.4], d: 0.18, o: 36, many: 9 }],
  ], [['low', { t: -7 }], ['middle', { t: 0 }], ['high', { t: 9 }], ['two notes', { t: 0, then: 7 }], ['three notes', { t: -5, then: 4, last: 12, x: 1.2 }], ['far away', { t: 0, r: 0.6, x: 1.6 }]]],

  // ---- tech and glitch ----
  ['bits', 'tech', { name: (a, b) => `${a} glitch, ${b}`, about: 'digital trouble: glitch cuts, errors, hackers', s: 0.6 }, [
    ['Bit', { k: 'square', lo: 90, hi: 1800, hold: [3, 30] }], ['Noise', { k: 'noise', hold: [5, 80] }], ['Radio', { k: 'radio', lo: 600, hi: 2600 }], ['Tape', { k: 'tape', lo: 110, hi: 420 }], ['Data', { k: 'fm', lo: 700, hi: 3400 }], ['Broken cable', { k: 'hum', lo: 50, hi: 120 }], ['Robot', { k: 'robot', lo: 80, hi: 240 }], ['Screen', { k: 'zap', lo: 1500, hi: 9000 }],
  ], [['tiny', { s: 0.14, d: [0.01, 0.03] }], ['short', { s: 0.35, d: [0.012, 0.04] }], ['medium', { s: 0.8, d: [0.015, 0.06] }], ['long', { s: 1.8, d: [0.02, 0.09] }], ['stuttering', { s: 0.7, d: [0.04, 0.05], repeat: 6 }], ['falling', { s: 0.9, d: [0.03, 0.04], m: -1 }], ['rising', { s: 0.9, d: [0.03, 0.04], m: 1 }]]],
  ['signal', 'tech', { name: (a, b) => `${a}, ${b}`, about: 'machines at work: loading, searching, numbers counting', s: 1.8 }, [
    ['Computer thinking', { k: 'random', n: [84, 87, 91, 94, 96], w: 'sine', d: 0.035 }], ['Modem', { k: 'fsk', f: [1070, 2025], w: 'sine', d: 0.02 }], ['Radar', { k: 'ping', f: [1250], w: 'sine', d: 0.5, every: 6 }], ['Teletype', { k: 'tick', f: [2100], d: 0.02 }], ['Counter', { k: 'same', f: [1500], w: 'square', d: 0.016 }], ['Loading bar', { k: 'climb', n: [60, 84], w: 'triangle', d: 0.05 }], ['Morse code', { k: 'morse', f: [760], w: 'sine', d: 0.07 }], ['Old computer', { k: 'random', n: [48, 55, 60, 67, 72], w: 'square', d: 0.045 }],
  ], [['slow', { r: 7 }], ['normal', { r: 14 }], ['fast', { r: 26 }], ['speeding up', { r: [5, 34] }], ['high', { r: 14, p: 1.8 }], ['low', { r: 12, p: 0.45 }]]],
  ['power', 'tech', { name: (a, b) => `${a} ${b}`, about: 'something is switched on, off or fails', s: 1.8 }, [
    ['Machine', { f: 48, w: 'saw', hi: 1800, c: 1.01 }], ['Generator', { f: 30, w: 'square', hi: 900, c: 1.03 }], ['Reactor', { f: 65, w: 'triangle', hi: 3000, c: 1.5 }], ['Server', { f: 180, w: 'sine', hi: 5000, c: 2.01, air: 0.6 }], ['Neon tube', { f: 100, w: 'saw', hi: 4200, c: 2, flick: true }], ['Electric motor', { f: 90, w: 'saw', hi: 6000, c: 3.02 }], ['Energy shield', { f: 130, w: 'sine', hi: 3500, c: 1.26 }],
  ], [['starting', { m: [0.2, 1, 2.4], v: [0.03, 0.6, 1, 0.9, 0.02] }], ['stopping', { m: [2.4, 0.9, 0.12], v: [0.6, 1, 0.6, 0.25, 0.005] }], ['humming', { m: [1, 1], v: [0.02, 1, 1, 1, 0.02], x: 1.8 }], ['surging', { m: [1, 1.1, 3, 1], v: [0.3, 0.4, 1, 0.3, 0.01] }], ['failing', { m: [1.6, 1.1, 1.5, 0.7, 0.9, 0.1], v: [0.8, 0.3, 1, 0.15, 0.6, 0.005], stutter: true }]]],

  // ---- space and science fiction ----
  ['zap', 'scifi', { name: (a, b) => `${a} laser, ${b}`, about: 'science fiction shots: games, playful tech', s: 0.5, start: true }, [
    ['Small', { f: [3200, 500], w: 'saw', d: 0.14 }], ['Heavy', { f: [900, 60], w: 'saw', d: 0.4, n: 1 }], ['Plasma', { f: [700, 240], w: 'sine', d: 0.3, fm: [1.41, 6] }], ['Toy', { f: [2200, 900], w: 'square', d: 0.16 }], ['Ion', { f: [5200, 1700], w: 'triangle', d: 0.25, fm: [2.7, 2] }], ['Freezing', { f: [1800, 2900, 1200], w: 'sine', d: 0.4, fm: [3.5, 1.5] }], ['Pulse', { f: [420, 300], w: 'square', d: 0.12, n: 0.5 }], ['Alien', { f: [300, 1500, 180], w: 'sine', d: 0.35, fm: [0.51, 5] }],
  ], [['one shot', { at: [0] }], ['two shots', { at: [0, 0.17], x: 1.3 }], ['a burst', { at: [0, 0.075, 0.15, 0.225, 0.3, 0.375], x: 1.5 }], ['fading with every shot', { at: [0, 0.2, 0.4, 0.6], fade: true, x: 2 }], ['charging first', { at: [0.55], charge: 0.5, x: 2.2 }], ['echoing', { at: [0], echo: 0.14, x: 2.2 }]]],
  ['craft', 'scifi', { name: (a, b) => `${a} ${b}`, about: 'a flying machine from the future', s: 2.6 }, [
    ['Space ship', { f: 58, w: 'saw', hi: 900, air: 0.8 }], ['Shuttle', { f: 110, w: 'saw', hi: 2400, air: 1.2 }], ['Drone', { f: 230, w: 'saw', hi: 3800, air: 0.3, trem: 34 }], ['Flying saucer', { f: 340, w: 'sine', hi: 6000, air: 0.1, trem: 7, wob: 0.12 }], ['Probe', { f: 620, w: 'triangle', hi: 5000, air: 0.15, trem: 11 }], ['Star cruiser', { f: 34, w: 'square', hi: 500, air: 1 }],
  ], [['passing', { m: 'pass' }], ['taking off', { m: 'up' }], ['landing', { m: 'down' }], ['hovering', { m: 'stay', x: 1.3 }], ['jumping to light speed', { m: 'jump' }]]],
  ['field', 'scifi', { name: (a, b) => `${a}, ${b}`, about: 'an energy field: portals, scans, changes of place', s: 1.6 }, [
    ['Portal', { f: 90, r: 1.5, i: 6, n: 700 }], ['Force field', { f: 160, r: 2.01, i: 3, n: 2400 }], ['Time machine', { f: 220, r: 0.76, i: 8, n: 1500 }], ['Light beam', { f: 480, r: 3.02, i: 1.6, n: 5200 }], ['Dark matter', { f: 45, r: 1.41, i: 9, n: 260 }],
  ], [['opening', { m: [0.5, 1.6], v: [0.02, 0.6, 1, 0.02] }], ['closing', { m: [1.6, 0.4], v: [1, 0.7, 0.3, 0.005] }], ['pulsing', { m: [1, 1], v: [0.4, 0.8, 0.8, 0.05], trem: 6 }], ['steady', { m: [1, 1.05, 1], v: [0.02, 1, 1, 0.02], x: 2 }], ['unstable', { m: [1, 1.7, 0.7, 1.9, 0.6, 1.3], v: [0.3, 1, 0.4, 1, 0.3, 0.01], trem: 17 }]]],

  // ---- retro games ----
  ['arcade', 'game', { name: (a, b) => `${a}, ${b}`, about: 'an old video game: points, jokes, retro videos', s: 0.6, start: true }, [
    ['Jump', { f: [[180, 620]], d: [0.2] }], ['Points', { n: [83, 88], d: [0.07, 0.4] }], ['Power-up', { n: [60, 64, 67, 72, 76, 79, 84], d: [0.05] }], ['Got hit', { f: [[520, 90]], d: [0.25], n2: true }], ['Explosion', { noise: [1, 40], d: [0.55] }], ['Menu move', { n: [74, 81], d: [0.035] }], ['Door opens', { n: [48, 52, 55, 60], d: [0.09] }], ['Game over', { n: [72, 67, 64, 60, 57, 53], d: [0.15] }], ['Stage clear', { n: [67, 72, 76, 79, 76, 79], d: [0.09, 0.09, 0.09, 0.16, 0.09, 0.34] }], ['Secret found', { n: [79, 78, 75, 69, 68, 76, 80, 84], d: [0.07] }], ['Shield', { f: [[300, 900], [900, 300], [300, 900]], d: [0.08] }],
  ], [['square', { w: 'square' }], ['handheld', { w: 'square', crush: 14, p: 2 }], ['soft', { w: 'triangle' }], ['deep', { w: 'saw', p: 0.5 }], ['fast', { w: 'square', t: 0.55 }], ['slow', { w: 'square', t: 1.8 }], ['with an echo', { w: 'square', echo: 0.13 }]]],

  // ---- drums ----
  ['drum', 'drum', { name: (a, b) => `${a}, ${b}`, about: 'one drum hit: cuts and words on the beat', s: 0.6, start: true }, [
    ['Kick', { k: 'skin', f: [170, 48], d: 0.35, n: 3000, g: 0.15 }], ['Snare', { k: 'skin', f: [240, 180], d: 0.16, n: 2600, g: 1, nd: 0.18 }], ['Side stick', { k: 'ring', p: [820, 1690, 2500], d: 0.045 }], ['Closed hi-hat', { k: 'cym', f: 7500, d: 0.06 }], ['Open hi-hat', { k: 'cym', f: 6800, d: 0.42 }], ['Low tom', { k: 'skin', f: [130, 78], d: 0.42, n: 900, g: 0.3 }], ['High tom', { k: 'skin', f: [260, 165], d: 0.3, n: 1300, g: 0.3 }],
    ['Cowbell', { k: 'ring', p: [562, 845], d: 0.28, w: 'square' }], ['Shaker', { k: 'shake', f: 6000, d: 0.09 }], ['Hand clap', { k: 'clap', f: 1300 }], ['Tambourine', { k: 'cym', f: 9000, d: 0.2, jingle: true }], ['Crash', { k: 'cym', f: 3600, d: 0.55, x: 3 }], ['Conga', { k: 'skin', f: [330, 235], d: 0.24, n: 1800, g: 0.35 }], ['Bongo', { k: 'skin', f: [520, 410], d: 0.13, n: 2600, g: 0.4 }],
    ['Tabla, high', { k: 'ring', p: [392, 784, 1176, 1568], d: 0.35, tap: 2600 }], ['Tabla, low', { k: 'skin', f: [82, 125, 98], d: 0.45, n: 500, g: 0.3 }], ['Dhol', { k: 'skin', f: [145, 72], d: 0.4, n: 3600, g: 0.7, nd: 0.05 }], ['Wood block', { k: 'ring', p: [1050, 2300], d: 0.07 }], ['Frame drum', { k: 'skin', f: [105, 82], d: 0.55, n: 1400, g: 0.35 }],
  ], [['dry', {}], ['in a room', { r: 0.3, l: 0.6, x: 1.4 }], ['old and dusty', { crush: 11 }], ['punchy', { dirt: 4 }], ['in a huge hall', { r: 0.55, l: 2.4, x: 3.4 }]]],
  ['fill', 'drum', { name: (a, b) => `${a} fill, ${b}`, about: 'leads into the next part: countdowns, a winner, a drop', s: 1.4 }, [
    ['Snare', { k: 'skin', f: [240, 180], d: 0.12, n: 2600, g: 1 }], ['Tom', { k: 'skin', f: [260, 160], d: 0.25, n: 1000, g: 0.3, fall: true }], ['Kick', { k: 'skin', f: [170, 50], d: 0.2, n: 2500, g: 0.2 }], ['Hi-hat', { k: 'cym', f: 7500, d: 0.05 }], ['Clap', { k: 'clap', f: 1300 }], ['Dhol', { k: 'skin', f: [150, 74], d: 0.22, n: 3600, g: 0.7, alt: 1.9 }], ['Tabla', { k: 'ring', p: [392, 784, 1176], d: 0.16, tap: 2400, alt: 0.62 }], ['Timpani', { k: 'skin', f: [98, 87], d: 0.6, n: 500, g: 0.3 }],
  ], [['four hits', { g: 0.18, n: 4, s: 1.1 }], ['a roll', { g: 0.05, n: 26, s: 1.8 }], ['triplets', { g: 0.11, n: 12, beat: 3, s: 1.8 }], ['speeding up', { g: [0.24, 0.04], n: 18, s: 2.4 }], ['slowing down', { g: [0.05, 0.3], n: 13, s: 2.6 }]]],

  // ---- everyday ----
  ['steps', 'step', { name: (a, b) => `Steps on ${a}, ${b}`, about: 'somebody walks: stories, arriving, leaving', s: 2, start: true }, [
    ['wood', { f: 260, n: 1500, d: 0.09, g: 0.5, m: [190, 410] }], ['gravel', { f: 900, n: 3200, d: 0.2, g: 1, grit: 26 }], ['snow', { f: 500, n: 1800, d: 0.24, g: 0.8, grit: 44, soft: true }], ['grass', { f: 700, n: 4200, d: 0.18, g: 0.5, grit: 12, soft: true }], ['concrete', { f: 420, n: 2600, d: 0.06, g: 0.8 }], ['metal', { f: 500, n: 3000, d: 0.08, g: 0.6, m: [340, 810, 1460], ring: 0.4 }], ['a wet street', { f: 380, n: 2200, d: 0.12, g: 0.8, wet: true }], ['carpet', { f: 160, n: 500, d: 0.1, g: 0.9, soft: true }], ['dry leaves', { f: 1500, n: 5200, d: 0.26, g: 0.8, grit: 34 }],
  ], [['one step', { n0: 1, s: 0.5 }], ['walking', { n0: 4, gap: 0.52, s: 2.2 }], ['running', { n0: 8, gap: 0.26, s: 2.2, hard: 1.3 }], ['slow and heavy', { n0: 3, gap: 0.95, s: 2.9, low: 0.6 }], ['sneaking', { n0: 4, gap: 0.7, s: 2.9, hard: 0.5, quiet: true }]]],
  ['paper', 'real', { name: (a, b) => `${a}, ${b}`, about: 'hands at work: unboxing, documents, crafts', s: 0.9 }, [
    ['Paper', { lo: 1800, hi: 6500, d: 0.014 }], ['Card', { lo: 900, hi: 3200, d: 0.02 }], ['Newspaper', { lo: 1100, hi: 4200, d: 0.03 }], ['Plastic bag', { lo: 3200, hi: 9500, d: 0.007 }], ['Cloth', { lo: 300, hi: 1500, d: 0.05 }], ['Sticky tape', { lo: 1500, hi: 5200, d: 0.009, tone: true }], ['Cardboard box', { lo: 260, hi: 1400, d: 0.03, body: 160 }],
  ], [['crumpled', { k: 'crumple', n: 60 }], ['torn', { k: 'tear', n: 110, x: 0.8 }], ['rustling', { k: 'crumple', n: 26, soft: true, x: 1.5 }], ['turned over', { k: 'flip', x: 0.7 }], ['pulled across a table', { k: 'drag', x: 1.2 }]]],
  ['click', 'real', { name: (a, b) => `${a}, ${b}`, about: 'a small mechanism: opening, closing, locking', s: 0.6, start: true, maker: 'mechanism' }, [
    ['Door lock', { t: [[0, 1700, 1], [0.1, 1100, 1.2]], low: 190 }], ['Window latch', { t: [[0, 2600, 0.8], [0.05, 1900, 1]], low: 320 }], ['Zip', { t: 'zip', f: 3400 }], ['Ratchet', { t: 'zip', f: 1800, few: true }], ['Drawer', { t: 'rail', f: 500, low: 140 }], ['Stapler', { t: [[0, 900, 0.6], [0.06, 2400, 1.4], [0.15, 1300, 0.5]], low: 240 }], ['Lighter', { t: [[0, 5200, 1], [0.02, 6400, 0.8], [0.09, 1500, 0.4]], hiss: 2200 }], ['Scissors', { t: 'snip', f: 4600 }], ['Camera', { t: [[0, 3000, 1], [0.07, 2100, 0.7], [0.12, 2600, 0.9]], low: 420 }], ['Suitcase', { t: [[0, 1300, 1], [0.03, 3600, 0.5]], low: 130 }],
  ], [['once', { at: [0] }], ['twice', { at: [0, 0.32], x: 1.5 }], ['slowly', { at: [0], t2: 2.1, x: 1.8 }], ['quickly', { at: [0], t2: 0.55, x: 0.7 }], ['big and heavy', { at: [0], p: 0.55, heavy: true, x: 1.4 }]]],
  ['clock', 'real', { name: (a, b) => `${a}, ${b}`, about: 'time passes: deadlines, countdowns, waiting', s: 2.4, start: true }, [
    ['Wall clock', { f: 2400, d: 0.03, alt: 0.8, r: 2 }], ['Wrist watch', { f: 5200, d: 0.012, alt: 0.92, r: 5 }], ['Grandfather clock', { f: 900, d: 0.07, alt: 0.72, r: 1, low: 150, room: true }], ['Kitchen timer', { f: 3300, d: 0.014, alt: 1, r: 8 }], ['Metronome', { f: 1500, d: 0.05, alt: 1, r: 2, first: 1.5 }], ['Digital timer', { f: 2000, d: 0.05, alt: 1, r: 1, beep: true }],
  ], [['a few ticks', { n: 1 }], ['double speed', { n: 1, k: 2 }], ['slow', { n: 1, k: 0.6, x: 1.6 }], ['speeding up', { n: 1, up: true, x: 1.4 }], ['and then it stops', { n: 0.6, stop: true }], ['ending with a bell', { n: 0.65, bell: true, x: 1.5 }]]],
  ['crowd', 'real', { name: (a, b) => `${a} clapping, ${b}`, about: 'applause: a win, a customer story, the end', s: 3 }, [
    ['One person', { n: 1 }], ['A few people', { n: 5 }], ['A room', { n: 30, r: 0.2 }], ['A hall', { n: 90, r: 0.4 }], ['A stadium', { n: 160, r: 0.6, cheer: true }],
  ], [['politely', { r0: 3, g: 0.7 }], ['happily', { r0: 5.5, g: 1 }], ['for a moment', { r0: 5, g: 1, x: 0.5 }], ['for a long time', { r0: 5, g: 1, x: 2 }], ['together, in rhythm', { r0: 2.2, g: 1, sync: true }]]],

  // ---- nature ----
  ['rain', 'nature', { name: (a, b) => `${a} rain, ${b}`, about: 'weather behind a scene: sad, calm or cosy moments', s: 5 }, [
    ['Light', { n: 70, f: 3800, g: 0.12, d: 0.012 }], ['Steady', { n: 260, f: 3000, g: 0.35, d: 0.014 }], ['Heavy', { n: 420, f: 1800, g: 0.9, d: 0.016 }], ['Tin roof', { n: 260, f: 1500, g: 0.2, d: 0.04, ring: true }], ['Window', { n: 120, f: 2300, g: 0.16, d: 0.022, muffled: 2600 }], ['Tent', { n: 200, f: 700, g: 0.25, d: 0.035, muffled: 1800 }],
  ], [...LENGTHS(3, 6, 10), ['growing stronger', { s: 6, v: [0.06, 1] }], ['fading away', { s: 6, v: [1, 0.04] }], ['with thunder', { s: 7, thunder: true }]]],
  ['wind', 'nature', { name: (a, b) => `${a}, ${b}`, about: 'open air: travel, loneliness, big views', s: 5 }, [
    ['Breeze', { f: 700, q: 0.7, w: 0.3 }], ['Cold wind', { f: 1100, q: 5, w: 0.5 }], ['Storm wind', { f: 420, q: 1, w: 0.8, low: true }], ['Desert wind', { f: 1700, q: 1.2, w: 0.4 }], ['Cave wind', { f: 240, q: 8, w: 0.35, room: true }], ['Wind in the trees', { f: 3200, q: 0.5, w: 0.7 }],
  ], [['one gust', { s: 2.2, gust: true }], ['5 seconds', { s: 5 }], ['10 seconds', { s: 10 }], ['howling', { s: 5, howl: true }], ['rising', { s: 5, v: [0.08, 1] }]]],
  ['thunder', 'nature', { name: (a, b) => `${a} thunder, ${b}`, about: 'a storm: drama, a turn in the story', s: 4, start: true }, [
    ['Near', { crack: 1, f: 700, n: 5 }], ['Distant', { crack: 0, f: 170, n: 6 }], ['Rolling', { crack: 0.2, f: 300, n: 14 }], ['Dry', { crack: 1.4, f: 1500, n: 2 }], ['Mountain', { crack: 0.5, f: 420, n: 9, echo: 0.42 }],
  ], [['short', { x: 0.5 }], ['long', { x: 1.6 }], ['very low', { p: 0.45 }], ['twice', { twice: true, x: 1.3 }], ['with rain', { rain: true, x: 1.3 }]]],
  ['fire', 'nature', { name: (a, b) => `${a}, ${b}`, about: 'warmth or danger: cosy evenings, energy', s: 4 }, [
    ['Candle', { n: 3, f: 500, g: 0.12 }], ['Camp fire', { n: 14, f: 420, g: 0.4 }], ['Fireplace', { n: 9, f: 300, g: 0.6, muffled: true }], ['Big fire', { n: 26, f: 240, g: 1.4 }], ['Glowing coals', { n: 5, f: 1600, g: 0.1 }],
  ], [...LENGTHS(3, 6, 10), ['flaring up', { s: 2.4, flare: true }], ['going out', { s: 3.5, v: [1, 0.02], hiss: true }]]],
  ['animal', 'nature', { name: (a, b) => `${a}, ${b}`, about: 'outdoors, morning or night: travel and stories', s: 1.4, start: true }, [
    ['Sparrow', { k: 'chirp', f: [4200, 5600, 3900], d: 0.07, n: 3 }], ['Canary', { k: 'trill', f: [3300, 4300], d: 0.5, r: 24 }], ['Owl', { k: 'hoot', f: [370, 340], d: 0.35, n: 2 }], ['Cuckoo', { k: 'hoot', f: [660, 660], g: 0.79, d: 0.22, n: 2 }], ['Seagull', { k: 'cry', f: [900, 1900, 1100], d: 0.35, n: 2 }], ['Crow', { k: 'caw', f: [520, 430], d: 0.28, n: 2 }], ['Cricket', { k: 'trill', f: [4700, 4700], d: 0.16, r: 60, n: 3 }], ['Frog', { k: 'caw', f: [170, 260], d: 0.16, n: 2, r: 38 }], ['Cicada', { k: 'trill', f: [6100, 6300], d: 0.9, r: 120 }],
  ], [['once', { t: 1 }], ['twice', { t: 2, x: 1.6 }], ['answered by another', { t: 2, other: 1.22, x: 1.7 }], ['far away', { t: 1, far: true, x: 1.3 }], ['many together', { t: 11, many: true, x: 2.8 }]]],

  // ---- water ----
  ['drip', 'water', { name: (a, b) => `${a} drops, ${b}`, about: 'drops falling: small arrivals, calm, waiting', s: 1, start: true }, [
    ['Tap', { f: 900, up: 1.7, d: 0.09, n: 3000 }], ['Cave', { f: 620, up: 2.1, d: 0.12, r: 0.6, l: 2.4 }], ['Bucket', { f: 330, up: 1.5, d: 0.13, n: 900 }], ['Puddle', { f: 520, up: 1.3, d: 0.07, n: 1900 }], ['Thick', { f: 210, up: 2.6, d: 0.16 }], ['Tiny', { f: 1700, up: 1.6, d: 0.045 }],
  ], [['one', { at: [0], x: 0.7 }], ['three', { at: [0, 0.28, 0.6] }], ['slowly', { at: [0, 0.9, 1.85], x: 2.6 }], ['quickly', { at: [0, 0.1, 0.17, 0.29, 0.36, 0.5, 0.57, 0.7] }], ['each one higher', { at: [0, 0.16, 0.32, 0.48], step: 1.2 }], ['each one lower', { at: [0, 0.16, 0.32, 0.48], step: 0.83 }]]],
  ['liquid', 'water', { name: (a, b) => `${a}, ${b}`, about: 'water moving: drinks, cleaning, summer, the sea', s: 2 }, [
    ['Splash', { k: 'splash', f: 1700, n: 40 }], ['Big splash', { k: 'splash', f: 800, n: 90, body: 90 }], ['Pouring', { k: 'pour', f: 900, n: 60 }], ['Bubbles', { k: 'bubbles', f: 500, n: 22 }], ['Boiling water', { k: 'bubbles', f: 280, n: 70, hiss: 0.2 }], ['Stream', { k: 'stream', f: 1100, n: 50 }], ['Sea waves', { k: 'waves', f: 700, n: 0 }], ['Under water', { k: 'under', f: 260, n: 12 }],
  ], [['short', { x: 0.5 }], ['medium', { x: 1 }], ['long', { x: 2.6 }], ['deeper', { x: 1.2, p: 0.55 }], ['lighter', { x: 1.2, p: 1.8 }]]],

  // ---- vehicles and machines ----
  ['engine', 'machine', { name: (a, b) => `${a} ${b}`, about: 'vehicles: travel, delivery, sport', s: 2.6 }, [
    ['Car', { f: 38, h: 900, r: 0.35 }], ['Motorbike', { f: 55, h: 2200, r: 0.7 }], ['Truck', { f: 24, h: 600, r: 0.6, air: true }], ['Scooter', { f: 88, h: 2600, r: 0.5 }], ['Race car', { f: 120, h: 5200, r: 0.3 }], ['Boat', { f: 30, h: 420, r: 0.5, wet: true }], ['Propeller plane', { f: 74, h: 1300, r: 0.25, air: true }], ['Tractor', { f: 14, h: 800, r: 0.9 }],
  ], [['starting', { m: 'start' }], ['idling', { m: 'idle' }], ['speeding up', { m: 'rev' }], ['passing', { m: 'pass' }], ['stopping', { m: 'stop' }]]],
  ['tool', 'machine', { name: (a, b) => `${a}, ${b}`, about: 'work and home: building, cooking, making', s: 1.8 }, [
    ['Drill', { f: 210, w: 'saw', h: 4200, n: 0.3 }], ['Electric saw', { f: 340, w: 'square', h: 7000, n: 0.9 }], ['Fan', { f: 95, w: 'sine', h: 900, n: 1, trem: 13 }], ['Vacuum cleaner', { f: 160, w: 'saw', h: 1800, n: 1.6 }], ['Blender', { f: 250, w: 'square', h: 3200, n: 0.8, trem: 21 }], ['Sewing machine', { f: 60, w: 'square', h: 2600, n: 0.3, tick: 15 }], ['Hair dryer', { f: 380, w: 'sine', h: 2600, n: 2 }], ['Printer', { f: 130, w: 'triangle', h: 3800, n: 0.5, tick: 6 }], ['Lift', { f: 70, w: 'triangle', h: 700, n: 0.4 }],
  ], [['short', { v: [0.05, 1, 1, 0.02], m: [0.8, 1, 0.8], x: 0.55 }], ['long', { v: [0.05, 1, 1, 1, 0.02], m: [1, 1], x: 2.2 }], ['starting', { v: [0.01, 0.5, 1, 0.9], m: [0.25, 0.8, 1] }], ['stopping', { v: [1, 0.8, 0.3, 0.004], m: [1, 0.7, 0.2] }], ['in bursts', { v: [1, 1], m: [0.9, 1.05, 0.9], burst: 3 }]]],
  ['horn', 'machine', { name: (a, b) => `${a}, ${b}`, about: 'attention! streets, stations, jokes', s: 1, start: true }, [
    ['Car horn', { f: [420, 500], w: 'saw', h: 2600 }], ['Truck horn', { f: [155, 185, 233], w: 'saw', h: 1500 }], ['Bicycle bell', { ring: [2150, 3480, 5200] }], ['Train whistle', { f: [311, 370, 415, 494], w: 'triangle', h: 2600, air: 0.4 }], ['Ship horn', { f: [73, 110], w: 'saw', h: 620, slow: true }], ['Air horn', { f: [466, 554, 698], w: 'square', h: 6000 }], ['Scooter horn', { f: [640, 760], w: 'square', h: 3400 }], ['Bulb horn', { f: [250], w: 'saw', h: 1200, bend: 0.8 }],
  ], [['short', { at: [[0, 0.22]], x: 0.6 }], ['long', { at: [[0, 1.3]], x: 1.9 }], ['twice', { at: [[0, 0.16], [0.26, 0.4]] }], ['three times', { at: [[0, 0.12], [0.2, 0.12], [0.4, 0.5]], x: 1.3 }], ['far away', { at: [[0, 0.8]], far: true, x: 1.9 }]]],

  // ---- scary and tense ----
  ['drone', 'horror', { name: (a, b) => `${a} drone, ${b}`, about: 'dread under a scene: mystery, true crime, horror', s: 6 }, [
    ['Dark', { n: [28, 29, 35], w: 'saw', f: 260 }], ['Cold', { n: [64, 65, 71], w: 'sine', f: 5000 }], ['Metal', { n: [40, 46, 51], w: 'square', f: 1400, q: 6 }], ['Ghostly', { n: [57, 58, 63], w: 'triangle', f: 1600, vib: 4 }], ['Bottomless', { n: [21, 28], w: 'sine', f: 200 }], ['Swarming', { n: [70, 70.4, 71.2, 71.7], w: 'saw', f: 3200, vib: 9 }],
  ], [['4 seconds', { s: 4 }], ['8 seconds', { s: 8 }], ['growing', { s: 5, v: [0.03, 1] }], ['pulsing', { s: 5, trem: 1.4 }], ['with whispers', { s: 6, hiss: true }]]],
  ['scare', 'horror', { name: (a, b) => `${a}, ${b}`, about: 'a fright or a shock: jump scares, sudden turns', s: 1.6, start: true }, [
    ['String stab', { k: 'tones', w: 'saw', n: [76, 77, 82, 83, 88], f: 7000 }], ['Piano cluster', { k: 'piano', n: [24, 25, 30, 31, 36, 37] }], ['Metal scrape', { k: 'scrape', f: [700, 2600] }], ['Low brass', { k: 'tones', w: 'saw', n: [29, 30, 36, 41], f: 1200 }], ['Broken bell', { k: 'ring', p: [311, 330, 466, 587, 831, 1244] }], ['Shriek', { k: 'shriek', f: [900, 2600] }],
  ], [['short', { x: 0.45 }], ['long', { x: 1.8 }], ['sliding up', { m: [0.7, 1.5] }], ['sliding down', { m: [1.3, 0.55] }], ['three stabs', { at: [0, 0.3, 0.6], x: 1.2 }]]],
  ['pulse', 'horror', { name: (a, b) => `${a}, ${b}`, about: 'a tense wait: suspense, health, a decision', s: 4, start: true }, [
    ['Heart', { k: 'heart', f: 58 }], ['Deep pulse', { k: 'bass', f: 41 }], ['Low drum', { k: 'drum', f: 70 }], ['Nervous ticking', { k: 'tick', f: 2600 }], ['Breathing', { k: 'breath', f: 1100 }], ['Muted guitar', { k: 'pluck', f: 82 }],
  ], [['slow', { r: 0.9 }], ['normal', { r: 1.4 }], ['fast', { r: 2.4 }], ['speeding up', { r: [0.9, 4] }], ['and then silence', { r: 1.6, stop: 0.62 }]]],

  // ---- short melodies and stings ----
  ['chord', 'sting', { name: (a, b) => `${a} chord, ${b}`, about: 'one chord that sets a mood: logos, chapters, endings', s: 2.6, start: true }, [
    ['Happy', { n: [60, 64, 67, 72] }], ['Bright', { n: [62, 66, 69, 74, 78] }], ['Jazzy', { n: [53, 57, 60, 64, 67] }], ['Heroic', { n: [43, 50, 55, 59, 62, 67] }], ['Dreamy', { n: [53, 60, 64, 67, 71] }], ['Sad', { n: [57, 60, 64, 69] }], ['Tense', { n: [48, 51, 54, 57] }], ['Mysterious', { n: [50, 56, 59, 65] }],
  ], [['bells', { v: 'glass' }], ['strings', { v: 'strings' }], ['brass', { v: 'brass' }], ['organ', { v: 'organ' }], ['harp', { v: 'pluck', g: 0.045 }], ['piano', { v: 'piano' }]]],
  ['tune', 'sting', { name: (a, b) => `${a}, ${b}`, about: 'a tiny melody: intros, chapters, a logo', s: 2.4, start: true, maker: 'motif' }, [
    ['Sunny start', { n: [67, 72, 74, 76, 79], g: 0.14 }], ['Good idea', { n: [72, 74, 79, 78, 79], g: 0.12 }], ['Home at last', { n: [79, 76, 74, 72], g: 0.2 }], ['Big city', { n: [60, 67, 70, 72, 75], g: 0.13 }], ['Morning raga', { n: [60, 61, 64, 67, 68, 72], g: 0.17 }], ['Evening raga', { n: [72, 71, 68, 66, 64, 61, 60], g: 0.15 }], ['Childhood', { n: [72, 76, 72, 79, 76], g: 0.16 }], ['Small wonder', { n: [64, 71, 75, 80, 83], g: 0.13 }],
  ], [['guitar', { v: 'pluck', d: 1.3, t: -12 }], ['harp', { v: 'harp', d: 1.5 }], ['sitar', { v: 'sitar', d: 1.6, t: -12 }], ['piano', { v: 'piano', d: 1.2 }], ['marimba', { v: 'wood', d: 0.6 }], ['santoor', { v: 'santoor', d: 1 }], ['flute', { v: 'flute', d: 0.3 }]].map(([n, p]) => [n, { ...p, r: 0.2 }])],
  ['fanfare', 'sting', { name: (a, b) => `${a}, ${b}`, about: 'an announcement: winners, launches, sports', s: 2, start: true, maker: 'motif' }, [
    ['Royal fanfare', { n: [67, 67, 67, 72, 76, 79], g: 0.13 }], ['Race start', { n: [60, 64, 67, 72], g: 0.1 }], ['Victory', { n: [67, 72, 76, 79, 76, 79], g: 0.12 }], ['Here it comes', { n: [55, 60, 62, 67], g: 0.18 }], ['Champion', { n: [72, 71, 72, 67, 79], g: 0.15 }],
  ], [['trumpets', { v: 'brass', d: 0.42 }], ['horns', { v: 'brass', d: 0.55, t: -12 }], ['synth', { v: 'synth', d: 0.35 }], ['organ', { v: 'organ', d: 0.4 }]].map(([n, p]) => [n, { ...p, r: 0.28 }])],
];

/** Categories only the big library has. */
export const FAMILY_CATEGORIES = [
  ['drum', 'Drums & beats'], ['sting', 'Chords & little tunes'], ['step', 'Footsteps'], ['nature', 'Nature & weather'], ['water', 'Water'], ['machine', 'Vehicles & machines'], ['scifi', 'Space & science fiction'], ['game', 'Retro games'], ['horror', 'Scary & tense'],
];

// too close to another sound of the library when measured (spectrum over time): family -> what_way
const LEFT_OUT = {
  air: 'breathy_falling breathy_into-a-stop breathy_left-to-right breathy_passing-by breathy_rising breathy_slow breathy_twice hollow_left-to-right hollow_passing-by hollow_short hollow_slow paper_fluttering silk_into-a-stop steel_short',
  animal: 'cicada_once',
  arcade: 'explosion_with-an-echo got-hit_soft',
  backwards: 'gong_dark piano_dark',
  bells: 'triangle_middle',
  bloom: 'floating_dark thoughtful_dark wondering_dark',
  chord: 'bright_brass dreamy_brass dreamy_organ dreamy_piano dreamy_strings happy_brass mysterious_strings',
  click: 'zip_slowly',
  craft: 'space-ship_hovering space-ship_landing space-ship_taking-off star-cruiser_landing',
  crowd: 'a-hall_happily a-room_for-a-long-time a-room_for-a-moment a-room_happily a-room_politely a-stadium_politely a-stadium_together-in-rhythm one-person_together-in-rhythm',
  drone: 'cold_4-seconds dark_pulsing ghostly_4-seconds metal_4-seconds metal_with-whispers swarming_pulsing',
  drum: 'crash_dry crash_in-a-huge-hall crash_in-a-room hand-clap_dry open-hi-hat_in-a-room tambourine_dry',
  engine: 'boat_idling boat_passing boat_speeding-up car_idling car_stopping propeller-plane_idling tractor_idling truck_starting truck_stopping',
  fill: 'clap_a-roll',
  fire: 'camp-fire_going-out fireplace_going-out',
  keys: 'office_one-key wooden_one-key',
  liquid: 'pouring_deeper pouring_lighter pouring_long stream_medium stream_short',
  paper: 'card_pulled-across-a-table card_rustling card_torn card_turned-over cardboard-box_turned-over cloth_pulled-across-a-table cloth_torn newspaper_pulled-across-a-table newspaper_turned-over paper_rustling paper_torn paper_turned-over plastic-bag_rustling sticky-tape_pulled-across-a-table sticky-tape_rustling sticky-tape_torn',
  press: 'rubber_light wooden_firm',
  rain: 'heavy_6-seconds light_6-seconds light_fading-away steady_10-seconds steady_3-seconds steady_6-seconds steady_fading-away steady_growing-stronger tent_6-seconds tin-roof_10-seconds tin-roof_6-seconds tin-roof_fading-away tin-roof_growing-stronger window_10-seconds window_3-seconds window_6-seconds window_fading-away window_growing-stronger',
  rise: 'air_with-drums narrow-air_stuttering',
  scare: 'low-brass_sliding-up',
  stardust: 'floating_falling floating_slowly-one-by-one',
  sub: 'climbing_with-a-click falling_clean falling_warm gliding_with-a-click long_with-a-click short_with-a-click wobbling_warm',
  thunder: 'dry_with-rain mountain_with-rain',
  wind: 'breeze_5-seconds breeze_one-gust breeze_rising desert-wind_10-seconds desert-wind_howling desert-wind_one-gust desert-wind_rising storm-wind_howling wind-in-the-trees_10-seconds wind-in-the-trees_howling wind-in-the-trees_rising',
  wood: 'door_slammed plank_slammed',
  write: 'fountain-pen_a-circle paint-brush_a-circle',
};
const leftOut = new Set(Object.entries(LEFT_OUT).flatMap(([f, l]) => l.split(' ').map((x) => `${f}_${x}`)));

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const big = (s) => s[0].toUpperCase() + s.slice(1);
export const MORE_SOUNDS = FAMILIES.flatMap(([family, cat, f, a, b]) => a.flatMap(([an, ap]) => b.map(([bn, bp]) => {
  const how = { ...ap, ...bp, a: ap, b: bp };
  return { id: `${family}_${slug(an)}_${slug(bn)}`, name: big(f.name(an, bn)), cat, seconds: Math.round((how.s || f.s) * (ap.x || 1) * (bp.x || 1) * 100) / 100, about: f.about, ...(f.start ? { hitAt: 0 } : {}), maker: f.maker || family, how };
}))).filter((s) => !leftOut.has(s.id));
