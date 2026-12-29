'use client';
/* The skills that go along with every request in this project. Others still join by themselves when they fit. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { toast } from '@/components/ui/dialogs';
import { SkillSelect } from '@/features/skills/SkillChips';
import { skillsApi } from '@/features/skills/api';
import { PANEL } from './parts';

const MOST = 3;
export function ProjectSkills({ c, onSave }) {
  const [all, setAll] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { skillsApi.list().then(setAll).catch((e) => toast.error(e.message)); }, []);
  const byId = new Map([...(all?.library || []), ...(all?.mine || [])].map((s) => [s.id, s]));
  const save = async (skillIds) => { setBusy(true); try { await onSave({ skillIds }); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  // (one that was deleted since is not shown, and goes with the next change)
  const chosen = c.skillIds.filter((id) => byId.has(id));
  return (
    <div className="max-w-[720px]">
      <p className="mb-4 text-[13.5px] leading-relaxed text-white/55">These go along with every request in this project. Lune Lite takes the first two, Lune High all three. Without any, Framity picks the ones that fit by itself.</p>
      {chosen.length > 0 && (
        <ul className={`${PANEL} mb-4 divide-y divide-white/[0.06]`}>
          {chosen.map((id) => { const s = byId.get(id); return (
            <li key={id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1"><div className="text-[14px] font-medium truncate">{s.name}{s.enabled === false && <span className="ml-2 text-[12px] font-normal text-brand-amber">switched off</span>}</div><div className="text-[12.5px] text-white/50 line-clamp-1">{s.about}</div></div>
              <button type="button" disabled={busy} aria-label={`Take ${s.name} off this project`} onClick={() => save(chosen.filter((x) => x !== id))} className="w-9 h-9 grid place-items-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08]"><X className="w-4 h-4" /></button>
            </li>
          ); })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {all && chosen.length < MOST && <SkillSelect all={all} skip={chosen} disabled={busy} onPick={(id) => save([...chosen, id])} className="h-9 px-4 rounded-[10px] bg-white/[0.08] border border-white/[0.08] text-sm font-medium" />}
        <Link href="/skills" className="text-[13.5px] text-white/55 underline underline-offset-4 decoration-white/25 hover:text-white">See and write skills</Link>
      </div>
    </div>
  );
}
