'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Captions, Clapperboard, FolderPlus, Loader2, Plus, WandSparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuth } from './AuthProvider';
import { useStudio } from './StudioDialogs';
import { toast } from './ui/dialogs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Tip } from './ui/tooltip';

const ProjectDialog = dynamic(() => import('@/features/campaigns/ProjectDialog').then((m) => m.ProjectDialog), { ssr: false });

/** The one button to start anything, from every page. onPick: the phone's drawer closes. */
export function CreateMenu({ collapsed, onPick }) {
  const router = useRouter();
  const { user } = useAuth();
  const studio = useStudio();
  const [busy, setBusy] = useState(false), [project, setProject] = useState(false);

  // an empty upright video; its shape can be changed in the Studio. Loaded here, so the pages stay light
  const blank = async () => {
    setBusy(true);
    try {
      const [{ db }, { newProject }] = await Promise.all([import('@/features/studio/db'), import('@/features/studio/model')]);
      const doc = newProject({ name: 'New video', aspect: '9:16', resolution: '1080p', fps: 30, magnetic: false });
      await db.saveProject(doc);
      onPick?.();
      router.push(`/studio/${doc.id}`);
    } catch {
      toast.error("Couldn't create the video in this browser's storage");
    } finally {
      setBusy(false);
    }
  };
  const go = (then) => () => { onPick?.(); then(); };

  const items = [
    user?.features?.aiEditor && { id: 'ai', icon: WandSparkles, label: 'Video with AI', hint: 'Say your idea in one line', run: go(() => router.push('/ai-editor')) },
    { id: 'captions', icon: Captions, label: 'Captions for a video', hint: 'Upload it and get the words', run: go(() => studio?.openUpload()) },
    { id: 'blank', icon: Clapperboard, label: 'Empty video', hint: 'Edit it yourself in the Studio', run: blank },
    { id: 'project', icon: FolderPlus, label: 'Project', hint: 'Keep the videos of a campaign together', run: () => setProject(true) },
  ].filter(Boolean);

  return (
    <>
      <DropdownMenu modal={false}>
        <Tip label="Create" side="right" disabled={!collapsed}>
          <DropdownMenuTrigger asChild>
            <button type="button" disabled={busy} aria-label="Create" className={cn('flex items-center justify-center gap-2 h-10 rounded-xl bg-brand-gradient text-white text-[14px] font-semibold outline-none transition hover:brightness-110 active:brightness-95 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-70', collapsed ? 'w-10 mx-auto' : 'w-full')}>
              {busy ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <Plus className="w-[18px] h-[18px]" strokeWidth={2.4} />}
              {!collapsed && 'Create'}
            </button>
          </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent side={collapsed ? 'right' : 'bottom'} align="start" className="w-[290px] !bg-[#1f1b1a]">
          {items.map(({ id, icon: Icon, label, hint, run }) => (
            <DropdownMenuItem key={id} onSelect={run} className="gap-3 py-2.5">
              <span className="w-9 h-9 rounded-lg bg-white/[0.07] flex items-center justify-center shrink-0"><Icon className="text-white/80" /></span>
              <span className="min-w-0"><span className="block text-[14px] font-medium text-white">{label}</span><span className="block text-[12.5px] text-white/55">{hint}</span></span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {project && <ProjectDialog onClose={() => setProject(false)} onDone={(c) => { setProject(false); onPick?.(); router.push(`/projects/${c.id}`); }} />}
    </>
  );
}
