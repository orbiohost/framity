'use client';
/* All projects, and below them the videos that are in none. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Search } from 'lucide-react';
import { useStudio } from '@/components/StudioDialogs';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/dialogs';
import { RecentProjects } from '@/features/dashboard/components/RecentProjects';
import { useProjects } from '@/features/dashboard/useProjects';
import { campaignsApi, count, kindName } from './api';
import { Empty, Pictures, Swatches } from './parts';
import { ProjectDialog } from './ProjectDialog';

const GRID = 'grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4';

function Card({ c }) {
  const style = c.styles.find((s) => s.id === c.styleId);
  return (
    <Link href={`/projects/${c.id}`} className="group block rounded-xl border border-white/[0.07] bg-[#131111] overflow-hidden hover:border-white/[0.18] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/60">
      <Pictures thumbs={c.thumbs} className="h-[132px]" />
      <div className="p-3.5">
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0 truncate text-[14.5px] font-medium text-white/90 group-hover:text-white">{c.name}</span>
          {c.working && <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-brand-amber" aria-label="A video is being made" />}
          {style && <Swatches colors={style.colors} />}
        </div>
        <div className="mt-0.5 text-[12.5px] text-white/45 truncate">{count(c.videos, 'video')} · {kindName(c.kind)}</div>
      </div>
    </Link>
  );
}

export function ProjectsPage() {
  const router = useRouter(), { openUpload } = useStudio(), captions = useProjects();
  const [data, setData] = useState(null), [failed, setFailed] = useState(''), [query, setQuery] = useState(''), [making, setMaking] = useState(false), [loose, setLoose] = useState(null);
  const load = useCallback(() => campaignsApi.list().then((d) => { setData(d); setFailed(''); }).catch((e) => { setFailed(e.message); toast.error(e.message); }), []);
  useEffect(() => { load(); }, [load]);
  const q = query.trim().toLowerCase(), list = data?.campaigns || [], shown = q ? list.filter((c) => c.name.toLowerCase().includes(q)) : list;
  const where = data?.where, only = useMemo(() => (where ? (item) => !where[item.key] : () => false), [where]);

  return (
    <div className="max-w-[1280px] mx-auto">
      <header className="flex flex-wrap items-end gap-x-4 gap-y-3 mb-6">
        <div className="min-w-0 mr-auto">
          <h1 className="text-[24px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em] text-white">Projects</h1>
          <p className="mt-1 text-[13.5px] text-white/50">One project for each campaign, client or series. Its videos share one look, one brief and your skills.</p>
        </div>
        <Button variant="primary" onClick={() => setMaking(true)}><Plus strokeWidth={2.4} />New project</Button>
      </header>

      {failed && !data ? <Empty title="Your projects could not be loaded" action={<Button onClick={load}>Try again</Button>}>{failed}</Empty> : !data ? (
        <div className={GRID}>{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[196px] rounded-xl bg-white/[0.04] animate-pulse" />)}</div>
      ) : (
        <>
          {(list.length > 0 || loose > 0) && (
            <label className="relative block sm:max-w-[300px] mb-5">
              <span className="sr-only">Search projects and videos</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 pointer-events-none" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects and videos" className="w-full h-9 pl-9 pr-3 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[13px] text-white placeholder:text-white/35 outline-none focus:border-brand/60" />
            </label>
          )}
          {!list.length ? (
            <Empty title="Make your first project" action={<Button variant="primary" onClick={() => setMaking(true)}><Plus />New project</Button>}>
              Make one good video, keep its look, and make the next ones with new ideas in the same look for far fewer credits.
            </Empty>
          ) : shown.length ? <div className={GRID}>{shown.map((c) => <Card key={c.id} c={c} />)}</div>
            : <p className="py-8 text-center text-[13.5px] text-white/45">No project is called “{query.trim()}”</p>}

          <RecentProjects projects={captions.projects} loading={captions.loading} duplicate={captions.duplicate} remove={captions.remove} onUpload={openUpload} query={query}
            title="Videos not in a project" only={only} onCount={setLoose} onMoved={load} empty={null} />
        </>
      )}
      {making && <ProjectDialog onClose={() => setMaking(false)} onDone={(c) => router.push(`/projects/${c.id}`)} />}
    </div>
  );
}
