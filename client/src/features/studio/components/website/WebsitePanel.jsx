'use client';

/*
 * Website: a public website inside the editor, to take pictures of. The page is opened on our server
 * (server/browser), because a browser may not show or photograph other websites by itself; what is here
 * is one tall picture of it that scrolls. A click on it is a click in the page, and gives a new picture.
 * There is no typing, so nobody signs in to anything here.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crop, Globe, Loader2, Monitor, RectangleVertical, RotateCw, ScanLine, Smartphone } from 'lucide-react';
import { create } from 'zustand';
import { api } from '@/lib/api';
import { addMedia, importFiles } from '../../actions';
import { useT } from '../../i18n';
import { useStudio } from '../../store';
import { SegmentedControl } from '../../ui-kit';
import { Btn } from '../ui';
import './website.css';

const S = () => useStudio.getState();
/** Outside the panel: it stays when another tab is opened in between. */
const useSite = create(() => ({ address: '', size: 'computer', view: null, busy: '', error: '', place: false, top: 0 }));
const set = (change) => useSite.setState(change);
const site = () => useSite.getState();

const pictureOf = (base64) => URL.createObjectURL(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
function show({ image, ...view }, top = 0) {
  if (site().view) URL.revokeObjectURL(site().view.src);
  set({ view: { ...view, src: pictureOf(image) }, address: view.url, size: view.size, top });
}

/** One thing at a time; what goes wrong is shown in the panel. */
async function run(busy, work) {
  if (site().busy) return;
  set({ busy, error: '' });
  try {
    await work();
  } catch (e) {
    set({ error: e.message });
  } finally {
    set({ busy: '' });
  }
}
const post = (what, body) => api(`/api/browse/${what}`, { method: 'POST', body });
const open = (url) => run('open', async () => show(await post('open', { url, size: site().size })));
/** The server closes a page that nobody used for a while: open it again and go on. */
async function alive(work) {
  try {
    return await work();
  } catch (e) {
    if (e.code !== 'SITE_GONE' || !site().view) throw e;
    await post('open', { url: site().view.url, size: site().size });
    return work();
  }
}
const act = (action, more = {}) => run(action, async () => {
  const from = site().view.url, view = await alive(() => post('do', { action, ...more }));
  show(view, view.url === from && action === 'click' ? site().top : 0);
});

async function picture(body) {
  const res = await fetch('/api/browse/capture', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (res.ok) return res.blob();
  const { error, code } = await res.json().catch(() => ({}));
  throw Object.assign(new Error(error || 'The picture could not be taken'), { code });
}
const capture = (what, more = {}) => run(what, async () => {
  const blob = await alive(() => picture({ what, ...more })), { hostname } = new URL(site().view.url);
  const name = `${hostname.replace(/^www\./, '')} ${{ screen: 'screen', page: 'full page', area: 'part' }[what]}.${blob.type === 'image/png' ? 'png' : 'jpg'}`;
  const [media] = await importFiles([new File([blob], name, { type: blob.type })]);
  if (!media) return; // (importFiles said why)
  if (site().place) await addMedia(media);
  S().notify(site().place ? 'The picture is on the timeline and in Media' : 'The picture is in Media');
});

export function WebsitePanel() {
  const t = useT();
  const { address, size, view, busy, error, place, top } = useSite();
  const [on, setOn] = useState(null);
  const [area, setArea] = useState(null); // null | { picking: true } | { x, y, width, height } in parts of the picture
  const [frame, setFrame] = useState(false); // what "Screen" takes, while the pointer is on that button
  const box = useRef(null), page = useRef(null), from = useRef(null);
  useEffect(() => { api('/api/browse').then((d) => setOn(d.on), () => setOn(true)); }, []);
  useEffect(() => { if (box.current) box.current.scrollTop = site().top; }, [view?.src]);
  useEffect(() => {
    if (!area) return undefined;
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setArea(null); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [area]);

  const at = (e) => {
    const r = page.current.getBoundingClientRect(), one = (v) => Math.min(1, Math.max(0, v));
    return { x: one((e.clientX - r.left) / r.width), y: one((e.clientY - r.top) / r.height) };
  };
  const scale = () => page.current.getBoundingClientRect().width / view.width;
  const down = (e) => {
    if (!area || e.button) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = at(e);
  };
  const move = (e) => {
    if (!from.current) return;
    const p = at(e), a = from.current;
    setArea({ x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), width: Math.abs(p.x - a.x), height: Math.abs(p.y - a.y) });
  };
  const up = () => {
    if (!from.current) return;
    from.current = null;
    const px = area.width === undefined ? null : { x: area.x * view.width, y: area.y * view.height, width: area.width * view.width, height: area.height * view.height };
    if (!px || px.width < 12 || px.height < 12) return setArea({ picking: true });
    setArea(null);
    capture('area', { area: px });
  };

  if (on === false) return <div className="ws-empty"><Globe className="w-6 h-6" /><p>{t('The website browser is not switched on here.')}</p></div>;
  const changeSize = (to) => { if (view) act('size', { size: to }); else set({ size: to }); };
  return (
    <div className="ws">
      <form className="ws-bar" onSubmit={(e) => { e.preventDefault(); if (address.trim()) open(address.trim()); }}>
        <Btn icon size="sm" title={t('Back')} disabled={!view || !!busy} onClick={() => act('back')}><ArrowLeft className="w-3.5 h-3.5" /></Btn>
        <Btn icon size="sm" title={t('Load again')} disabled={!view || !!busy} onClick={() => act('reload')}><RotateCw className="w-3.5 h-3.5" /></Btn>
        <input className="st-input" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={2000} value={address} placeholder={t('Type a website, like mysite.com')} aria-label={t('Address of the website')} onFocus={(e) => e.target.select()} onChange={(e) => set({ address: e.target.value })} />
        <SegmentedControl size="sm" ariaLabel={t('Show it as on')} value={size} onChange={(v) => !busy && changeSize(v)} options={[{ value: 'computer', title: t('Computer'), icon: Monitor }, { value: 'phone', title: t('Phone'), icon: Smartphone }]} />
      </form>
      {error && <p className="ws-error" role="alert">{t(error)}</p>}
      {view?.status >= 400 && !error && <p className="ws-error">{t('The website did not give us this page.')} ({view.status})</p>}
      <div className="ws-body">
        {!view && !busy && (
          <div className="ws-empty">
            <Globe className="w-6 h-6" />
            <p>{t('Open a public website and take sharp pictures of it for your video.')}</p>
            <p className="ws-faint">{t('Scroll it and click its links. Signing in is not possible here.')}</p>
          </div>
        )}
        {view && (
          <div ref={box} className="st-scroll ws-scroll" data-size={view.size} data-picking={!!area || undefined} onScroll={(e) => set({ top: e.currentTarget.scrollTop })}>
            <div ref={page} className="ws-page" style={{ aspectRatio: `${view.width} / ${view.height}` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = null; setArea(null); }}
              onClick={(e) => { if (area || busy) return; const p = at(e); act('click', { x: p.x * view.width, y: p.y * view.height }); }}>
              <img src={view.src} alt={`${t('Picture of')} ${view.title || view.url}`} draggable={false} />
              {area?.width > 0 && <span className="ws-area" style={{ left: `${area.x * 100}%`, top: `${area.y * 100}%`, width: `${area.width * 100}%`, height: `${area.height * 100}%` }} />}
              {frame && !area && <span className="ws-frame" style={{ top: Math.min(top, page.current.clientHeight - view.screen * scale()), height: view.screen * scale() }} />}
            </div>
          </div>
        )}
        {busy && <div className="ws-busy" role="status"><Loader2 className="w-4 h-4 animate-spin" />{t({ screen: 'Taking the picture…', page: 'Taking the picture…', area: 'Taking the picture…' }[busy] || 'Opening the page…')}</div>}
      </div>
      <div className="ws-tools">
        {area ? <p className="ws-hint">{t('Drag over the part you want.')} <Btn size="sm" onClick={() => setArea(null)}>{t('Cancel')}</Btn></p> : (
          <>
            <Btn size="sm" disabled={!view || !!busy} title={t('What a visitor sees on one screen, from where you scrolled to')} onPointerEnter={() => setFrame(!!view)} onPointerLeave={() => setFrame(false)} onClick={() => { setFrame(false); capture('screen', { y: box.current.scrollTop / scale() }); }}><ScanLine className="w-3.5 h-3.5" />{t('Screen')}</Btn>
            <Btn size="sm" disabled={!view || !!busy} title={t('The whole page as one tall picture')} onClick={() => capture('page')}><RectangleVertical className="w-3.5 h-3.5" />{t('Full page')}</Btn>
            <Btn size="sm" disabled={!view || !!busy} title={t('Drag over a part of the page')} onClick={() => setArea({ picking: true })}><Crop className="w-3.5 h-3.5" />{t('Area')}</Btn>
          </>
        )}
        <label className="ws-place"><input type="checkbox" checked={place} onChange={(e) => set({ place: e.target.checked })} />{t('Also on the timeline')}</label>
      </div>
    </div>
  );
}
