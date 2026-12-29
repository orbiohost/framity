'use client';
/*
 * Write or change a skill. A new one begins with one box: say it in your own words, take a video you like, or
 * bring a SKILL.md file. What comes out is a draft that is looked over before it is saved.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileUp, Film, Loader2, Sparkles } from 'lucide-react';
import { SKILL_LIMITS, skillTokens } from '@framity/shared/studio/aiSkills';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/select';
import { AREA, Field, FIELD } from '@/features/campaigns/parts';
import { db } from '@/features/studio/db';
import { syncAll } from '@/features/studio/sync';
import { skillsApi } from './api';

/** skill: one to change ({ id, … }) or a draft to look over; say: words to begin with; else a new one. */
export function SkillDialog({ skill = null, say = '', onClose, onSaved }) {
  const [draft, setDraft] = useState(skill), [words, setWords] = useState((skill?.words || []).join(', '));
  const [raw, setRaw] = useState(say), [videos, setVideos] = useState(null), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const file = useRef(null);
  useEffect(() => { if (!skill) db.listProjects().then((l) => setVideos(l.filter((p) => p.clipCount > 0))).catch(() => setVideos([])); }, [skill]);
  const run = async (key, work) => { setBusy(key); setError(''); try { await work(); } catch (e) { setError(e.message); } finally { setBusy(''); } };
  const shape = useCallback((key, body, origin) => run(key, async () => { const s = await skillsApi.shape(body); setDraft({ ...s, origin }); setWords((s.words || []).join(', ')); }), []);
  const fromVideo = async (projectId) => { await syncAll().catch(() => {}); return shape('video', { projectId }, 'video'); };
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const size = draft ? Math.round((skillTokens(draft.text || '') / SKILL_LIMITS.text) * 100) : 0;
  const save = (e) => {
    e.preventDefault();
    run('save', async () => { const body = { name: draft.name, about: draft.about, text: draft.text, words: words.split(',').map((w) => w.trim()).filter(Boolean) }; onSaved(draft.id ? await skillsApi.update(draft.id, body) : await skillsApi.create({ ...body, origin: draft.origin || 'own' })); onClose(); });
  };
  const wrong = error && <p className="text-[13px] text-ios-red" role="alert">{error}</p>;

  if (!draft) return (
    <Modal onClose={onClose} header={<><h2 className="text-[19px] font-semibold">New skill</h2><p className="mt-1 text-[13px] text-white/50">Say how you like your videos edited. The AI follows it when it fits.</p></>}>
      <div className="space-y-4">
        <textarea className={AREA} rows={6} maxLength={8000} value={raw} autoFocus onChange={(e) => setRaw(e.target.value)} aria-label="How you like your videos edited"
          placeholder="In my ads the price comes in the first two seconds, large and yellow. Cuts are fast, on the beat. At the end always the logo and our phone number, for three seconds." />
        <Button variant="primary" className="w-full h-11" disabled={raw.trim().length < 10 || !!busy} onClick={() => shape('text', { text: raw }, 'own')}>{busy === 'text' ? <Loader2 className="animate-spin" /> : <Sparkles />}{busy === 'text' ? 'Putting it in order' : 'Make it a skill'}</Button>
        <div className="grid sm:grid-cols-2 gap-2">
          <Select className="h-11 px-3.5 rounded-[10px] bg-white/[0.05] border border-white/[0.08] text-[14px]" disabled={!videos?.length || !!busy} value="" onChange={fromVideo} searchable menuWidth={280} ariaLabel="Learn it from one of my videos" options={(videos || []).map((p) => [p.id, p.name])}>
            {busy === 'video' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4 text-white/55" />}<span className="flex-1">Learn it from a video</span>
          </Select>
          <Button className="h-11 !justify-start" disabled={!!busy} onClick={() => file.current.click()}>{busy === 'file' ? <Loader2 className="animate-spin" /> : <FileUp />}Open a SKILL.md file</Button>
          <input ref={file} type="file" accept=".md,.txt,text/markdown,text/plain" className="hidden" onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 40_000) setError('This file is too long for a skill. Keep the most important rules'); else shape('file', { text: await f.text() }, 'file'); }} />
        </div>
        {wrong}
      </div>
    </Modal>
  );
  return (
    <Modal onClose={onClose} header={<h2 className="text-[19px] font-semibold">{draft.id ? 'Change the skill' : 'Look it over'}</h2>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input className={FIELD} value={draft.name || ''} maxLength={60} onChange={set('name')} /></Field>
        <Field label="What it is good for"><input className={FIELD} value={draft.about || ''} maxLength={200} onChange={set('about')} /></Field>
        <Field label="What the AI should do"><textarea className={`${AREA} font-mono !text-[13px]`} rows={10} maxLength={12000} value={draft.text || ''} onChange={set('text')} /></Field>
        <p className={`!mt-1.5 text-[12px] ${size > 100 ? 'text-ios-red' : 'text-white/40'}`}>{size > 100 ? `${size - 100}% too long. Keep the most important rules` : `${size}% of the room used. Short skills are followed best`}</p>
        <Field label="Use it by itself when I write" hint="separate with commas"><textarea className={AREA} rows={2} value={words} onChange={(e) => setWords(e.target.value)} placeholder="price ad, offer reel, sale wala video" /></Field>
        {wrong}
        <div className="flex justify-end gap-2">
          {!skill && <Button type="button" variant="ghost" className="mr-auto" onClick={() => setDraft(null)}><ArrowLeft />Back</Button>}
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!!busy || size > 100 || !draft.name?.trim() || (draft.text || '').trim().length < 10}>{busy === 'save' && <Loader2 className="animate-spin" />}Save</Button>
        </div>
      </form>
    </Modal>
  );
}
