/* A code scene in the inspector: its words, colours and numbers, what is wrong with it, and the code. */
import { useState, useSyncExternalStore } from 'react';
import { Code2, RotateCcw } from 'lucide-react';
import { checkCode } from '@framity/shared/studio/codeScene';
import { codeState, onCodeState, retryCode } from '../../engine/code/host';
import { MOTION_FONTS } from '../../engine/motion';
import { useStudio } from '../../store';
import { useT } from '../../i18n';
import { ColorInput, Dropdown, NumberBox } from '../ui';
import { upd } from './common';
import { Card } from './controls';

const FONT_OPTIONS = MOTION_FONTS.map((f) => [f, f]);

export function CodeTab({ clip }) {
  const t = useT(), { code } = clip;
  const state = useSyncExternalStore(onCodeState, () => codeState(clip.id), () => null);
  const media = useStudio((s) => s.doc.media).filter((m) => ['video', 'image', 'gif'].includes(m.type));
  const [draft, setDraft] = useState(null), [wrong, setWrong] = useState(null);
  const set = (id, value) => upd(clip, (c) => { c.code = { ...c.code, fields: c.code.fields.map((f) => (f.id === id ? { ...f, value } : f)) }; }, `code.${id}`);
  const save = () => {
    const bad = checkCode(draft);
    if (bad) return setWrong(`${bad.line ? `${t('Line')} ${bad.line}: ` : ''}${bad.text}`);
    upd(clip, (c) => { c.code = { ...c.code, src: draft }; });
    setDraft(null);
    setWrong(null);
  };
  return (
    <div className="st-cards">
      {state?.error && (
        <Card defaultOpen title={t('This scene has a mistake')}>
          <p className="st-label !whitespace-normal">{state.line ? `${t('Line')} ${state.line}: ` : ''}{state.error}</p>
          <button type="button" className="st-btn sm" onClick={() => retryCode(clip.id)}><RotateCcw className="w-3.5 h-3.5" />{t('Try again')}</button>
        </Card>
      )}
      {code.fields.length > 0 && (
        <Card defaultOpen title={t('Words and colours')}>
          {code.fields.map((f) => f.type === 'color' ? <ColorInput key={f.id} label={f.label} value={f.value} onChange={(v) => set(f.id, v)} />
            : f.type === 'number' ? <div key={f.id} className="st-row"><span className="st-name">{f.label}</span><NumberBox value={f.value} onChange={(v) => set(f.id, v)} width={110} /></div>
              : f.type === 'font' ? <div key={f.id} className="st-row"><span className="st-name">{f.label}</span><Dropdown className="flex-1 min-w-0" value={f.value} onChange={(v) => set(f.id, String(v))} options={FONT_OPTIONS} searchable ariaLabel={f.label} /></div>
                : (
                  <label key={f.id} className="flex flex-col gap-1">
                    <span className="st-sub">{f.label}</span>
                    <textarea className="st-input !h-auto py-1.5 leading-snug" rows={Math.min(5, Math.max(1, Math.ceil(String(f.value).length / 34)))} value={f.value} onChange={(e) => set(f.id, e.target.value)} />
                  </label>
                ))}
        </Card>
      )}
      {code.media.length > 0 && media.length > 0 && (
        <Card defaultOpen title={t('Pictures and clips')}>
          {code.media.map((m, i) => (
            <div key={m.name} className="st-row">
              <span className="st-name truncate">{m.name}</span>
              <Dropdown className="flex-1 min-w-0" value={m.id} onChange={(v) => upd(clip, (c) => { c.code = { ...c.code, media: c.code.media.map((x, j) => (j === i ? { name: x.name, id: String(v) } : x)) }; })} options={media.map((x) => [x.id, x.name])} searchable ariaLabel={m.name} />
            </div>
          ))}
        </Card>
      )}
      <Card title={t('Code')} info={t('The scene is drawn by this code. Ask the Assistant to change it, or change it yourself.')}>
        <textarea className="st-input !h-auto py-2 font-mono !text-[11px] leading-relaxed" rows={16} spellCheck={false} wrap="off" aria-label={t('Code')} value={draft ?? code.src} onChange={(e) => { setDraft(e.target.value); setWrong(null); }} />
        {wrong && <p className="st-label !whitespace-normal" role="alert">{wrong}</p>}
        {draft !== null && draft !== code.src && (
          <div className="st-row">
            <button type="button" className="st-btn primary sm" onClick={save}><Code2 className="w-3.5 h-3.5" />{t('Use this code')}</button>
            <button type="button" className="st-btn ghost sm" onClick={() => { setDraft(null); setWrong(null); }}>{t('Cancel')}</button>
          </div>
        )}
      </Card>
    </div>
  );
}
