// Makes public/code-scene/three.js: three.js as one plain script (`THREE`), for the 3D worlds of code
// scenes. They run in a worker without a network, so the library is handed to them as text.
//   node scripts/code-scene-three.mjs     (after an update of three)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), dir = new URL('../node_modules/three/build/', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, dir), 'utf8');
const names = (list, sep) => list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s+as\s+/)).map(([a, b]) => (b ? sep(a, b) : a)).join(',');
const out = (src) => src.replace(/^export\s*\{([^}]*)\};?\s*$/m, (_, l) => `return {${names(l, (a, b) => `${b}:${a}`)}};`);
const core = out(read('three.core.js'));
let main = read('three.module.js'), more = '';
main = main.replace(/^import\s*\{([^}]*)\}\s*from\s*'\.\/three\.core\.js';?/gm, (_, l) => `const {${names(l, (a, b) => `${a}:${b}`)}}=CORE;`)
  .replace(/^export\s*\{([^}]*)\}\s*from\s*'\.\/three\.core\.js';?/gm, () => { more = '...CORE,'; return ''; });
main = out(main).replace(/return \{(?=[^]*$)/, (m, i, s) => (s.lastIndexOf('return {') === i ? `return {${more}` : m));
main = main.slice(0, main.lastIndexOf('return {')) + main.slice(main.lastIndexOf('return {')).replace('return {', more && !main.slice(main.lastIndexOf('return {')).startsWith('return {...CORE') ? `return {${more}` : 'return {');
const code = `var THREE=(()=>{const CORE=(()=>{${core}\n})();${main}\n})();`;
if (/^\s*(import|export)\s/m.test(code)) throw new Error('something is still a module');
const { minify } = require('next/dist/compiled/terser');
const min = await minify(code, { compress: true, mangle: true, format: { comments: false } });
fs.writeFileSync(new URL('../public/code-scene/three.js', import.meta.url), `/* three.js, MIT, https://threejs.org/license */\n${min.code}`);
console.log(`three.js ${Math.round(min.code.length / 1024)} KB`);
