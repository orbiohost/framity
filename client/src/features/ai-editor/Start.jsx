'use client';
/* Step 1: files, a wish, a style. */
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Link2, Loader2, Mic, Paperclip, Square, X } from 'lucide-react';
import { AI_LIMITS, aiMusicCredits, highVideoCount, priceAt, rolesFor } from '@framity/shared/studio/aiEditor';
import { toast } from '@/components/ui/dialogs';
import { Select } from '@/components/ui/select';
import { useUpgrade } from '@/features/billing/UpgradeDialog';
import { AI_ACCEPT, aiApi } from './api';
import { NO_SKILLS } from '@/features/skills/api';
import { SkillChips } from '@/features/skills/SkillChips';
import { Changed, Customize } from './Customize';
import { clock, KindIcon, MODELS, ModelSwitch } from './parts';
import { ProjectBar } from './ProjectBar';
import { readProducts } from './productList';
import { startRecording } from './record';
import { ShopDialog } from './ShopDialog';

const EXAMPLES = [
  'The story of a proud king who tried to stop the wind…',
  'A launch film for my invoicing app, calm and precise, in 3D…',
  'Make a reel for my new kurta collection, starting at ₹799…',
  'Explain how black holes bend light, for children…',
  'एक किसान की कहानी, जिसने बारिश का इंतज़ार किया…',
  'Cut the pauses, add captions and small zooms…',
];

/** What a new video is made with: the choice, as far as the plan has it. */
export const modelFor = (draft, home) => (home.high === false || draft.model === 'lite' ? 'lite' : 'high');

/** The examples type themselves into the empty box, slowly; still for people who want less motion. */
function useTyping(active) {
  const [text, setText] = useState(EXAMPLES[0]);
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let which = 0, at = EXAMPLES[0].length, timer;
    const step = () => {
      const full = EXAMPLES[which];
      if (at < full.length) { at++; setText(full.slice(0, at)); timer = setTimeout(step, at === full.length ? 2600 : 42); } else { which = (which + 1) % EXAMPLES.length; at = 0; timer = setTimeout(step, 260); }
    };
    timer = setTimeout(step, 2600);
    return () => clearTimeout(timer);
  }, [active]);
  return text;
}

export function Start({ home, draft, setDraft, files, addFiles, setRole, removeFile, onStart, onBatch, busy, level, setMood, onShop, onStyles, campaigns, onProject, onNewProject }) {
  const { wish, link, style, options, products } = draft;
  const [linkOpen, setLinkOpen] = useState(!!link), [shopOpen, setShopOpen] = useState(false);
  const [rec, setRec] = useState(null), [hearing, setHearing] = useState(false);
  const pick = useRef(null), box = useRef(null);
  const example = useTyping(!wish);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(260, el.scrollHeight)}px`; } }, [wish]);
  useEffect(() => () => rec?.cancel(), [rec]);

  const stopRec = async (r) => {
    setRec(null);
    setMood(null);
    setHearing(true);
    try {
      const text = await aiApi.listen(await r.stop());
      if (text) setDraft((d) => ({ ...d, wish: `${d.wish ? `${d.wish.trim()} ` : ''}${text}`.slice(0, AI_LIMITS.wish) }));
      else toast.info('I heard nothing. Try again a little closer to the microphone.');
    } catch (e) { toast.error(e.message); } finally { setHearing(false); }
  };
  const talk = async () => {
    if (rec) return stopRec(rec);
    try {
      let r = null;
      r = await startRecording({ onLevel: (v) => { level.current = v; }, onEnd: () => r && stopRec(r) });
      setRec(r);
      setMood('listen');
    } catch (e) { toast.error(e.message); }
    return undefined;
  };

  const sending = files.some((f) => !f.error && f.progress < 1), bad = files.some((f) => f.error);
  const list = products?.length > 0;
  const campaign = campaigns.find((c) => c.id === draft.campaignId), known = campaign && ['about', 'offer', 'notes'].some((k) => campaign.brief[k]);
  const nothing = !files.length && !wish.trim() && !link.trim() && !list && !known;
  const why = nothing ? 'Add a file, or write what you want' : bad ? 'Take out the files that could not be added' : sending ? 'Your files are still being sent' : style === 'own' && !wish.trim() ? 'Write what the video should be' : '';
  const readList = async (file) => {
    if (!file) return set('products', []);
    const found = readProducts(await file.text());
    if (!found.length) return toast.error('No products were found in that file. It needs a name and a price for each.');
    if (found.length > AI_LIMITS.products) toast.info(`Only the first ${AI_LIMITS.products} products are used`);
    return set('products', found.slice(0, AI_LIMITS.products));
  };
  const custom = { home, options, onOptions: (v) => set('options', v), style, onStyle: (v) => set('style', v), products, onList: readList };
  const { openUpgrade } = useUpgrade();
  const model = modelFor(draft, home), n = list ? products.length : 1;
  const music = home.hasMusic ? aiMusicCredits(options, files, options.seconds) * n : 0, takes = priceAt(home.credits[model], 'video', options.seconds) * n + music;
  // nothing left on the Free plan, whose credits don't come back
  const locked = home.high === false && !(home.free > 0) && home.credits.left < takes;
  const short = model === 'high' && !(options.seconds > 0 && options.seconds <= 15) ? priceAt(home.credits.high, 'video', 15) * n : 0;
  // a plan has a number of Lune High videos a month
  const high = model === 'high' && !(home.free > 0) ? home.highVideos : null, counts = highVideoCount(options.seconds) * n;
  const over = !high || high.left >= counts ? '' : !high.left ? `You have made all ${high.limit} videos with Lune High of this month. Use Lune Lite. You get new ones ${high.when}`
    : `This counts as ${counts} videos with Lune High and you have ${high.left} left this month. ${high.left >= n ? 'Make it 15 seconds long, or use Lune Lite' : 'Use Lune Lite'}`;
  const cost = home.free > 0 && !list ? 'Your first one is free' : `${takes} credits${music ? `, about ${music} of them for AI music` : ''}${short ? `, 15 seconds only ${short}` : ''} · you have ${home.credits.left}${high ? `, and ${high.left} of ${high.limit} Lune High videos this month${counts > 1 ? ` (this counts as ${counts})` : ''}` : ''}`;

  return (
    <>
      <ProjectBar campaigns={campaigns} draft={draft} onPick={onProject} onNew={onNewProject} />
      <div className="aie-wish">
        <label className="sr-only" htmlFor="aie-wish">What should the video be?</label>
        <textarea id="aie-wish" ref={box} value={wish} maxLength={AI_LIMITS.wish} placeholder={example} onChange={(e) => set('wish', e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !why && !over && !busy && !locked) onStart(false); }} />

        {files.length > 0 && (
          <ul className="aie-fan" aria-label="Your files">
            {files.map((f, i) => (
              <li key={f.id} className="aie-file" data-bad={f.error || undefined} style={{ '--tilt': `${((i * 37) % 7) - 3}deg` }}>
                <div className="aie-pic" style={f.thumb ? { backgroundImage: `url(${f.thumb})` } : undefined} title={f.error || f.name}>
                  {!f.thumb && <KindIcon kind={f.kind} className="w-6 h-6" />}
                  {f.duration > 0 && <span className="absolute right-1 bottom-1.5 px-1 rounded bg-black/65 text-[10px] tabular-nums text-white">{clock(f.duration)}</span>}
                  {f.error ? <span className="absolute inset-0 grid place-items-center bg-rose-950/80 text-[10.5px] text-rose-100 p-1 text-center">{f.error}</span> : f.progress < 1 && <span className="aie-up" role="progressbar" aria-label={`Sending ${f.name}`} aria-valuenow={Math.round(f.progress * 100)}><i style={{ width: `${f.progress * 100}%` }} /></span>}
                </div>
                <Select className="aie-role" value={f.role} onChange={(role) => setRole(f.id, role)} options={rolesFor(f.kind).map(([id, name]) => [id, name])} ariaLabel={`What is ${f.name}?`} />
                <button type="button" className="aie-x" onClick={() => removeFile(f.id)} aria-label={`Remove ${f.name}`}><X className="w-3 h-3" /></button>
              </li>
            ))}
          </ul>
        )}

        {linkOpen && (
          <div className="px-4 pb-2"><input className="aie-field" value={link} onChange={(e) => set('link', e.target.value)} placeholder="Link to a product page: https://…" aria-label="Link to a product page" inputMode="url" autoFocus={!link} /></div>
        )}

        <div className="flex flex-wrap items-center gap-2 px-3 pb-3 pt-1">
          <input ref={pick} type="file" multiple accept={AI_ACCEPT} className="hidden" onChange={(e) => { addFiles([...e.target.files]); e.target.value = ''; }} />
          <button type="button" className="aie-btn" onClick={() => pick.current.click()}><Paperclip className="w-4 h-4" />Add files</button>
          <button type="button" className="aie-btn !px-2.5" onClick={() => setLinkOpen(!linkOpen)} aria-pressed={linkOpen} aria-label="Product link" title="Product link"><Link2 className="w-4 h-4" /></button>
          <button type="button" className="aie-btn !px-2.5" onClick={talk} disabled={hearing} aria-label={rec ? 'Stop recording' : 'Speak instead of typing'} title={rec ? 'Stop recording' : 'Speak instead of typing'}>
            {hearing ? <Loader2 className="w-4 h-4 animate-spin" /> : rec ? <Square className="w-4 h-4 fill-current text-brand" /> : <Mic className="w-4 h-4" />}
          </button>
          <Customize {...custom} onStyles={onStyles} onShop={() => setShopOpen(true)} />
          <ModelSwitch value={model} onChange={(v) => set('model', v)} prices={home.credits} seconds={options.seconds} high={home.high !== false} onLocked={openUpgrade} />
          <button type="button" className="aie-btn aie-main ml-auto !h-11 !px-5" disabled={!locked && (!!why || !!over || busy)} title={(!locked && (why || over)) || undefined} onClick={() => (locked ? openUpgrade() : list ? onBatch() : onStart(false))}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}{locked ? 'See the plans' : list ? `Make ${products.length} videos` : 'Plan my video'}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[12.5px] text-white/50">
        <span>{why && !nothing && !locked ? why : over && !locked ? `${over}.` : `${cost}. ${MODELS.find((m) => m.id === model).about}`}</span>
        {!list && !locked && <button type="button" className="underline underline-offset-4 decoration-white/25 hover:text-white disabled:opacity-40" disabled={!!why || !!over || busy} onClick={() => onStart(true)}>Make it without showing me the plan</button>}
      </div>

      <Changed {...custom} />
      <div className="mt-3"><SkillChips text={wish} place="editor" campaignId={draft.campaignId} value={draft.skills || NO_SKILLS} onChange={(v) => set('skills', v)} /></div>

      {shopOpen && <ShopDialog shop={home.shop} onSaved={onShop} onClose={() => setShopOpen(false)} />}
    </>
  );
}
