'use client';
/* What every video of the project has in common. The AI reads it with each request. */
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AI_LANGUAGES } from '@framity/shared/studio/aiEditor';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/dialogs';
import { Select } from '@/components/ui/select';
import { useBrand } from '@/features/brand/store';
import { KINDS } from './api';
import { AREA, Field, FIELD } from './parts';

export function Brief({ c, onSave }) {
  const [b, setB] = useState(c.brief), [kind, setKind] = useState(c.kind), [kitId, setKitId] = useState(c.kitId), [busy, setBusy] = useState(false);
  const kits = useBrand((s) => s.kits), loadKits = useBrand((s) => s.load);
  useEffect(() => { loadKits(); }, [loadKits]);
  const set = (k) => (e) => setB((was) => ({ ...was, [k]: e.target ? e.target.value : e }));
  const changed = kind !== c.kind || kitId !== c.kitId || ['about', 'audience', 'offer', 'link', 'language', 'notes'].some((k) => (b[k] || '').trim() !== (c.brief[k] || ''));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { const now = await onSave({ kind, kitId, brief: b }); setB(now.brief); toast.success('Saved. New videos in this project use it.'); } catch (x) { toast.error(x.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="max-w-[720px] space-y-5">
      <p className="text-[13.5px] leading-relaxed text-white/55">Write it once. The AI Editor, the Assistant and your connected AI apps know it in every video of this project.</p>
      <Field label="What is it about?"><textarea className={AREA} rows={5} maxLength={1500} value={b.about || ''} onChange={set('about')} placeholder="The product or service, what is special about it, prices that may be shown" /></Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Who is it for?"><input className={FIELD} maxLength={300} value={b.audience || ''} onChange={set('audience')} placeholder="Young parents in small cities" /></Field>
        <Field label="Offer"><input className={FIELD} maxLength={300} value={b.offer || ''} onChange={set('offer')} placeholder="30% off until 5 November" /></Field>
        <Field label="Link"><input className={FIELD} maxLength={500} inputMode="url" value={b.link || ''} onChange={set('link')} placeholder="yourshop.com" /></Field>
        <Field label="Language"><Select className={FIELD} value={b.language || 'auto'} onChange={(v) => set('language')(v === 'auto' ? '' : v)} options={AI_LANGUAGES.map(([id, name]) => [id, name])} ariaLabel="Language" /></Field>
        <Field label="Kind"><Select className={FIELD} value={kind} onChange={setKind} options={KINDS} ariaLabel="Kind" /></Field>
        <Field label="Brand kit"><Select className={FIELD} value={kitId || ''} onChange={setKitId} options={[['', 'The usual one'], ...kits.map((k) => [k.id, k.name])]} ariaLabel="Brand kit" /></Field>
      </div>
      <Field label="Always, or never" hint="optional"><textarea className={AREA} rows={3} maxLength={1000} value={b.notes || ''} onChange={set('notes')} placeholder="Always end with our phone number. Never say “cheap”." /></Field>
      <Button variant="primary" disabled={!changed || busy}>{busy && <Loader2 className="animate-spin" />}Save</Button>
    </form>
  );
}
