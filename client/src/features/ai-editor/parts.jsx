'use client';
// Small pieces the steps of the AI Editor share.
import { AudioLines, Film, Gem, Grid2x2, Image as ImageIcon, List, MapPin, Lock, Mic, PenLine, Quote, SplitSquareHorizontal, Sparkles, Tag, Wand2, Zap } from 'lucide-react';
import { priceAt } from '@framity/shared/studio/aiEditor';

const STYLE_ICONS = { wand: Wand2, tag: Tag, gem: Gem, grid: Grid2x2, mic: Mic, wave: AudioLines, zap: Zap, spark: Sparkles, quote: Quote, split: SplitSquareHorizontal, list: List, pin: MapPin, film: Film, pen: PenLine };
export const StyleIcon = ({ name, ...props }) => { const I = STYLE_ICONS[name] || Wand2; return <I {...props} />; };
const KIND_ICONS = { video: Film, audio: AudioLines, image: ImageIcon };
export const KindIcon = ({ kind, ...props }) => { const I = KIND_ICONS[kind] || Film; return <I {...props} />; };

export const clock = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.round((s || 0) % 60)).padStart(2, '0')}`;

/** The two AI models a video can be made with. Lune High is a button to the plans for whoever does not have it. */
export const MODELS = [
  { id: 'lite', name: 'Lune Lite', about: 'Quick and good value. Draws your scenes from our library of people, places and things.' },
  { id: 'high', name: 'Lune High', about: 'The most creative: it writes every scene as its own animation, then looks at it and improves it.' },
];
export const modelName = (id) => MODELS.find((m) => m.id === id)?.name || 'Lune High';

export function ModelSwitch({ value, onChange, prices, seconds, high, onLocked }) {
  return (
    <div className="aie-models" role="group" aria-label="AI model">
      {MODELS.map((m) => {
        const locked = m.id === 'high' && !high;
        return (
          <button key={m.id} type="button" aria-pressed={value === m.id} title={locked ? 'Lune High comes with every paid plan' : m.about} onClick={() => (locked ? onLocked() : onChange(m.id))}>
            {locked && <Lock className="w-3 h-3" aria-hidden />}{m.name}<small>{priceAt(prices[m.id], 'video', seconds)}<span className="sr-only"> credits a video</span></small>
          </button>
        );
      })}
    </div>
  );
}

export function Select({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="aie-label">{label}</span>
      <select className="aie-field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}

export function Field({ label, value, onChange, warn, ...props }) {
  return (
    <label className="block min-w-0">
      {label && <span className="aie-label">{label}</span>}
      <input className="aie-field" {...(props.defaultValue === undefined ? { value: value ?? '', onChange: (e) => onChange(e.target.value) } : {})} data-warn={warn || undefined} {...props} />
    </label>
  );
}
