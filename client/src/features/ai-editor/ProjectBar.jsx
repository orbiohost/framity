'use client';
/*
 * Which project the new video is for, and whether it gets the look of the project or a new one. In the look of
 * the project it starts with Lune Lite: the look is there already, what is needed is a new idea.
 */
import { useState } from 'react';
import { FolderOpen, Palette, Sparkles } from 'lucide-react';
import { AI_DEFAULTS } from '@framity/shared/studio/aiEditor';
import { Select } from '@/components/ui/select';
import { Swatches } from '@/features/campaigns/parts';
import { ProjectDialog } from '@/features/campaigns/ProjectDialog';

const OF_STYLE = ['voice', 'music', 'captions', 'cutout'];
/** The draft for this project. styleId: one of its styles, '' for a new look. usual: the model chosen when no style chooses. */
export function inProject(draft, c, styleId, { usual, hasMusic } = {}) {
  const style = c?.styles.find((s) => s.id === styleId), had = !!draft.styleId;
  // what an earlier style set goes with it; what the user set by hand stays
  const options = had ? { ...draft.options, ...Object.fromEntries(OF_STYLE.map((k) => [k, AI_DEFAULTS[k]])) } : { ...draft.options };
  if (style) for (const [k, v] of Object.entries(style.options)) if (v && !(v === 'ai' && !hasMusic)) options[k] = v;
  return { ...draft, campaignId: c?.id || '', styleId: style?.id || '', options, style: style ? 'auto' : draft.style, model: style ? 'lite' : had ? usual : draft.model };
}

export function ProjectBar({ campaigns, draft, onPick, onNew }) {
  const [making, setMaking] = useState(false);
  const c = campaigns.find((x) => x.id === draft.campaignId), same = !!draft.styleId && draft.style === 'auto', style = c?.styles.find((s) => s.id === draft.styleId) || c?.styles.find((s) => s.id === c.styleId) || c?.styles[0];
  const card = 'flex items-start gap-3 p-3.5 rounded-2xl border text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/60';
  return (
    <div className="mb-3 space-y-3">
      <Select className="aie-chip max-w-full" value={draft.campaignId || ''} ariaLabel="Project" menuWidth={260}
        onChange={(id) => (id === 'new' ? setMaking(true) : onPick(campaigns.find((x) => x.id === id) || null))}
        options={[['', 'No project'], ...campaigns.map((x) => [x.id, x.name]), ['new', 'New project…']]}>
        <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden /><span className="truncate">{c ? c.name : 'Add to a project'}</span>
      </Select>
      {style && (
        <div className="grid sm:grid-cols-2 gap-2" role="group" aria-label="Look of the video">
          <button type="button" aria-pressed={same} onClick={() => onPick(c, style.id)} className={`${card} ${same ? 'border-brand/70 bg-brand/10' : 'border-white/[0.09] hover:border-white/25'}`}>
            <Palette className="w-[18px] h-[18px] mt-0.5 shrink-0 text-brand-soft" aria-hidden />
            <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[14px] font-medium">New idea, same style<Swatches colors={style.colors} /></span><span className="block mt-0.5 text-[12.5px] leading-relaxed text-white/55">Looks like “{style.name}”, with a new story. Lune Lite is enough.</span></span>
          </button>
          <button type="button" aria-pressed={!same} onClick={() => onPick(c, '')} className={`${card} ${same ? 'border-white/[0.09] hover:border-white/25' : 'border-brand/70 bg-brand/10'}`}>
            <Sparkles className="w-[18px] h-[18px] mt-0.5 shrink-0 text-brand-soft" aria-hidden />
            <span className="min-w-0"><span className="block text-[14px] font-medium">Something completely new</span><span className="block mt-0.5 text-[12.5px] leading-relaxed text-white/55">Knows your project, with a look of its own.</span></span>
          </button>
        </div>
      )}
      {same && c.styles.length > 1 && <Select className="aie-chip max-w-full" value={draft.styleId} onChange={(id) => onPick(c, id)} options={c.styles.map((s) => [s.id, s.name])} ariaLabel="Style of the project" />}
      {making && <ProjectDialog onClose={() => setMaking(false)} onDone={async (made) => { await onNew(made); setMaking(false); }} />}
    </div>
  );
}
