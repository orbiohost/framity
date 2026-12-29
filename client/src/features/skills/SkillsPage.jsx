'use client';
/* My skills, and the library of ready ones. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmDialog, toast } from '@/components/ui/dialogs';
import { Modal } from '@/components/ui/Modal';
import { SKILL_CATEGORIES } from '@framity/shared/studio/aiSkills';
import { count } from '@/features/campaigns/api';
import { Empty, PANEL, Switch, Tabs } from '@/features/campaigns/parts';
import { skillsApi } from './api';
import { SkillDialog } from './SkillDialog';

const FROM = { video: 'Learnt from a video', library: 'From the library', file: 'From a file', app: 'Written by your AI app' };

export function SkillsPage() {
  const [data, setData] = useState(null), [failed, setFailed] = useState(''), [tab, setTab] = useState('mine'), [editing, setEditing] = useState(null);
  const load = useCallback(() => skillsApi.list().then((d) => { setData(d); setFailed(''); }).catch((e) => setFailed(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const saved = (s) => { setData((d) => ({ ...d, mine: [s, ...d.mine.filter((x) => x.id !== s.id)] })); setTab('mine'); toast.success('Saved. It joins by itself when it fits, or you add it to a request.'); };
  const toggle = async (s) => { try { const now = await skillsApi.update(s.id, { enabled: !s.enabled }); setData((d) => ({ ...d, mine: d.mine.map((x) => (x.id === s.id ? now : x)) })); } catch (e) { toast.error(e.message); } };
  const remove = async (s) => {
    if (!(await confirmDialog("This can't be undone.", { title: `Delete the skill "${s.name}"?`, confirmLabel: 'Delete', danger: true }))) return;
    try { await skillsApi.remove(s.id); setData((d) => ({ ...d, mine: d.mine.filter((x) => x.id !== s.id) })); } catch (e) { toast.error(e.message); }
  };
  const full = data && data.mine.length >= data.most;
  return (
    <div className="max-w-[1080px] mx-auto">
      <header className="flex flex-wrap items-end gap-x-4 gap-y-3 mb-5">
        <div className="min-w-0 mr-auto">
          <h1 className="text-[24px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em] text-white">Skills</h1>
          <p className="mt-1 text-[13.5px] text-white/50">How you like your videos edited, written once. The AI Editor, the Assistant and your connected AI apps use them.</p>
        </div>
        <Button variant="primary" disabled={!data || full} title={full ? `At most ${data.most} skills` : undefined} onClick={() => setEditing({})}><Plus strokeWidth={2.4} />New skill</Button>
      </header>
      <Tabs label="Which skills" value={tab} onChange={setTab} tabs={[['mine', 'My skills', data?.mine.length], ['library', 'Library', data?.library.length]]} />
      <div className="pt-6">
        {failed && !data ? <Empty title="The skills could not be loaded" action={<Button onClick={load}>Try again</Button>}>{failed}</Empty>
          : !data ? <div className="h-48 rounded-xl bg-white/[0.04] animate-pulse" />
          : tab === 'library' ? <Library list={data.library} full={full} onCopy={(s) => setEditing({ skill: { ...s, id: undefined, name: `My ${s.name}`.slice(0, 60), origin: 'library' } })} />
          : !data.mine.length ? (
            <Empty title="You have no skills of your own yet" action={<><Button variant="primary" onClick={() => setEditing({})}><Plus />Write one</Button><Button onClick={() => setTab('library')}>See the library</Button></>}>
              Tell the AI once how you want your cuts, titles, colours and endings. You can write it in your own words, or let it learn from a video you made.
            </Empty>
          ) : (
            <ul className={`${PANEL} divide-y divide-white/[0.06]`}>
              {data.mine.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3.5">
                  <Switch on={s.enabled} onChange={() => toggle(s)} label={`Use ${s.name}`} />
                  <button type="button" onClick={() => setEditing({ skill: s })} className={`min-w-0 flex-1 text-left outline-none focus-visible:underline ${s.enabled ? '' : 'opacity-55'}`}>
                    <span className="block truncate text-[14.5px] font-medium">{s.name}</span>
                    <span className="block mt-0.5 truncate text-[12.5px] text-white/50">{[s.about, FROM[s.origin], s.used > 0 && `used ${count(s.used, 'time')}`].filter(Boolean).join(' · ')}</span>
                  </button>
                  <button type="button" aria-label={`Change ${s.name}`} title="Change" onClick={() => setEditing({ skill: s })} className="w-9 h-9 grid place-items-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08]"><Pencil className="w-4 h-4" /></button>
                  <button type="button" aria-label={`Delete ${s.name}`} title="Delete" onClick={() => remove(s)} className="w-9 h-9 grid place-items-center rounded-lg text-white/50 hover:text-ios-red hover:bg-white/[0.08]"><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          )}
      </div>
      {editing && <SkillDialog skill={editing.skill} onClose={() => setEditing(null)} onSaved={saved} />}
    </div>
  );
}

function Library({ list, full, onCopy }) {
  const [query, setQuery] = useState(''), [group, setGroup] = useState(''), [open, setOpen] = useState(null), [busy, setBusy] = useState('');
  const groups = useMemo(() => { const has = new Set(list.map((s) => s.category)); return SKILL_CATEGORIES.filter(([id]) => has.has(id)); }, [list]);
  const q = query.trim().toLowerCase(), shown = list.filter((s) => (!group || s.category === group) && (!q || `${s.name} ${s.about} ${s.words || ''}`.toLowerCase().includes(q)));
  const read = async (s, then) => { setBusy(s.id); try { then(await skillsApi.read(s.id)); } catch (e) { toast.error(e.message); } finally { setBusy(''); } };
  return (
    <>
      <p className="mb-4 text-[13.5px] text-white/55">These come with Framity and join by themselves when they fit. Make your own copy of one to change it.</p>
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <label className="relative w-full sm:w-[260px]"><span className="sr-only">Search the library</span><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 pointer-events-none" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the library" className="w-full h-9 pl-9 pr-3 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[13px] placeholder:text-white/35 outline-none focus:border-brand/60" /></label>
        {[['', 'All'], ...groups].map(([g, name]) => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={`h-9 px-3 rounded-lg text-[13px] font-medium ${group === g ? 'bg-white/[0.12] text-white' : 'text-white/55 hover:text-white'}`}>{name}</button>)}
      </div>
      {!shown.length ? <p className="py-10 text-center text-[13.5px] text-white/45">{list.length ? 'Nothing matches.' : 'The library is empty.'}</p> : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shown.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={busy === s.id} onClick={() => read(s, setOpen)} className={`${PANEL} w-full h-full p-4 text-left hover:border-white/[0.18] outline-none focus-visible:ring-2 focus-visible:ring-brand/60`}>
                <span className="flex items-center gap-2 text-[14px] font-medium"><span className="min-w-0 flex-1 truncate">{s.name}</span>{busy === s.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}</span>
                <span className="block mt-1 text-[12.5px] leading-relaxed text-white/50 line-clamp-2">{s.about}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Modal onClose={() => setOpen(null)} header={<><h2 className="text-[19px] font-semibold">{open.name}</h2><p className="mt-1 text-[13px] text-white/50">{open.about}</p></>}
          footer={<div className="flex justify-end"><Button variant="primary" disabled={full} title={full ? 'You have as many skills as you can have' : undefined} onClick={() => { onCopy(open); setOpen(null); }}><Copy />Make my own copy</Button></div>}>
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/75 select-text">{open.text}</p>
        </Modal>
      )}
    </>
  );
}
