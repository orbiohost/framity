'use client';
/*
 * One project: its videos, what it is about, its look, its skills and its files. The look is kept from one
 * good video and goes along with the next ones, which are new ideas in the same look.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Check, Clapperboard, FolderInput, FolderOpen, FolderPlus, Loader2, MoreHorizontal, Palette, Plus, Sparkles, SquareArrowOutUpRight, Subtitles, Trash2, WandSparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useStudio } from '@/components/StudioDialogs';
import { Button, buttonVariants } from '@/components/ui/button';
import { confirmDialog, toast } from '@/components/ui/dialogs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Thumb } from '@/features/dashboard/components/RecentProjects';
import { storageApi } from '@/features/storage/api';
import { AddVideos } from './AddVideos';
import { aiVideoHref, campaignsApi, count, deleteVideo, kindName } from './api';
import { Brief } from './Brief';
import { MoveDialog } from './MoveDialog';
import { Empty, FIELD, PANEL, Swatches, Tabs } from './parts';
import { ProjectSkills } from './ProjectSkills';
import { Styles } from './Styles';

const TABS = ['videos', 'brief', 'styles', 'skills', 'files'];
const BUSY = ['working', 'queued', 'extracting', 'transcribing', 'translating', 'rendering'];
const MODEL = { lite: 'Lune Lite', high: 'Lune High' };
const readTab = () => { const t = new URLSearchParams(window.location.search).get('tab'); return TABS.includes(t) ? t : 'videos'; };
const hrefOf = (v) => (v.kind === 'captions' ? `/studio/open/${v.id}` : v.editId && v.status !== 'ready' ? `/ai-editor?v=${v.editId}` : `/studio/${v.id}`);
const credits = (n) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'credit' : 'credits'}`;
const STATE = { check: 'Plan is ready', error: 'Did not work', failed: 'Did not work', cancelled: 'Stopped' };

export function ProjectPage({ id }) {
  const router = useRouter(), { user } = useAuth(), { openUpload } = useStudio();
  const [data, setData] = useState(null), [failed, setFailed] = useState(null), [tab, setTab] = useState('videos'), [adding, setAdding] = useState(false), [naming, setNaming] = useState(false), [busy, setBusy] = useState(false);
  const ai = !!user?.features?.aiEditor;
  const load = useCallback(() => campaignsApi.get(id).then((d) => { setData(d); setFailed(null); }).catch(setFailed), [id]);
  useEffect(() => { load(); setTab(readTab()); }, [load]);
  const going = data?.videos.some((v) => BUSY.includes(v.status));
  useEffect(() => { if (!going) return undefined; const t = setInterval(load, 6000); return () => clearInterval(t); }, [going, load]);
  const pick = (next) => { setTab(next); window.history.replaceState(null, '', `/projects/${id}${next === 'videos' ? '' : `?tab=${next}`}`); };

  if (failed && !data) return <Empty title={failed.status === 404 ? 'This project is not there' : 'The project could not be loaded'} action={<>{failed.status !== 404 && <Button onClick={load}>Try again</Button>}<Button href="/projects">All projects</Button></>}>{failed.status === 404 ? 'It may have been deleted.' : failed.message}</Empty>;
  if (!data) return <div className="max-w-[1280px] mx-auto"><div className="h-8 w-56 rounded-lg bg-white/[0.05] animate-pulse" /><div className="mt-6 h-64 rounded-xl bg-white/[0.04] animate-pulse" /></div>;

  const { campaign: c, videos, styles } = data, style = styles.find((s) => s.id === c.styleId);
  const update = async (body) => { const campaign = await campaignsApi.update(id, body); setData((d) => ({ ...d, campaign })); return campaign; };
  const blank = async () => {
    setBusy(true);
    try { router.push(`/studio/${await campaignsApi.newVideo(id, { name: `${c.name} ${videos.length + 1}`, aspect: style?.options.shape })}`); } catch (e) { toast.error(e.message); setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirmDialog(videos.length ? 'Its brief, styles and skill choices are deleted. Its videos stay: you find them under "Videos not in a project".' : 'Its brief, styles and skill choices are deleted.', { title: `Delete "${c.name}"?`, confirmLabel: 'Delete project', danger: true }))) return;
    try { await campaignsApi.remove(id); router.push('/projects'); } catch (e) { toast.error(e.message); }
  };
  const keepLook = async (v) => {
    try {
      const s = await campaignsApi.saveStyle(id, v.editId ? { editId: v.editId } : { projectId: v.id });
      await load();
      toast.success(`Kept as the style "${s.name}". New videos in this project get this look.`);
    } catch (e) { toast.error(e.message); }
  };
  const newVideo = (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: 'primary' })} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Plus strokeWidth={2.4} />}New video</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[15rem]">
        {ai && style && <DropdownMenuItem onSelect={() => router.push(aiVideoHref(id))}><WandSparkles />New idea, same style</DropdownMenuItem>}
        {ai && <DropdownMenuItem onSelect={() => router.push(aiVideoHref(id, style ? 'none' : ''))}><Sparkles />{style ? 'AI video with a new look' : 'AI video'}</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => openUpload({ campaignId: id })}><Subtitles />Captions for a video</DropdownMenuItem>
        <DropdownMenuItem onSelect={blank}><Clapperboard />Empty video in Studio</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setAdding(true)}><FolderInput />Add videos I already have</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="max-w-[1280px] mx-auto">
      <Link href="/projects" className="inline-flex items-center gap-1.5 mb-4 text-[13px] text-white/50 hover:text-white"><ArrowLeft className="w-4 h-4" />All projects</Link>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-3 mb-5">
        <div className="min-w-0 flex-1 basis-[240px]">
          {naming ? (
            <form className="flex gap-2 max-w-[460px]" onSubmit={async (e) => { e.preventDefault(); const name = new FormData(e.currentTarget).get('name'); try { await update({ name }); setNaming(false); } catch (x) { toast.error(x.message); } }}>
              <input name="name" aria-label="Name" className={FIELD} defaultValue={c.name} maxLength={80} autoFocus onKeyDown={(e) => e.key === 'Escape' && setNaming(false)} /><Button variant="primary" className="h-10">Save</Button>
            </form>
          ) : <h1 className="text-[24px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em] text-white break-words">{c.name}</h1>}
          <p className="mt-1 text-[13px] text-white/50">{kindName(c.kind)} · {count(videos.length, 'video')}{data.credits > 0 && ` · ${credits(data.credits)} used`}</p>
        </div>
        {newVideo}
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonVariants({ size: 'icon', className: 'h-9 w-9' })} aria-label="More for this project"><MoreHorizontal /></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setNaming(true)}>Rename</DropdownMenuItem>
            <DropdownMenuItem destructive onSelect={remove}><Trash2 />Delete project</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <Tabs label="Parts of the project" value={tab} onChange={pick} tabs={[['videos', 'Videos', videos.length], ['brief', 'Brief'], ['styles', 'Styles', styles.length], ['skills', 'Skills', c.skillIds.length], ['files', 'Files']]} />

      <div className="pt-6">
        {tab === 'videos' && (
          <>
            {videos.length > 0 && <NextVideo id={id} style={style} ai={ai} />}
            {videos.length ? (
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-x-4 gap-y-6">
                {videos.map((v) => <Video key={`${v.kind}${v.id}`} v={v} onKeep={keepLook} onGone={load} />)}
              </ul>
            ) : (
              <Empty title="No videos in this project yet" action={<>{ai && <Button variant="primary" href={aiVideoHref(id)}><WandSparkles />Make the first one with AI</Button>}<Button onClick={() => setAdding(true)}><FolderInput />Add videos I already have</Button></>}>
                Make the first video as good as you can, with Lune High or with your own AI app. Then keep its look, and make the next ones with new ideas for far fewer credits.
              </Empty>
            )}
          </>
        )}
        {tab === 'brief' && <Brief c={c} onSave={update} />}
        {tab === 'styles' && <Styles id={id} c={c} styles={styles} ai={ai} reload={load} onUse={(styleId) => update({ styleId })} onVideos={() => pick('videos')} />}
        {tab === 'skills' && <ProjectSkills c={c} onSave={update} />}
        {tab === 'files' && <Files c={c} onFolder={(folderId) => setData((d) => ({ ...d, campaign: { ...d.campaign, folderId } }))} />}
      </div>
      {adding && <AddVideos id={id} onClose={() => setAdding(false)} onAdded={load} />}
    </div>
  );
}

/** What to do next: keep the look of a video, or make the next one in it. */
function NextVideo({ id, style, ai }) {
  if (!style) return (
    <div className={`${PANEL} mb-6 flex items-center gap-3 p-4`}>
      <Palette className="w-5 h-5 shrink-0 text-brand-soft" />
      <p className="text-[13.5px] leading-relaxed text-white/70">Like how one of these looks? Choose <b className="font-medium text-white">Keep this look</b> in its menu. The next videos then get the same colours, font and movement, with new ideas.</p>
    </div>
  );
  return (
    <div className={`${PANEL} mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 p-4`}>
      <Swatches colors={style.look.colors} />
      <div className="min-w-0 flex-1 basis-[220px]">
        <div className="text-[14px] font-medium text-white truncate">New videos look like “{style.name}”</div>
        <p className="mt-0.5 text-[13px] text-white/50">{ai ? 'A new idea in this look, with Lune Lite, for far fewer credits than the first one.' : 'The Assistant and your connected AI apps follow it too.'}</p>
      </div>
      {ai && <Button variant="primary" href={aiVideoHref(id)}><WandSparkles />New idea, same style</Button>}
    </div>
  );
}

function Video({ v, onKeep, onGone }) {
  const [moving, setMoving] = useState(false);
  const busy = BUSY.includes(v.status), bad = ['failed', 'error', 'cancelled'].includes(v.status), href = hrefOf(v), key = `${v.kind === 'captions' ? 'c' : 's'}_${v.id}`;
  const about = [v.kind === 'captions' ? 'Captions' : MODEL[v.model] || 'Studio', v.credits > 0 && credits(v.credits)].filter(Boolean).join(' · ');
  const remove = async () => {
    if (!(await confirmDialog("The video and its files are deleted from your account. This can't be undone.", { title: `Delete "${v.title}"?`, confirmLabel: 'Delete', danger: true }))) return;
    try { await deleteVideo(v); onGone(); } catch (e) { toast.error(e.message); }
  };
  return (
    <li className="group min-w-0">
      <Link href={href} className="relative block rounded-xl overflow-hidden ring-1 ring-white/[0.07] group-hover:ring-white/[0.18] outline-none focus-visible:ring-2 focus-visible:ring-brand/60" aria-label={v.title}>
        <Thumb item={{ ...v, kind: v.kind === 'captions' ? 'captions' : 'studio' }} className="aspect-[4/5]" zoom />
        {(busy || bad || v.status === 'check') && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-black/70 text-[11.5px] font-medium text-white">
            {busy ? <Loader2 className="w-3 h-3 animate-spin text-brand-amber" /> : bad ? <AlertTriangle className="w-3 h-3 text-ios-red" /> : <Check className="w-3 h-3 text-ios-green" />}{busy ? v.note || 'Being made' : STATE[v.status]}
          </span>
        )}
      </Link>
      <div className="mt-2 flex items-start gap-1">
        <Link href={href} className="min-w-0 flex-1" tabIndex={-1}><span className="block truncate text-[13.5px] font-medium text-white/90">{v.title}</span><span className="block mt-0.5 truncate text-[12px] text-white/45">{about}</span></Link>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`More for ${v.title}`} className="w-8 h-8 -mr-1 shrink-0 grid place-items-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] outline-none focus-visible:ring-2 focus-visible:ring-brand/60"><MoreHorizontal className="w-4 h-4" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[13rem]">
            <DropdownMenuItem asChild><Link href={href}><SquareArrowOutUpRight />Open</Link></DropdownMenuItem>
            {v.kind !== 'captions' && v.status === 'ready' && <DropdownMenuItem onSelect={() => onKeep(v)}><Palette />Keep this look</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => setMoving(true)}><FolderInput />Move or take out</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={remove}><Trash2 />Delete video</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {moving && <MoveDialog video={{ ...v, key }} onClose={() => setMoving(false)} onMoved={onGone} />}
    </li>
  );
}

/** The files its videos share: a folder of Storage. */
function Files({ c, onFolder }) {
  const [files, setFiles] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!c.folderId) return;
    storageApi.folder(c.folderId).then((d) => setFiles(d.files)).catch((e) => { setFiles([]); if (e.status !== 404) toast.error(e.message); });
  }, [c.folderId]);
  const make = async () => { setBusy(true); try { onFolder(await campaignsApi.folder(c.id)); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  if (!c.folderId) return <Empty title="A folder for the files of this project" action={<Button variant="primary" onClick={make} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <FolderPlus />}Make the folder</Button>}>Put the logo, photos, clips and music here once. In Studio you add them to any video from Storage.</Empty>;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4"><p className="mr-auto text-[13.5px] text-white/55">{files ? count(files.length, 'file') : '\u00a0'}</p><Button href={`/storage?folder=${encodeURIComponent(c.folderId)}`}><FolderOpen />Open in Storage to add files</Button></div>
      {files?.length > 0 && <ul className={`${PANEL} divide-y divide-white/[0.05]`}>{files.map((f) => <li key={f.id} className="px-4 h-11 flex items-center text-[13.5px] text-white/80"><span className="truncate">{f.name}</span></li>)}</ul>}
    </>
  );
}
