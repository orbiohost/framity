'use client';
/* The pieces every settings page is made of: a card with a title, rows split by thin lines, plain buttons. */
import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { accountApi } from './api';

const BASE = 'inline-flex items-center justify-center gap-1.5 shrink-0 h-9 rounded-[10px] text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/70 disabled:opacity-40 disabled:cursor-not-allowed';
export const btn = {
  primary: `${BASE} px-4 bg-white text-black hover:bg-white/90`,
  secondary: `${BASE} px-4 bg-white/[0.06] border border-white/[0.09] text-white hover:bg-white/[0.1]`,
  ghost: `${BASE} px-3 text-white/65 hover:text-white hover:bg-white/[0.06]`,
  danger: `${BASE} px-4 border border-ios-red/35 text-ios-red hover:bg-ios-red/10`,
};

export const CARD = 'rounded-xl border border-white/[0.08] bg-[#131111]';

export function SettingsCard({ title, description, action, children, className }) {
  return (
    <section className={cn(CARD, className)}>
      <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-4 border-b border-white/[0.07]">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-white">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-white/55">{description}</p>}
        </div>
        {action}
      </div>
      <div className="divide-y divide-white/[0.07]">{children}</div>
    </section>
  );
}

/** One setting: its name on the left, its control on the right; under each other on a phone. */
export function Row({ title, description, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[14px] font-medium text-white/90">{title}</div>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-white/55">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function Label({ children, hint }) {
  return (
    <span className="flex items-baseline justify-between gap-3 mb-1.5">
      <span className="text-[13px] font-medium text-white/75">{children}</span>
      {hint && <span className="text-[12.5px] text-white/45">{hint}</span>}
    </span>
  );
}

export function useAccount() {
  const [data, setData] = useState(null), [error, setError] = useState('');
  const load = useCallback(() => accountApi.get().then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  return { data, setData, error, load };
}

export const Loading = ({ error }) => <div className="flex justify-center py-24">{error ? <p className="text-ios-red text-sm">{error}</p> : <Loader2 className="w-6 h-6 text-white/40 animate-spin" />}</div>;
