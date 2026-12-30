// Ready-made animations of a whole clip (@framity/shared/studio/moves), the ones in the editor's Animate
// tab. One call instead of many keyframes; they stay right when the clip is trimmed.
import { ALL_MOVES, canMove, cleanMove, moveOf, MOVE_EASES, MOVES, setMove } from '@framity/shared/studio/moves';
import { MOVE_GROUPS, groupOfMove } from '@framity/shared/studio/movesMore';
import { badRequest } from '../errors.js';
import { BASE, P, clipOf, obj, oneOf, searchCatalog } from './helpers.js';

const SLOT = { in: 'in', loop: 'loop', out: 'out', emphasis: 'hit' };
const EASES = MOVE_EASES.map(([id]) => id).filter(Boolean);
const ids = (slot) => MOVES[slot].map((m) => m.id);

const setting = (slot, about, more = {}) => ({
  description: `${about} An id, or { id, ... } with settings; null takes it off. Ids: ${ids(slot).join(', ')}; ${ALL_MOVES[slot].length - MOVES[slot].length} more with list_catalog clip_animations and search`,
  anyOf: [{ type: 'string' }, { type: 'object', properties: { id: { type: 'string' }, duration: { type: 'number', description: slot === 'loop' ? 'Seconds of one round' : 'Seconds' }, strength: { type: 'number', description: '0.1 to 2, 1 = normal' }, reverse: { type: 'boolean', description: 'The other direction, for those that have one' }, ...more } }, { type: 'null' }],
});

/** What the assistant gave for one slot, as it is kept on the clip. */
export function readMove(slot, v) {
  if (v === null || v === 'none') return null;
  const m = typeof v === 'string' ? { id: v } : v;
  if (!m || typeof m !== 'object') throw badRequest('An animation is an id, or { id, duration, strength }');
  const id = moveOf(slot, m.id) ? m.id : oneOf(m.id, ids(slot), 'animation (more: list_catalog kind "clip_animations" with search)'), n = (x) => (x === undefined || x === null ? undefined : Number(x));
  return cleanMove(slot, { id, dur: n(m.duration), power: n(m.strength), dir: m.reverse ? -1 : 1, delay: n(m.at ?? m.delay), every: n(m.every), ease: m.smoothness });
}
/** As get_project and the tool's answer show them. */
export const describeMoves = (c) => (c.moves ? { animations: Object.fromEntries(Object.entries(SLOT).filter(([, s]) => c.moves[s]).map(([name, s]) => { const { id, dur, power, delay, every, dir } = c.moves[s]; return [name, { id, duration: dur ?? moveOf(s, id)?.dur, ...(power ? { strength: power } : {}), ...(delay ? { [s === 'hit' ? 'at' : 'delay']: delay } : {}), ...(every ? { every } : {}), ...(dir === -1 ? { reverse: true } : {}) }]; })) } : {});

/** Those of the big library that fit some words, by slot. */
const groupName = Object.fromEntries(Object.entries(MOVE_GROUPS).map(([slot, list]) => [slot, new Map(list)]));
export const findAnimations = (words) => ({
  ...Object.fromEntries(Object.entries(SLOT).map(([name, s]) => [name, searchCatalog(ALL_MOVES[s].map((m) => ({ id: m.id, name: m.name, category: groupName[s].get(groupOfMove(s, m)), seconds: m.dur })), words, 20)])),
  use: 'animate_clips',
});

export const clipAnimations = () => ({
  ...Object.fromEntries(Object.entries(SLOT).map(([name, s]) => [name, MOVES[s].map((m) => ({ id: m.id, name: m.name, seconds: m.dur, ...(m.dirs ? { directions: m.dirs } : {}) }))])),
  about: 'Of the whole clip: titles, pictures, videos, stickers, shapes, graphics. Calm: fade, fadeUp, softPop, blur, focus. Lively: pop, bounce, elastic, stamp, shakeIn, glitch. Premium: rise3d, tilt, wipeLeft, slowZoom on photos. Emphasis at a spoken word or beat: punch, tada, spotZoom. Letter by letter: text_animations.',
  use: 'animate_clips',
});

export const ANIM_TOOLS = [
  {
    name: 'animate_clips',
    title: 'Ready-made animations',
    description: 'Give whole clips a ready-made animation: how they come in, move all the time, leave, or draw the eye at one moment. Only what you give changes. It is one setting, not keyframes: it stays right when the clip is trimmed, and existing keyframes are kept.',
    scope: 'write',
    inputSchema: obj({
      ...P, ...BASE, clip_ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 100 },
      in: setting('in', 'How it comes in.', { delay: { type: 'number' }, smoothness: { type: 'string', enum: EASES } }),
      loop: setting('loop', 'What it does all the time.', { delay: { type: 'number' } }),
      out: setting('out', 'How it leaves.', { smoothness: { type: 'string', enum: EASES } }),
      emphasis: setting('hit', 'Once, at a moment.', { at: { type: 'number', description: 'Seconds from the start of the clip' }, every: { type: 'number', description: 'Again after this many seconds; 0 = once' } }),
      stagger: { type: 'number', description: 'Several clips: each one comes in this many seconds after the one before' },
    }, ['project_id', 'clip_ids']),
    apply: (doc, a) => {
      const given = Object.entries(SLOT).filter(([name]) => a[name] !== undefined);
      if (!given.length) throw badRequest('Give in, loop, out or emphasis');
      const clips = [...new Set(a.clip_ids)].map((id) => clipOf(doc, id));
      const wrong = clips.find((c) => !canMove(c));
      if (wrong) throw badRequest(`${wrong.id} (${wrong.kind}) has no picture to animate`);
      const step = Math.min(5, Math.max(0, Number(a.stagger) || 0));
      clips.forEach((c, i) => given.forEach(([name, slot]) => {
        const m = readMove(slot, a[name]);
        setMove(c, slot, m && slot === 'in' && step ? { ...m, delay: (m.delay || 0) + i * step } : m);
      }));
      return { clips: clips.map((c) => ({ clip_id: c.id, ...describeMoves(c) })) };
    },
  },
];
