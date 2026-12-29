'use client';
// Small pieces the project pages and the Skills page share.
import { Clapperboard } from 'lucide-react';
import { cn } from '@/lib/cn';

export const FIELD = 'w-full h-10 px-3 rounded-[10px] bg-white/[0.05] border border-white/[0.08] text-[14px] text-white placeholder:text-white/35 outline-none focus:border-brand/60 focus:ring-4 focus:ring-brand/15';
export const AREA = `${FIELD} !h-auto py-2.5 leading-relaxed resize-y`;
export const PANEL = 'rounded-xl border border-white/[0.07] bg-[#131111]';

export function Field({ label, hint, children, className }) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="block mb-1.5 text-[13px] font-medium text-white/75">{label}{hint && <span className="ml-1.5 font-normal text-white/40">{hint}</span>}</span>
      {children}
    </label>
  );
}

/** Tabs; on a phone they scroll sideways. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className="flex gap-6 overflow-x-auto scrollbar-none border-b border-white/[0.08]" role="group" aria-label={label}>
      {tabs.map(([id, name, n]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={cn('h-11 shrink-0 -mb-px border-b-2 text-[14px] font-medium transition-colors outline-none focus-visible:text-white', value === id ? 'border-brand text-white' : 'border-transparent text-white/50 hover:text-white')}>
          {name}{n > 0 && <span className="ml-1.5 text-[12px] font-normal text-white/40 tabular-nums">{n}</span>}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cn('relative w-10 h-6 shrink-0 rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:opacity-50', on ? 'bg-brand' : 'bg-white/[0.15]')}>
      <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform', on && 'translate-x-4')} />
    </button>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="py-14 px-6 rounded-xl border border-dashed border-white/[0.1] text-center">
      <div className="text-[15px] font-medium text-white/85">{title}</div>
      <p className="mt-1.5 mx-auto max-w-[460px] text-[13.5px] leading-relaxed text-white/50">{children}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Up to three pictures of a project, side by side. */
export function Pictures({ thumbs = [], className }) {
  if (!thumbs.length) return <div className={cn('grid place-items-center bg-[#171414]', className)}><Clapperboard className="w-7 h-7 text-white/20" strokeWidth={1.6} /></div>;
  return (
    <div className={cn('flex gap-px bg-[#171414] overflow-hidden', className)}>
      {thumbs.map((src, i) => <img key={i} src={src} alt="" loading="lazy" className="flex-1 min-w-0 h-full object-cover" />)}
    </div>
  );
}

export const Swatches = ({ colors = [] }) => <span className="inline-flex shrink-0" aria-hidden>{colors.slice(0, 5).map((c, i) => <i key={i} className="w-4 h-4 rounded-full border border-white/25 -ml-1 first:ml-0" style={{ background: c }} />)}</span>;
