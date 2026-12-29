'use client';
/* The looks of a project: kept from its videos, one of them for new ones. */
import { useState } from 'react';
import { Check, Loader2, Pencil, Plus, Trash2, WandSparkles, X } from 'lucide-react';
import { VOICES } from '@framity/shared/studio/voices';
import { Button } from '@/components/ui/button';
import { confirmDialog, toast } from '@/components/ui/dialogs';
import { Modal } from '@/components/ui/Modal';
import { aiVideoHref, campaignsApi } from './api';
import { AREA, Empty, Field, FIELD, PANEL } from './parts';

const FROM = { high: 'From a video by Lune High', lite: 'From a video by Lune Lite', studio: 'From a video in Studio' };
const voiceName = (id) => VOICES.find(([v]) => v === id)?.[1];

export function Styles({ id, c, styles, ai, reload, onUse, onVideos }) {
  const [editing, setEditing] = useState(null), [busy, setBusy] = useState('');
  const run = async (key, work) => { setBusy(key); try { await work(); } catch (e) { toast.error(e.message); } finally { setBusy(''); } };
  const remove = async (s) => { if (await confirmDialog('Videos that were made in it stay as they are.', { title: `Delete the style "${s.name}"?`, confirmLabel: 'Delete', danger: true })) run(s.id, async () => { await campaignsApi.deleteStyle(id, s.id); await reload(); }); };
  if (!styles.length) return <Empty title="No styles yet" action={<Button onClick={onVideos}>See the videos</Button>}>Open the menu of a video you like and choose “Keep this look”. Its colours, font, drawing and movement are kept here for the next videos. Its scenes and story are not: every new video is a new idea.</Empty>;
  return (
    <>
      <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {styles.map((s) => {
          const used = s.id === c.styleId, voice = voiceName(s.options.voice);
          return (
            <li key={s.id} className={`${PANEL} overflow-hidden flex flex-col ${used ? '!border-brand/60' : ''}`}>
              <div className="flex h-14" aria-label={`Colours: ${s.look.colors.join(', ')}`} role="img">{s.look.colors.map((x) => <span key={x} className="flex-1" style={{ background: x }} />)}</div>
              <div className="flex-1 p-4">
                <div className="flex items-center gap-2"><h3 className="flex-1 min-w-0 truncate text-[14.5px] font-medium">{s.name}</h3>
                  <button type="button" aria-label={`Change ${s.name}`} title="Change" onClick={() => setEditing(s)} className="w-8 h-8 grid place-items-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08]"><Pencil className="w-4 h-4" /></button>
                  <button type="button" aria-label={`Delete ${s.name}`} title="Delete" disabled={!!busy} onClick={() => remove(s)} className="w-8 h-8 grid place-items-center rounded-lg text-white/50 hover:text-ios-red hover:bg-white/[0.08]"><Trash2 className="w-4 h-4" /></button>
                </div>
                <p className="text-[12.5px] text-white/45">{[FROM[s.from], s.look.font, voice && `Voice: ${voice}`].filter(Boolean).join(' · ')}</p>
                {(s.look.art || s.look.motion) && <p className="mt-2 text-[13px] leading-relaxed text-white/65 line-clamp-3">{s.look.art || s.look.motion}</p>}
              </div>
              <div className="flex flex-wrap gap-2 px-4 pb-4">
                {used ? <span className="inline-flex items-center gap-1.5 h-8 text-[13px] text-brand-soft"><Check className="w-4 h-4" />Used for new videos</span> : <Button size="sm" disabled={!!busy} onClick={() => run(s.id, () => onUse(s.id))}>{busy === s.id && <Loader2 className="animate-spin" />}Use for new videos</Button>}
                {ai && <Button size="sm" variant="ghost" className="ml-auto" href={aiVideoHref(id, s.id)}><WandSparkles />New video</Button>}
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <StyleDialog s={editing} onClose={() => setEditing(null)} onSave={async (body) => { await campaignsApi.updateStyle(id, editing.id, body); await reload(); setEditing(null); }} />}
    </>
  );
}

function StyleDialog({ s, onClose, onSave }) {
  const [name, setName] = useState(s.name), [colors, setColors] = useState(s.look.colors), [art, setArt] = useState(s.look.art), [motion, setMotion] = useState(s.look.motion), [busy, setBusy] = useState(false);
  const save = async (e) => { e.preventDefault(); setBusy(true); try { await onSave({ name, look: { colors, art, motion } }); } catch (x) { toast.error(x.message); setBusy(false); } };
  return (
    <Modal onClose={onClose} header={<h2 className="text-[19px] font-semibold">Change the style</h2>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input className={FIELD} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset><legend className="mb-1.5 text-[13px] font-medium text-white/75">Colours <span className="font-normal text-white/40">the first one is the background</span></legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((x, i) => (
              <span key={i} className="relative">
                <input type="color" value={x} aria-label={`Colour ${i + 1}`} onChange={(e) => setColors(colors.map((y, k) => (k === i ? e.target.value : y)))} className="w-11 h-11 rounded-lg bg-transparent cursor-pointer" />
                {colors.length > 2 && <button type="button" aria-label={`Remove colour ${i + 1}`} onClick={() => setColors(colors.filter((_, k) => k !== i))} className="absolute -top-1.5 -right-1.5 w-5 h-5 grid place-items-center rounded-full bg-[#3a3230]"><X className="w-3 h-3" /></button>}
              </span>
            ))}
            {colors.length < 6 && <button type="button" aria-label="Add a colour" onClick={() => setColors([...colors, '#ffffff'])} className="w-11 h-11 grid place-items-center rounded-lg border border-dashed border-white/20 text-white/50 hover:text-white"><Plus className="w-4 h-4" /></button>}
          </div>
        </fieldset>
        <Field label="How it is drawn"><textarea className={AREA} rows={4} maxLength={500} value={art} onChange={(e) => setArt(e.target.value)} placeholder="Flat shapes with soft shadows, lots of empty space" /></Field>
        <Field label="How it moves"><textarea className={AREA} rows={2} maxLength={300} value={motion} onChange={(e) => setMotion(e.target.value)} placeholder="Quick, with a small bounce" /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={busy || !name.trim()}>{busy && <Loader2 className="animate-spin" />}Save</Button></div>
      </form>
    </Modal>
  );
}
