'use client';

/*
 * The text styles (one list, textStyles.js) as tiles, used by the Text panel and the text inspector.
 * Click: restyle the selected text (its words stay), or add new text when none is selected.
 */
import { Plus } from 'lucide-react';
import { useOpenStudio as useStudio } from '../store';
import { addClip } from '../actions';
import { useT } from '../i18n';
import { hasDevanagari } from '../engine/textLayout';
import { ALL_STYLE_CATEGORIES, ALL_TEXT_STYLES, applyTextStyle, sampleOf, styleTextFields, textStyleOf } from '../textStyles';
import { TextSample } from './TextPreview';
import { Card } from './inspector/controls';
import { LibraryHeart, LibraryList, remember } from './library/LibraryList';

const S = useStudio.getState;

const selectedTexts = (st) => st.selection.map((id) => st.doc?.clips.find((c) => c.id === id)).filter((c) => c?.kind === 'text' && c.text);

/** Apply a style to the selected text clips (one undo step), or add new text in that style. */
export function pickTextStyle(style) {
  const st = S();
  const texts = selectedTexts(st);
  if (!texts.length) {
    addClip('text', { text: styleTextFields(style) });
    return;
  }
  const ids = texts.map((c) => c.id);
  st.commit((d) => {
    for (const id of ids) {
      const c = d.clips.find((x) => x.id === id);
      if (c) applyTextStyle(c.text, style);
    }
  }, undefined, { clips: ids });
  st.notify(`${style.name} on ${ids.length > 1 ? `${ids.length} texts` : 'the text'}`);
}

// tiles show each style at a readable size, strokes and shadows scaled to match
const TILE_FONT = 17;
const tileU = (size) => (px) => `${((px * TILE_FONT) / Math.max(size || 80, 60)).toFixed(2)}px`;

/** One style as a tile. */
function StyleTile({ st, hindi, hasText, onPick }) {
  const t = useT();
  const sample = sampleOf(st, hindi);
  return (
    <button type="button" className="st-tpv" title={hasText ? `${st.name}: restyle the selected text` : `Add “${st.name}” text at the playhead`} onClick={onPick}>
      <span className="st-tpv-frame px-1.5">
        {!hasText && <span className="st-tpv-add"><Plus className="w-2.5 h-2.5" />{t('Add')}</span>}
        <TextSample content={sample} text={{ ...st.style, content: sample, box: false }} anim={st.style.anim || NO_ANIM} u={tileU(st.style.size)} fontSize={TILE_FONT} />
        <LibraryHeart kind="text" id={st.id} />
      </span>
      <span className="st-tpv-name">{st.name}</span>
    </button>
  );
}
const NO_ANIM = {};
const ITEMS = ALL_TEXT_STYLES.map((s) => ({ id: s.id, name: s.name, group: s.category, about: `${s.text} ${s.sampleEn} ${s.sampleHi} ${s.style.font}` }));
const GROUPS = ALL_STYLE_CATEGORIES.map((c) => [c, c]);

/** Every style: search, favourites and folding groups. The Text panel and the inspector share what is open and starred. */
export function TextStyleLibrary({ columns = 'st-tpv-grid', ...rest }) {
  // Hindi samples when the selected text is Hindi
  const hindi = useStudio((s) => selectedTexts(s).some((c) => hasDevanagari(c.text.content)));
  const hasText = useStudio((s) => selectedTexts(s).length > 0);
  return (
    <LibraryList kind="text" items={ITEMS} groups={GROUPS} columns={columns} placeholder="Search text styles" firstOpen="Basic" {...rest}
      tile={(x, { key }) => { const st = textStyleOf(x.id); return <StyleTile key={key} st={st} hindi={hindi} hasText={hasText} onPick={() => { remember('text', st.id); pickTextStyle(st); }} />; }} />
  );
}

/** The inspector's Styles card. */
export function TextStyleCard() {
  const t = useT();
  return <Card id="text.styles" title={t('Styles')} defaultOpen summary={`${ALL_TEXT_STYLES.length}`}><TextStyleLibrary columns="st-tpv-grid st-tpv-3" /></Card>;
}
