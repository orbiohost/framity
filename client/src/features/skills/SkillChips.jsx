'use client';
/* Which skills go along with a request, each with a cross, and a list to add one. */
import { useEffect, useState } from 'react';
import { GraduationCap, X } from 'lucide-react';
import { Select } from '@/components/ui/select';
import { skillsApi, usePicked, without, withSkill } from './api';

/** A list of all skills, mine first. Nothing stays chosen in it: onPick(id). */
export function SkillSelect({ all, skip = [], onPick, className, disabled, children }) {
  const options = [['My skills', all.mine.filter((s) => s.enabled)], ['Library', all.library]]
    .map(([group, list]) => ({ group, options: list.filter((s) => !skip.includes(s.id)).map((s) => ({ value: s.id, label: s.name, hint: s.about || undefined })) })).filter((g) => g.options.length);
  return <Select className={className} disabled={disabled || !options.length} value="" onChange={onPick} options={options} searchable menuWidth={320} placeholder="Add a skill" ariaLabel="Add a skill">{children}</Select>;
}

const WHY = { chosen: 'You added it', project: 'From this project', mine: 'Your skill, it fits what you wrote', library: 'From the library, it fits what you wrote' };

export function SkillChips({ text, place, campaignId, value, onChange }) {
  const [all, setAll] = useState(null);
  const picked = usePicked({ text, place, campaignId, skills: value });
  useEffect(() => { skillsApi.list().then(setAll).catch(() => {}); }, []);
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Skills for this video">
      {picked.map((s) => (
        <span key={s.id} className="aie-tag" title={WHY[s.why]}><GraduationCap className="w-3.5 h-3.5 mr-1.5 text-brand-soft" aria-hidden />{s.name}
          <button type="button" aria-label={`Without the skill ${s.name}`} onClick={() => onChange(without(value, s.id))}><X className="w-3 h-3" /></button></span>
      ))}
      {all && <SkillSelect all={all} skip={picked.map((s) => s.id)} onPick={(id) => onChange(withSkill(value, id))} className="aie-chip !h-[30px]" />}
    </div>
  );
}
