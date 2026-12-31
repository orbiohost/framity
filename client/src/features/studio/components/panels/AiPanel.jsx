'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Crosshair, Crop, Film, ImageMinus, Mic2, Music2, ScanFace, Scissors, Sparkles, Speech, Wand2, Waves, Zap, ZoomIn } from 'lucide-react';
import { useOpenStudio as useStudio } from '../../store';
import { clipEnd } from '../../model';
import { FILLER_WORDS } from '../../subtitles';
import { SILENCE, autoColorClip, beats, blurFaces, cutout, highlights, needClip, reframe, removeFillers, removeSilence, scenes, stabilize, trackMotion } from '../../aiTools';
import { CUTOUT_CREDITS } from '@framity/shared/studio/photoCutout';
import { useT } from '../../i18n';
import { autoZoomTask } from '../../saas';
import { PhotoCutoutButton } from '../PhotoCutoutButton';
import { Btn, InfoTip, Slider } from '../ui';


/** One tool, as a card: icon, name, what it does and its button; options (if any) fold out underneath. */
function ToolRow({ icon: Icon, title, hint, info, action, children }) {
  const [open, setOpen] = useState(false);
  const foldable = !!children;
  return (
    <div className="st-ai-row" data-open={open || undefined}>
      <div className="st-ai-main">
        <button type="button" className="st-ai-info" onClick={() => foldable && setOpen(!open)} aria-expanded={foldable ? open : undefined} aria-disabled={!foldable || undefined} tabIndex={foldable ? 0 : -1}>
          <span className="st-icon-tile"><Icon className="w-4 h-4" /></span>
          <span className="flex-1 min-w-0">
            <span className="st-ai-title">
              {title}
              {info && <InfoTip>{info}</InfoTip>}
              {foldable && <ChevronDown className="st-ai-chev w-3 h-3" />}
            </span>
            {hint && <span className="st-ai-hint">{hint}</span>}
          </span>
        </button>
        {action}
      </div>
      {foldable && open && <div className="st-ai-opts">{children}</div>}
    </div>
  );
}

/** Tools of one kind, in one colour. */
function Group({ title, color, children }) {
  return (
    <section className="st-ai-group" style={{ '--c': color }}>
      <h4 className="st-ai-group-title">{title}</h4>
      <div className="st-ai-cards">{children}</div>
    </section>
  );
}

function Chips({ value, options, onChange }) {
  return (
    <div className="flex gap-1">
      {options.map(([v, l]) => (
        <button key={v} type="button" className="st-chip !h-6 !px-2.5 flex-1" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

/** The single AI tools. (Writing what should change is the Assistant's own panel: Assistant.jsx.) */
export function AiPanel({ openTab }) {
  return <div className="st-scroll h-full st-ai"><AiTools openTab={openTab} /></div>;
}

function AiTools({ openTab }) {
  const t = useT();
  const router = useRouter();
  const [silenceDb, setSilenceDb] = useState(SILENCE.db);
  const [silenceMin, setSilenceMin] = useState(SILENCE.min);
  const [fillers, setFillers] = useState(FILLER_WORDS.join(', '));
  const [reframeTo, setReframeTo] = useState('9:16');
  const [highlightLen, setHighlightLen] = useState(30);
  const [zoomTo, setZoomTo] = useState(1.8);

  const run = (label, fn) => (
    <button type="button" className="st-btn sm st-ai-act" onClick={fn}>{label}</button>
  );

  return (
    <>
      <TargetLine />

      <Group title="Speech" color="#e8590c">
        <ToolRow icon={Mic2} title={t('Auto captions')} hint="Transcribe speech into captions" action={run('Open', () => openTab('captions'))} />
        <ToolRow icon={Scissors} title={t('Remove silence')} hint="Cut the pauses out of speech" info="Works on the selected clips, or the main track. Cuts ripple across tracks." action={run('Cut', () => removeSilence({ db: silenceDb, min: silenceMin }))}>
          <Slider label="Threshold" value={silenceDb} min={-60} max={-20} step={1} suffix=" dB" onChange={setSilenceDb} />
          <Slider label="Min length" value={silenceMin} min={0.2} max={3} step={0.1} suffix=" s" onChange={setSilenceMin} />
        </ToolRow>
        <ToolRow icon={Speech} title={t('Remove filler words')} hint="Um, uh, like… needs captions" action={run('Remove', () => removeFillers(fillers))}>
          <input className="st-input w-full" value={fillers} onChange={(e) => setFillers(e.target.value)} aria-label="Filler words, comma separated" />
        </ToolRow>
      </Group>

      <Group title="Video" color="#2f7de1">
        <ToolRow icon={Sparkles} title={t('Remove background')} hint="Cut out the person" action={<CutoutButton onClick={cutout} />} />
        <ToolRow icon={ImageMinus} title={t('Cut out a photo')} hint="Products, people, animals, anything" info={`Clean edges, also around hair. Uses ${CUTOUT_CREDITS} credits per photo; the original stays in your media.`} action={<PhotoCutoutAction />} />
        <ToolRow icon={Crop} title={t('Auto reframe')} hint={`Follow the face at ${reframeTo}`} info="Changes the project shape and keyframes each clip." action={run('Reframe', () => reframe(reframeTo))}>
          <Chips value={reframeTo} onChange={setReframeTo} options={[['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5'], ['16:9', '16:9']]} />
        </ToolRow>
        <ToolRow icon={ZoomIn} title="Zoom in on activity" hint="For screen recordings" info="Finds clicks, typing and menus in the recording and zooms in on them. Works on a recording, or a mockup with one on its screen. The zooms are keyframes you can change."
          action={run('Zoom', () => {
            const c = needClip(['video', 'compound'], 'a screen recording');
            if (c) autoZoomTask(c.id, { zoom: zoomTo });
          })}>
          <Slider label="Zoom" value={zoomTo} min={1.2} max={3} step={0.1} suffix="×" onChange={setZoomTo} />
        </ToolRow>
        <ToolRow icon={Film} title={t('Scene detection')} hint="Split at every shot change" action={run('Split', scenes)} />
        <ToolRow icon={Waves} title={t('Stabilize')} hint="Smooth shaky footage" action={run('Run', stabilize)} />
        <ToolRow icon={Crosshair} title={t('Track motion')} hint="Pin text or a sticker to an object" action={run('Track', trackMotion)} />
        <ToolRow icon={Wand2} title="Auto enhance" hint="Fix colour and exposure" action={run('Apply', autoColorClip)} />
        <ToolRow icon={ScanFace} title={t('Blur faces')} hint="Inspector › Mask › Blur faces" action={run('Open', blurFaces)} />
      </Group>

      <Group title="Music" color="#0f8f7e">
        <ToolRow icon={Music2} title={t('Detect beats')} hint="Add a marker on every beat" action={run('Markers', () => beats(false))}>
          <Btn size="sm" className="w-full" onClick={() => beats(true)}>Cut the main track on the beats</Btn>
        </ToolRow>
      </Group>

      <Group title="Create" color="#e0366f">
        <ToolRow icon={Zap} title={t('Highlights reel')} hint={`Best ${highlightLen}s into a new project`} action={run('Make', () => highlights(highlightLen, (to) => router.push(to)))}>
          <Chips value={highlightLen} onChange={setHighlightLen} options={[[15, '15s'], [30, '30s'], [60, '60s']]} />
        </ToolRow>
      </Group>
    </>
  );
}

/** Which clip the clip tools will use: the selection, else the clip under the playhead. */
function TargetLine() {
  const label = useStudio((s) => {
    const sel = s.doc?.clips.find((c) => c.id === s.selection[s.selection.length - 1]);
    const c = sel || s.doc?.clips.find((x) => ['video', 'image', 'audio'].includes(x.kind) && s.time >= x.start && s.time < clipEnd(x));
    return c ? `${sel ? 'Selected' : 'At playhead'}\u0000${c.name || c.kind}\u0000${c.kind}` : '';
  });
  const [where, name, kind] = label ? label.split('\u0000') : [];
  return (
    <div className="st-ai-target">
      {label ? (
        <>
          <span className="st-ai-target-k">{where}</span>
          <span className="truncate flex-1 min-w-0" title={name}>{name}</span>
          <span className="st-ai-kind">{kind}</span>
        </>
      ) : (
        <span style={{ color: 'var(--s-faint)' }}>Select a clip, or move the playhead over one</span>
      )}
    </div>
  );
}

/** For the selected photo, else the one under the playhead. */
function PhotoCutoutAction() {
  const id = useStudio((s) => {
    const sel = s.doc?.clips.find((c) => c.id === s.selection[s.selection.length - 1]);
    return (sel || s.doc?.clips.find((c) => c.kind === 'image' && s.time >= c.start && s.time < clipEnd(c)))?.id;
  });
  return <PhotoCutoutButton clipId={id} className="st-ai-act" />;
}

function CutoutButton({ onClick }) {
  const on = useStudio((s) => !!s.doc?.clips.find((c) => c.id === s.selection[s.selection.length - 1])?.cutout);
  return (
    <button type="button" className="st-btn sm st-ai-act" aria-pressed={on} onClick={onClick}>{on ? 'On' : 'Off'}</button>
  );
}
