'use client';
/* Step 4: the video, and everything one may want to do with it next. */
import { useEffect, useState } from 'react';
import { Check, Clapperboard, Copy, Download, FolderPlus, Loader2, Palette, Plus, Send, Sparkles, Star } from 'lucide-react';
import { AI_LANGUAGES, AI_LENGTHS, AI_SHAPES, aiMusicCredits, priceAt } from '@framity/shared/studio/aiEditor';
import { toast } from '@/components/ui/dialogs';
import { Select } from '@/components/ui/select';
import { useUpgrade } from '@/features/billing/UpgradeDialog';
import { ProjectDialog } from '@/features/campaigns/ProjectDialog';
import { aiApi } from './api';
import { clock, ModelSwitch } from './parts';

export function Result({ edit, home, onVersion, onStyle, onNew, onNext, onFinish }) {
  const { result, plan, options } = edit;
  const [busy, setBusy] = useState(false), [text, setText] = useState(''), [copied, setCopied] = useState(false), [saved, setSaved] = useState(false), [model, setModel] = useState(home.high === false ? 'lite' : edit.model), [ideas, setIdeas] = useState([]), [naming, setNaming] = useState(false);
  const { openUpgrade } = useUpgrade();
  useEffect(() => { let live = true; aiApi.ideas(edit.projectId).then((d) => live && setIdeas(d.ideas)).catch(() => {}); return () => { live = false; }; }, [edit.projectId]);
  const post = [result.caption, (result.hashtags || []).map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')].filter(Boolean).join('\n\n');
  const studio = `/studio/${edit.projectId}`;
  const [w, h] = (options.shape || '9:16').split(':').map(Number);
  const again = async (body) => { setBusy(true); try { await onVersion({ ...body, model }); } catch (e) { toast.error(e.message); setBusy(false); } };
  const base = priceAt(home.credits[model], 'version', options.seconds), music = home.hasMusic ? aiMusicCredits(options, edit.files, result.duration) : 0;
  const over = edit.until && edit.until < new Date().toISOString().slice(0, 10);
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-8 items-start">
      <div className="aie-video mx-auto" style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, calc(min(68vh, 640px) * ${w / h}))` }}>
        {result.preview ? <video src={result.preview} poster={result.cover || undefined} controls playsInline loop preload="metadata" aria-label={edit.title} />
          : result.cover ? <img src={result.cover} alt="" />
          : <div className="w-full h-full grid place-items-center p-6 text-center text-[13px] text-white/60">{result.needsEditor ? <span><Loader2 className="w-5 h-5 mx-auto mb-3 animate-spin" />Adding music and the preview…</span> : 'Open it in Studio to watch it.'}</div>}
      </div>

      <div className="space-y-6 min-w-0">
        <div>
          <h2 className="text-[22px] leading-tight font-semibold">{edit.title}</h2>
          <p className="mt-1 text-[13px] text-white/55">{clock(result.duration)} · {result.scenes.length} scenes{result.fixed > 0 && ` · checked, ${result.fixed} thing${result.fixed === 1 ? '' : 's'} improved`}</p>
          {over && <p className="mt-2 text-[13px] text-brand-amber">The offer in this video has ended. Change the date before you post it.</p>}
          {result.plain?.length > 0 && <p className="mt-2 text-[13px] text-white/60">{result.plain.length === 1 ? 'One scene is' : `${result.plain.length} scenes are`} simpler than planned, because the drawing did not work out. In Studio the Assistant can draw {result.plain.length === 1 ? 'it' : 'them'} again.</p>}
          {result.tune === 'free' && <p className="mt-2 text-[13px] text-white/60">The AI music could not be made, so this video has our free music. The credits for AI music were not taken.</p>}
          {result.todo.length > 0 && <p className="mt-2 text-[13px] text-white/60">{result.todo.map((t) => ({ sound: 'The music and sounds are not in yet.', preview: 'The preview is not made yet.' })[t]).join(' ')} <button type="button" className="underline underline-offset-2 hover:text-white" onClick={onFinish}>Finish it now</button></p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={studio} className="aie-btn aie-main !h-11 !px-5"><Clapperboard className="w-4 h-4" />Open in Studio</a>
            <a href={`${studio}?export=1`} className="aie-btn !h-11"><Download className="w-4 h-4" />Export</a>
            <button type="button" className="aie-btn !h-11" onClick={onNew}><Plus className="w-4 h-4" />New video</button>
          </div>
        </div>

        {plan && (
          <div className="aie-panel p-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Palette className="w-5 h-5 shrink-0 text-brand-soft" aria-hidden />
            <div className="min-w-0 flex-1 basis-[220px]">
              <h3 className="text-[14px] font-semibold">Like it? Make the next one in this style</h3>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/55">{`A new idea with the same colours, font and movement${edit.campaign ? `, in ${edit.campaign.name}` : ''}. ${priceAt(home.credits.lite, 'video', options.seconds)} credits with Lune Lite${edit.model === 'high' ? ` instead of ${priceAt(home.credits.high, 'video', options.seconds)}` : ''}.`}</p>
            </div>
            <button type="button" className="aie-btn" disabled={busy} onClick={async () => { if (!edit.campaign) return setNaming(true); setBusy(true); try { await onNext(); } catch (e) { toast.error(e.message); setBusy(false); } return undefined; }}>{edit.campaign ? <Plus className="w-4 h-4" /> : <FolderPlus className="w-4 h-4" />}Next video</button>
          </div>
        )}
        {naming && <ProjectDialog onClose={() => setNaming(false)} onDone={onNext} />}

        {ideas.length > 0 && (
          <div>
            <h3 className="aie-label">Could make it better</h3>
            <ul className="space-y-1.5">
              {ideas.map((x) => (
                <li key={x.id}><a href={`${studio}?ask=${encodeURIComponent(x.say)}`} className="aie-panel !rounded-xl flex items-center gap-3 px-3.5 py-2.5 hover:!border-white/25">
                  <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{x.title}</span><span className="block text-[12.5px] text-white/50">{x.why}</span></span>
                  <span className="shrink-0 text-[12px] text-white/50 tabular-nums">{x.credits ? `about ${x.credits} ${x.credits === 1 ? 'credit' : 'credits'}` : 'free tool'}</span>
                </a></li>
              ))}
            </ul>
            <p className="mt-1.5 text-[12px] text-white/40">Opens the Assistant in Studio with the words filled in. Nothing starts before you send them.</p>
          </div>
        )}

        <div>
          <span className="aie-label">This video again, made by</span>
          <ModelSwitch value={model} onChange={setModel} prices={home.credits} seconds={options.seconds} kind="version" high={home.high !== false} onLocked={openUpgrade} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) again({ wish: text }); }}>
          <label className="aie-label" htmlFor="aie-change">Change something <span className="text-white/35">· {base + music} credits{music > 0 && ' with new AI music'}, this one stays</span></label>
          <div className="flex gap-2">
            <input id="aie-change" className="aie-field !h-11" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="Another ending, brighter colours, calmer music…" />
            <button className="aie-btn !h-11" disabled={busy || !text.trim()} aria-label="Make it">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
          </div>
        </form>

        <div>
          <h3 className="aie-label">More versions <span className="text-white/35">· {base} credits each, this one stays{music > 0 && '. Another length or language gets new AI music: 1 credit more for every 3 seconds'}</span></h3>
          <div className="flex flex-wrap gap-2">
            {plan?.hooksShown.map((t, i) => i !== plan.hook && <button key={i} type="button" className="aie-chip max-w-full" disabled={busy} onClick={() => again({ hook: i })}><Sparkles className="w-3.5 h-3.5 shrink-0" /><span className="truncate">Opens with “{t}”</span></button>)}
            {AI_SHAPES.map(([id, name]) => id !== options.shape && <button key={id} type="button" className="aie-chip" disabled={busy} onClick={() => again({ shape: id })}>{name}</button>)}
            {AI_LENGTHS.map(([n, name]) => n > 0 && Math.abs(n - result.duration) > 6 && <button key={n} type="button" className="aie-chip" disabled={busy} onClick={() => again({ seconds: n })}>{name}</button>)}
            <Select className="aie-chip" disabled={busy} value="" onChange={(language) => again({ language })} options={AI_LANGUAGES.slice(1).map(([id, name]) => [id, name])} placeholder="Another language" ariaLabel="In another language" />
          </div>
        </div>

        {post && (
          <div className="aie-panel p-4">
            <div className="flex items-center justify-between mb-2"><h3 className="text-[13.5px] font-semibold">Text for your post</h3>
              <button type="button" className="aie-chip !h-8" onClick={async () => { try { await navigator.clipboard.writeText(post); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast.error('Copying is blocked in this browser'); } }}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-white/75 select-text">{post}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {result.cover && <a className="aie-chip" href={result.cover} download="cover.jpg"><Download className="w-3.5 h-3.5" />Cover picture</a>}
          {plan && <button type="button" className="aie-chip" disabled={saved} onClick={async () => { try { onStyle(await aiApi.saveStyle(edit.id, edit.title)); setSaved(true); toast.success('Saved. You will find it among the styles.'); } catch (e) { toast.error(e.message); } }}><Star className="w-3.5 h-3.5" />{saved ? 'Saved as my style' : 'Save as my style'}</button>}
        </div>
      </div>
    </div>
  );
}
