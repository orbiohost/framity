'use client';
/*
 * The free middle of the timeline toolbar: what is most often done to the selected clip, one click away.
 * A video, a sound, a photo and a text each have their own; with nothing selected it is empty. What
 * doesn't fit goes under "More".
 */
import { useLayoutEffect, useRef, useState } from 'react';
import {
  Activity, AudioLines, Captions, ChevronDown, Clapperboard, Crop, Crosshair, Gauge, ImageMinus, Music2, Orbit, Palette, PenLine, ScanFace, Scissors, Sparkles, Spline, Type,
  Volume2, Wand2, Waves,
} from 'lucide-react';
import { CUTOUT_CREDITS, photoOf } from '@framity/shared/studio/photoCutout';
import { useOpenStudio as useStudio } from '../../store';
import { edit } from '../../actions';
import { useT } from '../../i18n';
import { cutOutClip, putBackgroundBack } from '../../photoCutout';
import { openMenu } from '../ui';

const S = () => useStudio.getState();
/** The AI tools are only loaded when one is used: they bring the face and scene finders with them. */
const ai = (name, ...args) => () => import('../../aiTools').then((m) => m[name](...args));
const panel = (id) => () => S().showPanel(id);
const tab = (id) => () => { S().showPanel('properties'); S().setInspectorTab(id); };
const ask = (words) => () => { useStudio.setState({ assistantAsk: words }); S().showPanel('assistant'); };
const FADE = 0.5;

/** [id, icon, name, what it does, action, on] for a clip, the most used first. */
function toolsFor({ kind, cutout, cut, faded, id, assistant }) {
  const fade = ['fade', Spline, 'Fade in and out', faded ? 'Take the fades away' : 'Half a second at both ends', () => edit.updateClip(id, (c) => {
    const len = faded ? 0 : Math.min(FADE, c.duration / 2);
    Object.assign(c.audio, { fadeIn: len, fadeOut: len });
  }), faded];
  const captions = ['captions', Captions, 'Auto captions', 'Transcribe speech into captions', panel('text')];
  const silence = ['silence', Scissors, 'Remove silence', 'Cut the pauses out of speech', ai('removeSilence')];
  const enhance = ['enhance', Wand2, 'Auto enhance', 'Fix colour and exposure', ai('autoColorClip')];
  const animate = (to = 'anim') => ['animate', Orbit, 'Animate', 'Ready-made animations', tab(to)];
  if (kind === 'video') return [
    captions, silence,
    ['cutout', Sparkles, 'Remove background', 'Cut out the person', ai('cutout'), cutout],
    ['reframe', Crop, 'Auto reframe', 'Follow the face at 9:16. Changes the shape of the project', ai('reframe', '9:16')],
    ['stabilize', Waves, 'Stabilize', 'Smooth shaky footage', ai('stabilize')],
    enhance, animate(),
    ['speed', Gauge, 'Speed', 'Slow motion, fast motion and ramps', tab('speed')],
    ['scenes', Clapperboard, 'Scene detection', 'Split at every shot change', ai('scenes')],
    ['faces', ScanFace, 'Blur faces', 'Opens the mask settings', ai('blurFaces')],
  ];
  if (kind === 'audio') return [
    captions, silence,
    ['beats', Music2, 'Detect beats', 'Add a marker on every beat', ai('beats', false)],
    fade,
    ['volume', Volume2, 'Volume', 'Volume, voice and noise', tab('audio')],
    ['speed', Gauge, 'Speed', 'Faster or slower', tab('speed')],
    ['sounds', AudioLines, 'Sounds', 'Music, voices and sound effects', panel('sound')],
  ];
  if (kind === 'image' || kind === 'gif') return [
    kind === 'image' ? (cut
      ? ['cut', ImageMinus, 'Put background back', 'Use the original photo again', () => putBackgroundBack(id), true]
      : ['cut', ImageMinus, 'Cut out', `Products, people, animals, anything (${CUTOUT_CREDITS} credits)`, () => cutOutClip(id)])
      : ['cutout', Sparkles, 'Remove background', 'Cut out the person', ai('cutout'), cutout],
    ...(kind === 'image' ? [enhance] : []),
    animate(),
    ['colour', Palette, 'Colour', 'Colour and filters', tab('color')],
    ['track', Crosshair, 'Track motion', 'Pin it to something in the video', ai('trackMotion')],
  ];
  if (kind === 'text') return [
    ['style', Type, 'Style', 'Font, colour and ready-made styles', tab('text')],
    animate('textanim'),
    ...(assistant ? [['rewrite', PenLine, 'Rewrite with AI', 'Writes it into the Assistant first, so you can change the wish', ask('Write this shorter and catchier')]] : []),
    ['track', Crosshair, 'Track motion', 'Pin it to something in the video', ai('trackMotion')],
  ];
  if (kind === 'sticker' || kind === 'shape' || kind === 'motion') return [
    [kind, kind === 'motion' ? Activity : Palette, 'Look', 'Colours and settings', tab(kind === 'motion' ? 'motion' : 'element')],
    animate(),
    ['track', Crosshair, 'Track motion', 'Pin it to something in the video', ai('trackMotion')],
  ];
  return [];
}

/** How many of the row's buttons fit, the "More" button included. */
function useFitting(key) {
  const row = useRef(null);
  const [n, setN] = useState(99);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    const fit = () => {
      const widths = [...el.querySelectorAll('[data-tool]')].map((b) => b.offsetWidth + 2);
      const room = el.clientWidth - 8;
      if (widths.reduce((a, b) => a + b, 0) <= room) return setN(widths.length);
      let left = room - 70, count = 0;
      while (count < widths.length && widths[count] <= left) left -= widths[count++];
      setN(count);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [key]);
  return [row, n];
}

export function ClipTools() {
  const t = useT();
  // a string, so the toolbar is only drawn again when one of these really changes
  const key = useStudio((s) => {
    const c = s.doc?.clips.find((x) => x.id === s.selection[s.selection.length - 1]);
    if (!c || s.viewOnly) return '';
    return JSON.stringify({ id: c.id, kind: c.kind, cutout: !!c.cutout, cut: c.kind === 'image' && !!photoOf(s.doc, c.mediaId), faded: c.audio?.fadeIn > 0 || c.audio?.fadeOut > 0, assistant: !!s.assistantOn });
  });
  const tools = key ? toolsFor(JSON.parse(key)) : [];
  const [row, fits] = useFitting(`${key}${t('More')}`);
  if (!tools.length) return <span />;
  const rest = tools.slice(fits);
  return (
    <div ref={row} className="st-cliptools" role="toolbar" aria-label={t('Tools for the selected clip')}>
      {tools.map(([id, Icon, name, hint, run, on], i) => (
        <button key={id} type="button" data-tool className="st-cliptool" data-out={i >= fits || undefined} tabIndex={i >= fits ? -1 : undefined} aria-hidden={i >= fits || undefined} aria-pressed={on === undefined ? undefined : !!on}
          title={`${t(name)}: ${t(hint)}`} onClick={run}>
          <Icon className="w-3.5 h-3.5" /><span>{t(name)}</span>
        </button>
      ))}
      {rest.length > 0 && (
        <button type="button" className="st-cliptool" aria-haspopup="menu" title={t('More tools for this clip')}
          onClick={(e) => openMenu(e, rest.map(([, , name, , run, on]) => ({ label: `${on ? '✓  ' : ''}${t(name)}`, onClick: run })))}>
          <span>{t('More')}</span><ChevronDown className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
