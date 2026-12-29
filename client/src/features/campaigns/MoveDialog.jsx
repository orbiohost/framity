'use client';
/* Which project does this video belong to? */
import { useEffect, useState } from 'react';
import { Check, FolderMinus, FolderOpen, Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/dialogs';
import { campaignsApi, count } from './api';
import { ProjectDialog } from './ProjectDialog';

export function MoveDialog({ video, onClose, onMoved }) {
  const [data, setData] = useState(null), [making, setMaking] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { campaignsApi.list().then(setData).catch((e) => { toast.error(e.message); onClose(); }); }, [onClose]);
  const now = data?.where[video.key];
  const move = async (to) => {
    setBusy(true);
    try {
      await campaignsApi.move(to?.id || null, [video]);
      toast.success(to ? `Moved to ${to.name}` : 'Taken out of the project');
      onMoved(to?.id || null);
      onClose();
    } catch (e) { toast.error(e.message); setBusy(false); }
  };
  if (making) return <ProjectDialog onClose={() => setMaking(false)} onDone={move} />;
  const row = 'w-full flex items-center gap-3 min-h-[48px] px-3 rounded-lg text-left text-[14px] hover:bg-white/[0.06] disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-brand/60';
  return (
    <Modal onClose={onClose} header={<><h2 className="text-[19px] font-semibold">Move to a project</h2><p className="mt-1 text-[13px] text-white/50 truncate">{video.title}</p></>}>
      {!data ? <div className="h-32 rounded-lg bg-white/[0.04] animate-pulse" /> : (
        <div className="space-y-0.5 -mx-2">
          <button type="button" className={row} disabled={busy} onClick={() => setMaking(true)}><Plus className="w-4 h-4 text-brand-soft" />New project</button>
          {data.campaigns.map((c) => (
            <button key={c.id} type="button" className={row} disabled={busy || c.id === now} onClick={() => move(c)}>
              <FolderOpen className="w-4 h-4 text-white/45" /><span className="flex-1 min-w-0 truncate">{c.name}</span>
              {c.id === now ? <Check className="w-4 h-4 text-brand-soft" /> : <span className="text-[12px] text-white/40">{count(c.videos, 'video')}</span>}
            </button>
          ))}
          {now && <button type="button" className={`${row} text-white/65`} disabled={busy} onClick={() => move(null)}><FolderMinus className="w-4 h-4 text-white/45" />Take it out of its project</button>}
        </div>
      )}
    </Modal>
  );
}
