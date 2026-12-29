// The style of a campaign: how a finished video looks and sounds, kept for the next ones, so that a cheaper
// model (or another app) makes videos that belong together. Only the look, never the scenes or the story:
// those are new in every video. It is read from what is stored with the video: no AI, no credits.
//   { base, look: { art, colors, font, world, motion, people }, options, voice, music, tune, seconds, scenes, facts: [text] }
// facts: what can be measured in a timeline (fonts, colours, animations, cuts), for a video made by hand or by an app.
import { AI_STYLES } from '@framity/shared/studio/aiEditor';
import { FONT_FAMILIES } from '@framity/shared/studio/catalog';
import { looksOf, measured } from './projectSummary.js';

const HEX = /^#[0-9a-f]{6}$/i;
const line = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const colours = (list) => [...new Set((Array.isArray(list) ? list : []).map((c) => line(c, 9).toLowerCase()).filter((c) => HEX.test(c)))].slice(0, 6);
const people = (list) => (Array.isArray(list) ? list : []).filter((p) => /^[a-z]{2,14}$/.test(p?.name || '')).slice(0, 4);

/** Of a video by the AI Editor, as its row is read (runner.js readEdit), and its timeline as it is now. */
export function styleOfEdit({ plan, input, result }, doc) {
  const { look = {} } = plan, o = input.options || {}, now = doc ? styleOfDoc(doc) : null;
  return cleanStyle({
    base: plan.style, look, options: { shape: o.shape, voice: o.voice, music: o.music, captions: o.captions, cutout: o.cutout }, music: plan.music, tune: plan.tune,
    seconds: result?.duration || plan.scenes.reduce((n, s) => n + (s.seconds || 0), 0), scenes: plan.scenes.length, facts: now?.facts || [], from: input.model === 'lite' ? 'lite' : 'high',
  });
}

/** Of any timeline: made by hand, by the Assistant or by a connected app. */
export function styleOfDoc(doc) {
  const m = measured(doc);
  return cleanStyle({
    base: 'own', look: { colors: m.colors, font: m.font }, options: { shape: doc.settings?.aspect }, seconds: m.seconds, scenes: 0, facts: looksOf(doc), from: 'studio',
  });
}

/** From the page or an app as well: only the fields there are. */
export function cleanStyle(v = {}) {
  const look = v.look || {}, o = v.options || {}, pick = (x, list) => (list.includes(x) ? x : undefined);
  return {
    base: AI_STYLES.some((s) => s.id === v.base && s.id !== 'auto') ? v.base : 'own',
    look: { art: line(look.art, 500), colors: colours(look.colors), font: line(look.font, 60), world: line(look.world, 900), motion: line(look.motion, 300), people: people(look.people) },
    options: { shape: pick(o.shape, ['9:16', '1:1', '4:5', '16:9']), voice: line(o.voice, 30) || undefined, music: pick(o.music, ['auto', 'off', 'ai']), captions: pick(o.captions, ['auto', 'on', 'off']), cutout: pick(o.cutout, ['auto', 'on', 'off']) },
    music: line(v.music, 30), tune: line(v.tune, 400), seconds: Math.round(Math.max(0, Number(v.seconds) || 0) * 10) / 10, scenes: Math.max(0, Math.round(Number(v.scenes) || 0)),
    facts: (Array.isArray(v.facts) ? v.facts : []).map((f) => line(f, 300)).filter(Boolean).slice(0, 10), from: pick(v.from, ['high', 'lite', 'studio']) || 'studio',
  };
}

/** For the plan of an AI video. */
export function styleForPlan(name, s) {
  const { look } = s;
  return [
    `This video belongs to a series with one look, "${name}". Keep to this look exactly, and invent a new idea, story and scenes in it:`,
    look.art && `- Drawn like this: ${look.art}`, look.colors.length && `- Colours, background first: ${look.colors.join(', ')}`, look.font && `- Font: ${look.font}`, look.motion && `- Movement: ${look.motion}`,
    look.people.length && `- People of the series: ${look.people.map((p) => p.name).join(', ')}. Use the same names when they come back; other people only when the new idea needs them.`,
    look.world && `- What the earlier video had in it, only to use where the new idea needs it: ${look.world}`,
    s.seconds && s.scenes ? `- Pace: about ${Math.round((s.seconds / s.scenes) * 10) / 10} seconds a scene` : '', s.tune ? `- Music of the series: ${s.tune}` : '',
    !look.art && s.facts.length ? `- Measured in the earlier video:\n${s.facts.map((f) => `  ${f}`).join('\n')}` : '',
  ].filter(Boolean).join('\n');
}

/** For whoever edits a timeline: the Assistant and connected apps. */
export function styleForEditor(name, s) {
  const { look } = s, has = new Set(s.facts.map((f) => /^- (\w+)/.exec(f)?.[1]));
  return [
    `The style of this project is "${name}". New things follow it, unless the user asks for another look:`,
    look.colors.length && !has.has('Colours') ? `- Colours: ${look.colors.join(', ')}` : '', look.font && !has.has('Fonts') ? `- Font: ${look.font}` : '',
    look.art && `- Look: ${look.art.slice(0, 300)}`, look.motion && `- Movement: ${look.motion}`, s.tune && `- Music: ${s.tune.slice(0, 200)}`, ...s.facts,
  ].filter(Boolean).join('\n');
}

const DEVANAGARI = ['Mukta', 'Hind', 'Noto Sans Devanagari', 'Khand', 'Anek Devanagari', 'Baloo 2', 'Kalam', 'Tiro Devanagari Hindi', 'Yatra One', 'Rozha One', 'Poppins'];
/** The look a model wrote, held to the one of the series: a model likes to change a colour or two. */
export function keepStyle(look, style, language = '') {
  if (!look || !style) return look;
  const s = style.look, hindi = /^(hi|mr|ne|hindi|marathi)\b/.test(language), known = new Map(s.people.map((p) => [p.name, p]));
  return {
    ...look, ...(s.art ? { art: s.art } : {}), ...(s.motion ? { motion: s.motion } : {}), ...(s.colors.length >= 3 ? { colors: s.colors } : {}),
    // (a font without Hindi letters would show another one)
    ...(s.font && (FONT_FAMILIES.includes(s.font) || s.art) && (!hindi || DEVANAGARI.includes(s.font)) ? { font: s.font } : {}),
    ...(look.people?.length ? { people: look.people.map((p) => known.get(p.name) || p) } : {}),
  };
}
