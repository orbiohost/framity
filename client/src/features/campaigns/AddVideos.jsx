'use client';
/* Put videos there are already into a project: Studio edits, captions, AI videos. */
import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/dialogs';
import { dashboardApi } from '@/features/dashboard/api';
import { Thumb, toItems } from '@/features/dashboard/components/RecentProjects';
import { db } from '@/features/studio/db';
import { syncAll } from '@/features/studio/sync';
import { campaignsApi } from './api';

export function AddVideos({ id, onClose, onAdded }) {
  const [items, setItems] = useState(null), [on, setOn] = useState(() => new Set()), [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        await syncAll().catch(() => {});
        const [captions, edits, { where }] = await Promise.all([dashboardApi.listProjects(), db.listProjects().catch(() => []), campaignsApi.list()]);
        if (live) setItems(toItems(captions, edits).filter((i) => !i.shared && where[i.key] !== id).map((i) => ({ ...i, other: !!where[i.key] })));
      } catch (e) { if (live) { toast.error(e.message); setItems([]); } }
    })();
    return () => { live = false; };
  }, [id]);
  const toggle = (key) => setOn((was) => { const next = new Set(was); if (!next.delete(key)) next.add(key); return next; });
  const add = async () => {
    setBusy(true);
    try { await campaignsApi.move(id, items.filter((i) => on.has(i.key))); onAdded(); onClose(); } catch (e) { toast.error(e.message); setBusy(false); }
  };
  return (
    <Modal size="xl" onClose={onClose} header={<h2 className="text-[19px] font-semibold">Add videos</h2>}
      footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!on.size || busy} onClick={add}>{busy && <Loader2 className="animate-spin" />}{on.size ? `Add ${on.size} ${on.size === 1 ? 'video' : 'videos'}` : 'Add'}</Button></div>}>
      {!items ? <div className="py-16 grid place-items-center"><Loader2 className="w-5 h-5 animate-spin text-white/50" /></div> : !items.length ? <p className="py-12 text-center text-[14px] text-white/50">You have no other videos.</p> : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {items.map((i) => (
            <li key={i.key}>
              <button type="button" aria-pressed={on.has(i.key)} onClick={() => toggle(i.key)} className={`relative block w-full text-left rounded-xl overflow-hidden ring-1 outline-none focus-visible:ring-2 focus-visible:ring-brand/60 ${on.has(i.key) ? 'ring-2 ring-brand' : 'ring-white/[0.08] hover:ring-white/[0.2]'}`}>
                <Thumb item={i} className="aspect-video" />
                {on.has(i.key) && <span className="absolute top-2 right-2 w-6 h-6 grid place-items-center rounded-full bg-brand"><Check className="w-3.5 h-3.5" /></span>}
                <span className="block p-2.5"><span className="block truncate text-[13px] font-medium">{i.title}</span><span className="block mt-0.5 truncate text-[11.5px] text-white/45">{i.other ? 'In another project now' : i.kind === 'studio' ? 'Studio' : 'Captions'}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
