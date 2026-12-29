'use client';

import { creditsOf, useAuth } from '@/components/AuthProvider';
import { useUpgrade } from '@/features/billing/UpgradeDialog';

/** One row at the foot of the sidebar, only when there is a reason: the free plan, a trial, or something that runs out. */
export function UpgradeCard({ onOpen }) {
  const { usage } = useAuth();
  const { openUpgrade } = useUpgrade();
  const c = creditsOf(usage);
  if (!c) return null;

  const row = c.blocked ? [c.trial?.expired ? 'Your trial has ended' : 'No credits left', 'Get more']
    : c.storageFull ? ['Storage is full', 'Get more']
    : c.low ? ['Few credits left', 'Get more']
    : c.storage?.pct >= 80 ? ['Storage is almost full', 'Get more']
    : c.trial ? [`Trial: ${c.trial.daysLeft} day${c.trial.daysLeft === 1 ? '' : 's'} left`, 'See plans']
    : c.free ? ['Free plan', 'Upgrade'] : null;
  if (!row) return null;

  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2 pl-3 pr-2">
      <p className="flex-1 min-w-0 text-[13px] leading-snug font-medium text-white/90">{row[0]}</p>
      <button type="button" onClick={() => { onOpen?.(); openUpgrade(); }} className="shrink-0 h-8 px-3 rounded-lg text-[12.5px] font-semibold text-white bg-brand hover:brightness-110 active:brightness-95 transition outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        {row[1]}
      </button>
    </div>
  );
}
