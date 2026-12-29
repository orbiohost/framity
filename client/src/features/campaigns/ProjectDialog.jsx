'use client';
/* A new project: its name, what kind it is and what it is about. Everything else has its place on its page. */
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/Modal';
import { campaignsApi, KINDS } from './api';
import { AREA, Field, FIELD } from './parts';

export function ProjectDialog({ onClose, onDone }) {
  const [name, setName] = useState(''), [kind, setKind] = useState('ads'), [about, setAbout] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try { await onDone(await campaignsApi.create({ name, kind, brief: { about } })); } catch (x) { setError(x.message); setBusy(false); }
  };
  return (
    <Modal onClose={onClose} header={<h2 className="text-[19px] font-semibold">New project</h2>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input className={FIELD} value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Diwali sale 2027" /></Field>
        <div role="group" aria-label="Kind" className="flex flex-wrap gap-2">
          {KINDS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}
              className={`h-9 px-3.5 rounded-full border text-[13px] font-medium transition-colors ${kind === id ? 'border-brand/70 bg-brand/15 text-white' : 'border-white/[0.1] text-white/65 hover:text-white'}`}>{label}</button>
          ))}
        </div>
        <Field label="What is it about?" hint="optional">
          <textarea className={AREA} rows={4} maxLength={1500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="What you sell, who it is for, the offer. The AI knows this in every video of the project, so you write it once." />
        </Field>
        {error && <p className="text-[13px] text-ios-red" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!name.trim() || busy}>{busy && <Loader2 className="animate-spin" />}Create project</Button>
        </div>
      </form>
    </Modal>
  );
}
