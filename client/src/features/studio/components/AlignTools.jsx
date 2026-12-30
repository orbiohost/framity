'use client';

/*
 * Align tools, shared by every place that offers them: the floating bar over the desktop viewer,
 * the header (tablets), the phone action bar and the Align panel. What the buttons do is in align.js.
 *
 * One clip lines up with the frame; several can line up with the frame or with each other, and
 * three or more can be spaced evenly.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import {
  Anchor, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter,
  AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, ChevronDown, Crosshair,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { useOpenStudio as useStudio } from '../store';
import { VISUAL_KINDS } from '../model';
import { align, distribute } from '../align';
import { activeGuide } from '../socialGuide';
import { toggleAnchorTool } from '../advanced/AnchorAligner';
import { takeEscape } from '@/lib/keysFirst';
import { portalHost } from './portalHost';
import { openMenu } from './ui';

export const ALIGNS = [
  ['left', 'Align left', AlignStartVertical],
  ['hcenter', 'Align centre (horizontal)', AlignCenterVertical],
  ['right', 'Align right', AlignEndVertical],
  ['top', 'Align top', AlignStartHorizontal],
  ['vcenter', 'Align middle (vertical)', AlignCenterHorizontal],
  ['bottom', 'Align bottom', AlignEndHorizontal],
];

// what several clips line up with; one choice for every align bar and panel
const useAlignTo = create(() => ({ to: 'frame' }));
const setTo = (to) => useAlignTo.setState({ to });

const TO_LABEL = { frame: 'to the frame', safe: 'to the safe area', selection: 'to each other' };
const TO_NAME = { frame: 'Frame', safe: 'Safe area', selection: 'Selection' };

/** How many selected clips can be aligned, and what they line up with. */
export function useAlign() {
  const count = useStudio((s) => {
    const kinds = new Map((s.doc?.clips || []).map((c) => [c.id, c.kind]));
    return s.selection.filter((id) => VISUAL_KINDS.includes(kinds.get(id))).length;
  });
  const guide = useStudio((s) => !!activeGuide(s.doc));
  const picked = useAlignTo((s) => s.to);
  // each choice while it means something: 'selection' needs several clips, 'safe' a social media guide
  const choices = ['frame', guide && 'safe', count > 1 && 'selection'].filter(Boolean);
  const target = choices.includes(picked) ? picked : 'frame';
  return { count, to: picked === 'safe' && !guide ? 'frame' : picked, setTo, target, choices };
}

const Sep = () => <span className="st-hsep" />;

function Tool({ icon: Icon, label, onClick, disabled }) {
  return <button type="button" className="st-htool" title={disabled ? `${label}: select a clip first` : label} aria-label={label} disabled={disabled} onClick={onClick}><Icon className="w-4 h-4" /></button>;
}

/** The buttons in a row: six edges and centres, centre in frame, then spacing and the target when they apply. */
export function AlignButtons() {
  const { count, target, choices } = useAlign();
  const toLabel = TO_LABEL[target];
  const centreIn = target === 'safe' ? 'safe' : 'frame';
  return (
    <>
      {ALIGNS.map(([mode, label, icon], i) => (
        <span key={mode} className="contents">
          {i === 3 && <Sep />}
          <Tool icon={icon} label={`${label} ${toLabel}`} disabled={!count} onClick={() => align(mode, target)} />
        </span>
      ))}
      <Sep />
      <Tool icon={Crosshair} label={centreIn === 'safe' ? 'Centre in the safe area' : 'Centre in frame'} disabled={!count} onClick={() => align('center', centreIn)} />
      {count > 2 && (
        <>
          <Sep />
          <Tool icon={AlignHorizontalDistributeCenter} label="Distribute horizontally (equal gaps)" onClick={() => distribute('h')} />
          <Tool icon={AlignVerticalDistributeCenter} label="Distribute vertically (equal gaps)" onClick={() => distribute('v')} />
        </>
      )}
      {choices.length > 1 && (
        <>
          <Sep />
          <button type="button" className="st-htool !w-auto shrink-0 whitespace-nowrap px-2 text-[11px] font-semibold" title={`Aligning ${toLabel}. Click to change`} onClick={() => setTo(choices[(choices.indexOf(target) + 1) % choices.length])}>
            {TO_NAME[target]}
          </button>
        </>
      )}
    </>
  );
}

/** The same choices as a menu, for places with room for one button only. */
export function openAlignMenu(e, state, extra = []) {
  openMenu(e, [...alignItems(state), ...extra]);
}

/** The Align menu's entries (phones have them as a submenu of More). */
export function alignItems({ count, target, choices }) {
  const toLabel = TO_LABEL[target];
  const centreIn = target === 'safe' ? 'safe' : 'frame';
  const check = (on, label) => `${on ? '✓  ' : '    '}${label}`;
  return [
    ...ALIGNS.map(([mode, label]) => ({ label: `${label} ${toLabel}`, onClick: () => align(mode, target) })),
    { label: centreIn === 'safe' ? 'Centre in the safe area' : 'Centre in frame', onClick: () => align('center', centreIn) },
    ...(choices.length > 1 ? ['-', ...choices.map((c) => ({ label: check(target === c, `Align ${TO_LABEL[c]}`), onClick: () => setTo(c) }))] : []),
    ...(count > 2 ? ['-',
      { label: 'Distribute horizontally', onClick: () => distribute('h') },
      { label: 'Distribute vertically', onClick: () => distribute('v') },
    ] : []),
  ];
}

/** Header (tablets): one button that opens the menu, while visual clips are selected. */
export function AlignMenuButton() {
  const state = useAlign();
  if (!state.count) return null;
  return (
    <button type="button" className="st-htool st-align st-align-menu" title="Align" aria-label="Align" aria-haspopup="menu" onClick={(e) => openAlignMenu(e, state)}>
      <AlignCenterVertical className="w-4 h-4" />
    </button>
  );
}

/**
 * The viewer's control bar (next to Guides and Zoom): one Align button with a drop-down panel.
 * It used to float over the picture; now nothing covers the frame while a clip is selected.
 * Disabled (not hidden) with nothing to align, so the bar never jumps.
 */
export function AlignViewerButton({ header = false }) {
  const state = useAlign();
  const one = state.count === 1;
  const anchorOpen = useStudio((s) => !!s.anchorTool);
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const pop = useRef(null);
  // in a panel's tab strip (which clips) the popup drops below the button, placed on the page
  const [at, setAt] = useState(null);
  useLayoutEffect(() => {
    if (!open || !header || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setAt({ top: r.bottom + 6, left: r.left + r.width / 2 });
  }, [open, header]);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (pop.current?.contains(e.target) || btn.current?.contains(e.target)) return;
      setOpen(false);
    };
    const giveBack = takeEscape(() => setOpen(false));
    window.addEventListener('pointerdown', close, true);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      giveBack();
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!state.count) setOpen(false);
  }, [state.count]);
  // out of the tab strip, which cuts off what hangs over it and moves what is fixed inside it
  const inPlace = (el) => (header ? createPortal(el, portalHost(btn.current)) : el);
  return (
    <div className="st-align-vb">
      <button ref={btn} type="button" className="st-htool st-menu-btn" aria-haspopup="true" aria-expanded={open} disabled={!state.count}
        title={state.count ? 'Align the selected clip' + (one ? '' : 's') : 'Align: select a clip on the preview or timeline'} aria-label="Align"
        onClick={() => setOpen((v) => !v)}>
        <AlignCenterVertical className="w-4 h-4" /><ChevronDown className="w-3 h-3 opacity-60" />
      </button>
      {open && inPlace((
        <div ref={pop} className="st-align-pop" data-header={header || undefined} role="toolbar" aria-label="Align"
          style={header ? { top: at?.top ?? -9999, left: at?.left ?? -9999 } : undefined}>
          <div className="st-align-pop-row"><AlignButtons /></div>
          {one && (
            <div className="st-align-pop-row">
              <button type="button" className="st-htool !w-auto px-2 gap-1.5 text-[11px] font-semibold" aria-pressed={anchorOpen} title="Anchor point: the spot the clip turns and scales from (Ctrl+Alt+A)" onClick={() => { toggleAnchorTool(); setOpen(false); }}>
                <Anchor className="w-3.5 h-3.5" />Anchor point
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * The Program panel's tab strip: every align button in a row while the panel is wide enough for them
 * beside its tabs, one button with a stacked panel when it is compact.
 */
const ROW_ROOM = 370; // the row at its longest: spacing and the target included
export function AlignHeader() {
  const box = useRef(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const strip = box.current?.closest('.dk-tabs');
    if (!strip) return undefined;
    const fit = () => {
      const tabs = [...strip.querySelectorAll('.dk-tab:not([data-hidden]), .dk-more')].reduce((sum, el) => sum + el.offsetWidth, 0);
      const half = strip.clientWidth / 2; // the row sits in the middle: the same room is needed on both sides
      setWide(2 * Math.min(half - tabs, half - 34) >= ROW_ROOM);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(strip);
    strip.querySelectorAll('.dk-tab').forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  return (
    <span ref={box} className="dk-tabs-mid">
      {wide ? <span className="st-align-inline" role="toolbar" aria-label="Align"><AlignButtons /></span> : <AlignViewerButton header />}
    </span>
  );
}

/** Kept for older layouts that still import it: the align tools now live in the viewer's control bar. */
export function AlignFloat() {
  return null;
}
