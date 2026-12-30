'use client';

import { useBack } from '../mobile/back';
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { AlertTriangle, ChevronLeft, ChevronRight, Diamond, HelpCircle, Info, Pencil, X, Minus, Plus } from 'lucide-react';
import { ALL_TRANSITIONS, ALL_TRANSITION_CATEGORIES } from '../engine/catalog';
import { ColorButton } from '@/components/color/ColorPicker';
import { usePhoneSheet } from '@/components/phoneSheet';
import { MediaPickerHost } from './MediaPicker';
import { FootageHost } from './FootageDialog';
import { PrecomposeHost } from './PrecomposeDialog';
import { ExplodeTextHost } from '../advanced/ExplodeText';
import { PopoverHost } from './Popover';
import { Select as AppSelect } from '@/components/ui/select';
import { takeEscape } from '@/lib/keysFirst';
import { portalHost } from './portalHost';
import { useConvertImport } from '../convertImport';

const ConvertImport = lazy(() => import('./ConvertImportDialog'));

/** Transition choices for a Dropdown, grouped by pack. */
export const transitionOptions = () =>
  ALL_TRANSITION_CATEGORIES.map(([id, name]) => ({ group: name, options: ALL_TRANSITIONS.filter((x) => x.cat === id).map((x) => [x.id, x.name]) }));

const DD_LOOK = {
  button: 'st-select st-dd', placeholder: 'st-dd-placeholder', chevron: 'st-dd-chev', menu: 'st-dd-menu', search: 'st-dd-search', list: 'st-dd-list',
  group: 'st-dd-group', option: 'st-dd-opt', hint: 'st-dd-hint', note: 'st-dd-note', check: 'st-dd-check', empty: 'st-dd-empty',
};

/** The editor's dropdown: the app's (components/ui/select.jsx, where the options are explained) in the editor's look. */
export const Dropdown = (props) => <AppSelect look={DD_LOOK} host={portalHost} {...props} />;

export function Btn({ children, variant, size, icon, className = '', pressed, title, ...props }) {
  const cls = ['st-btn', variant, size, icon && 'icon', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} aria-pressed={pressed} title={title} aria-label={icon ? title : undefined} {...props}>
      {children}
    </button>
  );
}

export function Section({ title, info, right, children, className = '' }) {
  return (
    <div className={`st-section ${className}`}>
      {title && (
        <h4>
          <span className="flex-1 flex items-center gap-1">{title}{info && <InfoTip>{info}</InfoTip>}</span>
          {right}
        </h4>
      )}
      {children}
    </div>
  );
}

/**
 * A small ⓘ icon; the help text shows in a tooltip on hover, keyboard focus or tap.
 * The tooltip is fixed to the viewport so panels with overflow can't clip it, and flips
 * above the icon when there's no room below.
 */
export function InfoTip({ children, className = '', size = 13 }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(260, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const below = r.bottom + 120 < window.innerHeight;
    setPos({ left, w, top: below ? r.bottom + 6 : undefined, bottom: below ? undefined : window.innerHeight - r.top + 6 });
  };
  const hide = () => setPos(null);
  // a tap elsewhere (touch screens have no hover) or a scroll closes it
  useEffect(() => {
    if (!pos) return;
    const off = (e) => !ref.current?.contains(e.target) && hide();
    window.addEventListener('pointerdown', off, true);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.removeEventListener('pointerdown', off, true);
      window.removeEventListener('scroll', hide, true);
    };
  }, [pos]);
  return (
    <span
      ref={ref}
      role="button"
      tabIndex={0}
      aria-label="More info"
      className={`st-infotip ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        pos ? hide() : show();
      }}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      <Info style={{ width: size, height: size }} />
      {pos && (
        <span role="tooltip" className="st-infotip-pop" style={{ left: pos.left, width: pos.w, top: pos.top, bottom: pos.bottom }}>
          {children}
        </span>
      )}
    </span>
  );
}

/**
 * After Effects / Premiere keyframe controls: ◀ previous keyframe, ◆ add / remove at the playhead,
 * ▶ next keyframe. The arrows appear once the property is animated; their space is always kept so
 * rows line up. kf: { has, on, onToggle, onPrev, onNext } (onPrev / onNext null when there's none).
 */
export function KeyframeNav({ kf }) {
  const tip = kf.on ? 'Remove keyframe' : kf.has ? 'Add keyframe at playhead' : 'Animate: add a keyframe at the playhead';
  return (
    <span className="st-kfnav" data-animated={kf.has || undefined}>
      <button type="button" className="st-kfnav-arrow" disabled={!kf.onPrev} onClick={kf.onPrev || undefined} title="Previous keyframe" aria-label="Previous keyframe" tabIndex={kf.has ? 0 : -1}>
        <ChevronLeft className="w-3 h-3" strokeWidth={2.6} />
      </button>
      <button type="button" className={`st-kf ${kf.on ? 'on' : kf.has ? 'has' : ''}`} onClick={kf.onToggle} title={tip} aria-label={tip} aria-pressed={!!kf.on}>
        <Diamond className="w-3 h-3" fill={kf.on || kf.has ? 'currentColor' : 'none'} />
      </button>
      <button type="button" className="st-kfnav-arrow" disabled={!kf.onNext} onClick={kf.onNext || undefined} title="Next keyframe" aria-label="Next keyframe" tabIndex={kf.has ? 0 : -1}>
        <ChevronRight className="w-3 h-3" strokeWidth={2.6} />
      </button>
    </span>
  );
}

/**
 * The one "name, slider, number" row of every panel (Row, KRow and the scale rows are made from it).
 * `keyframe` (see KeyframeNav) goes on the right. A double-click on the slider goes to `rest`: 0 for
 * a slider with a middle, else its lowest value (null: nothing). `after`: something beside the name.
 * Widths: .st-row / .st-name / .st-num in studio.css.
 */
export function Slider({ label, value, min, max, step = 0.01, onChange, format, keyframe, disabled, suffix, after, rest = min < 0 && max > 0 ? 0 : min }) {
  const v = Number.isFinite(value) ? value : 0;
  const shown = format ? format(v) : Math.round(v * 100) / 100;
  // touch screens: − / + nudge by one step (a slider is hard to land exactly with a finger)
  const nudge = (d) => onChange(Math.max(min, Math.min(max, Math.round(Math.round((v + d * step) / step) * step * 1e6) / 1e6)));
  const bump = (d, name, Icon) => !keyframe && <button type="button" className="st-step" aria-label={`${label}: ${name}`} disabled={disabled} onClick={() => nudge(d)}><Icon className="w-3.5 h-3.5" /></button>;
  return (
    <div className="st-row st-slide">
      <span className="st-name" title={typeof label === 'string' ? label : undefined}>{label}</span>
      {after}
      {bump(-1, 'less', Minus)}
      <input
        type="range"
        className="st-range flex-1 min-w-0"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, v))}
        disabled={disabled}
        aria-label={typeof label === 'string' ? label : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={rest === null ? undefined : () => onChange(Math.max(min, Math.min(max, rest)))}
      />
      {bump(1, 'more', Plus)}
      <NumberBox value={shown} onChange={(n) => onChange(format?.parse ? format.parse(n) : n)} suffix={suffix} disabled={disabled} />
      {keyframe && <KeyframeNav kf={keyframe} />}
    </div>
  );
}

export function NumberBox({ value, onChange, suffix, disabled, width }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      className="st-num"
      style={width ? { width } : undefined}
      disabled={disabled}
      value={draft ?? `${value}${suffix || ''}`}
      onFocus={(e) => {
        setDraft(String(value));
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const n = parseFloat(draft);
        if (Number.isFinite(n)) onChange(n);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function Select({ value, onChange, options, label, className = '' }) {
  const sel = <Dropdown className={className} value={value} onChange={(v) => onChange(String(v))} options={options} ariaLabel={label} />;
  if (!label) return sel;
  return (
    <div className="st-row">
      <span className="st-name">{label}</span>
      {sel}
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="st-row cursor-pointer select-none">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="accent-[var(--accent)]" />
      <span>{label}</span>
      {hint && <InfoTip>{hint}</InfoTip>}
    </label>
  );
}

export function ColorInput({ value, onChange, label }) {
  const box = <ColorButton value={value} onChange={onChange} alpha className="st-swatch" style={{ background: value }} title="Pick a colour"><span /></ColorButton>;
  if (!label) return box;
  return (
    <div className="st-row">
      <span className="st-name">{label}</span>
      {box}
      <input className="st-input" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="st-tabs" role="tablist">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          data-tab={id}
          className="st-tab"
          ref={value === id ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) : undefined}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, width = 520 }) {
  useBack(true, onClose); // busy (no onClose): back does nothing, rather than closing what is under it
  // one listener for as long as it is open: the Escape shortcut redraws the editor before this hears the
  // key, and a listener swapped by that redraw would miss it
  const closing = useRef(onClose);
  useEffect(() => {
    closing.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && closing.current?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="st-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="st-modal" style={{ maxWidth: width }} role="dialog" aria-label={title}>
        <header>
          <span>{title}</span>
          {onClose && (
            <Btn variant="ghost" icon size="sm" onClick={onClose} title="Close">
              <X className="w-4 h-4" />
            </Btn>
          )}
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

// ---- context menus -------------------------------------------------------------------------

const useMenu = create((set) => ({ menu: null, open: (menu) => set({ menu }), close: () => set({ menu: null }) }));

/**
 * Open a context menu at the mouse.
 * items: [{ label, onClick, shortcut, disabled, icon, hint } | { heading } | { render: (close) => node } | '-']
 * hint: a short second line under the label (what it is), shown with the icon in a tile; a menu
 * of such rows is wider, so the hint wraps instead of making the menu one very long line.
 */
export function openMenu(e, items) {
  e.preventDefault();
  e.stopPropagation();
  // (Enter or Space on a button has no pointer place: the menu opens under the button)
  const box = e.clientX || e.clientY ? null : e.currentTarget?.getBoundingClientRect?.();
  useMenu.getState().open({ x: box ? box.left : e.clientX, y: box ? box.bottom + 4 : e.clientY, items });
}

/** Menus and the editor's own dialogs (in place of the browser's prompt / confirm). */
export function ContextMenuHost() {
  const converting = useConvertImport((s) => !!s.asked);
  return (
    <>
      <MenuHost />
      <DialogHost />
      <MediaPickerHost />
      <PrecomposeHost />
      <FootageHost />
      <ExplodeTextHost />
      <PopoverHost />
      {converting && <Suspense fallback={null}><ConvertImport /></Suspense>}
    </>
  );
}

function MenuHost() {
  const { menu, close } = useMenu();
  return menu ? <MenuPanel menu={menu} close={close} /> : null;
}

function MenuPanel({ menu, close }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  // phones: the menu is a sheet along the bottom; back closes it
  const phone = usePhoneSheet(close);
  useEffect(() => {
    const onDown = (e) => !ref.current?.contains(e.target) && close();
    const giveBack = takeEscape(close); // the menu only: the layer behind it stays selected
    window.addEventListener('mousedown', onDown);
    window.addEventListener('blur', close);
    return () => {
      giveBack();
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('blur', close);
    };
  }, [menu, close]);
  useEffect(() => {
    if (!ref.current) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    setPos({ x: Math.min(menu.x, window.innerWidth - r.width - 8), y: Math.max(8, Math.min(menu.y, window.innerHeight - r.height - 8)) });
  }, [menu]);
  return (
    <div ref={ref} className={`st-menu${phone ? ' ph-sheet' : ''}`} style={phone ? undefined : { left: pos?.x ?? menu.x, top: pos?.y ?? menu.y, visibility: pos ? 'visible' : 'hidden' }} role="menu">
      <MenuItems items={menu.items} close={close} />
    </div>
  );
}

function MenuItems({ items, close }) {
  const [sub, setSub] = useState(-1);
  return items.filter(Boolean).map((item, i) =>
        item === '-' ? (
          <hr key={i} />
        ) : item.heading ? (
          <div key={i} className="st-menu-heading" role="presentation">{item.heading}</div>
        ) : item.render ? (
          // free-form content (a grid of shapes, a preview)
          <div key={i}>{item.render(close)}</div>
        ) : item.items ? (
          // a submenu, opened on hover (or click, for touch)
          <SubMenu key={i} item={item} open={sub === i} onOpen={(o) => setSub((cur) => (o ? i : cur === i ? -1 : cur))} close={close} />
        ) : item.swatches ? (
          // a row of colour dots (label colours)
          <div key={i} className="px-2.5 py-1.5">
            {item.label && <div className="text-[11px] mb-1.5" style={{ color: 'var(--s-dim)' }}>{item.label}</div>}
            <div className="flex flex-wrap gap-1.5">
              {item.swatches.map(([color, name]) => (
                <span
                  key={name}
                  role="menuitem"
                  title={name}
                  onClick={() => {
                    close();
                    item.onPick(color);
                  }}
                  className="w-5 h-5 rounded-full cursor-pointer transition-transform hover:scale-110 flex items-center justify-center"
                  style={{ background: color || 'transparent', boxShadow: item.value === color ? '0 0 0 2px var(--s-panel), 0 0 0 3.5px var(--s-text)' : color ? 'inset 0 0 0 1px rgba(255,255,255,.2)' : 'inset 0 0 0 1.5px var(--s-line-strong)' }}
                >
                  {!color && <span className="w-3 h-px rotate-45" style={{ background: 'var(--s-dim)' }} />}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={item.hint ? 'st-menu-rich' : undefined}
            onMouseEnter={() => setSub(-1)}
            onClick={() => {
              close();
              item.onClick?.();
            }}
          >
            {item.hint ? (<>
              <span className="st-menu-tile">{item.icon && <item.icon className="w-4 h-4" />}</span>
              <span className="st-menu-text"><span>{item.label}</span><small>{item.hint}</small></span>
            </>) : (<>
            {item.icon && <item.icon className="w-3.5 h-3.5 shrink-0 st-menu-icon" />}
            <span className={item.icon ? 'flex-1 text-left' : undefined}>{item.label}</span>
            </>)}
            {item.shortcut && <kbd>{item.shortcut}</kbd>}
          </button>
        ),
      );
}

function SubMenu({ item, open, onOpen, close }) {
  const row = useRef(null);
  const panel = useRef(null);
  const timer = useRef(null);
  const [side, setSide] = useState(null);
  const hover = (o) => {
    clearTimeout(timer.current);
    // a short delay before closing, so moving the mouse diagonally into the submenu doesn't drop it
    timer.current = setTimeout(() => onOpen(o), o ? 60 : 200);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!open || !row.current || !panel.current) return setSide(null);
    const r = row.current.getBoundingClientRect();
    // phones: it opens under its row in the sheet (studio.css), so bring it into view
    if (panel.current.closest('.ph-sheet')) panel.current.scrollIntoView({ block: 'nearest' });
    const p = panel.current.getBoundingClientRect();
    // flip to the left when there's no room on the right, and keep it on screen vertically
    const left = r.right + p.width + 8 > window.innerWidth ? -p.width - 4 : r.width + 4;
    const top = Math.min(0, window.innerHeight - 8 - (r.top + p.height)) - 4;
    setSide({ left, top });
  }, [open]);
  return (
    <div ref={row} className="relative" onMouseEnter={() => hover(true)} onMouseLeave={() => hover(false)}>
      <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={open} disabled={item.disabled} className={[open && 'st-menu-open', item.hint && 'st-menu-rich'].filter(Boolean).join(' ') || undefined} onClick={() => onOpen(!open)}>
        {item.hint ? (<>
          <span className="st-menu-tile">{item.icon && <item.icon className="w-4 h-4" />}</span>
          <span className="st-menu-text"><span>{item.label}</span><small>{item.hint}</small></span>
        </>) : (<>
          {item.icon && <item.icon className="w-3.5 h-3.5 shrink-0 st-menu-icon" />}
          <span className="flex-1 text-left">{item.label}</span>
        </>)}
        <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--s-faint)' }} />
      </button>
      {open && (
        <div ref={panel} className="st-menu st-submenu" role="menu" style={{ left: side?.left ?? 0, top: side?.top ?? 0, visibility: side ? 'visible' : 'hidden' }}>
          <MenuItems items={item.items} close={close} />
        </div>
      )}
    </div>
  );
}

/** Drag handle that reports the pointer delta (for resizable panels). */
export function Resizer({ dir = 'v', onStart, onDrag, onEnd }) {
  const [active, setActive] = useState(false);
  return (
    <div
      className={`st-resizer ${dir} ${active ? 'active' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault();
        const start = dir === 'v' ? e.clientX : e.clientY;
        onStart?.();
        setActive(true);
        const move = (ev) => onDrag((dir === 'v' ? ev.clientX : ev.clientY) - start);
        const up = () => {
          setActive(false);
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          onEnd?.();
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      }}
    />
  );
}

/** Pick files: a hidden input in the browser, the native dialog in the Windows app. */
export { pickFiles } from '../../platform';


// ---- dialogs: in-app replacements for prompt() / confirm() ---------------------------------

const useDialog = create((set, get) => ({
  dialog: null, // { kind: 'text' | 'confirm' | 'choice', ..., resolve }
  open: (d) =>
    new Promise((resolve) => {
      get().dialog?.resolve(null); // one at a time: an older one counts as cancelled
      set({ dialog: { ...d, resolve } });
    }),
  close: (value) => {
    get().dialog?.resolve(value);
    set({ dialog: null });
  },
}));

/**
 * Ask for a short text (a name). Resolves the trimmed text, or null when cancelled.
 *   const name = await askText({ title: 'New folder', label: 'Folder name', placeholder: 'B-roll' })
 */
export function askText({ title, label, value = '', placeholder = '', confirmLabel = 'Save', message, validate } = {}) {
  return useDialog.getState().open({ kind: 'text', title, label, value, placeholder, confirmLabel, message, validate });
}

/** Ask yes / no. Resolves true or false. */
export async function askConfirm({ title = 'Are you sure?', message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false } = {}) {
  return (await useDialog.getState().open({ kind: 'confirm', title, message, confirmLabel, cancelLabel, danger })) === true;
}

/**
 * Pick one of several actions. options: [{ value, label, description, primary, danger }].
 * Resolves the chosen value, or null when dismissed.
 */
export function askChoice({ title, message, options }) {
  return useDialog.getState().open({ kind: 'choice', title, message, options });
}

function DialogHost() {
  const dialog = useDialog((s) => s.dialog);
  const close = useDialog((s) => s.close);
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const okRef = useRef(null);
  const selectRef = useRef(false);
  useBack(!!dialog, () => close(dialog.kind === 'confirm' ? false : null));

  useEffect(() => {
    if (!dialog) return;
    setText(dialog.value || '');
    setError(null);
    selectRef.current = dialog.kind === 'text';
    requestAnimationFrame(() => (dialog.kind === 'text' ? inputRef : okRef).current?.focus());
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(dialog.kind === 'confirm' ? false : null);
      }
    };
    // capture: the editor's own shortcuts must not see keys typed into the dialog
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [dialog, close]);

  // select the suggested name once it is in the field, so typing replaces it
  useLayoutEffect(() => {
    if (!selectRef.current || !inputRef.current || text !== (dialog?.value || '')) return;
    selectRef.current = false;
    inputRef.current.focus();
    inputRef.current.select();
  }, [dialog, text]);

  if (!dialog) return null;
  const cancel = () => close(dialog.kind === 'confirm' ? false : null);
  const submitText = () => {
    const v = text.trim();
    if (!v) return setError('Please enter a name');
    const problem = dialog.validate?.(v);
    if (problem) return setError(problem);
    close(v);
  };
  const Icon = dialog.kind === 'text' ? Pencil : dialog.danger ? AlertTriangle : HelpCircle;

  return (
    <div className="st-dialog-bg" onPointerDown={(e) => e.target === e.currentTarget && cancel()}>
      <div className="st-dialog" role={dialog.kind === 'text' ? 'dialog' : 'alertdialog'} aria-modal="true" aria-label={dialog.title} onKeyDown={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className={`st-dialog-icon ${dialog.danger ? 'danger' : ''}`}><Icon className="w-4 h-4" /></span>
          <div className="flex-1 min-w-0">
            <h2 className="st-dialog-title">{dialog.title}</h2>
            {dialog.message && <p className="st-dialog-msg">{dialog.message}</p>}
          </div>
          <button type="button" className="st-dialog-x" onClick={cancel} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>

        {dialog.kind === 'text' && (
          <form className="mt-4" onSubmit={(e) => (e.preventDefault(), submitText())}>
            {dialog.label && <label className="st-dialog-label" htmlFor="st-dialog-input">{dialog.label}</label>}
            <input
              id="st-dialog-input"
              ref={inputRef}
              className="st-dialog-input"
              data-error={error ? '' : undefined}
              value={text}
              placeholder={dialog.placeholder}
              maxLength={120}
              autoComplete="off"
              onChange={(e) => (setText(e.target.value), setError(null))}
            />
            {error && <p className="st-dialog-error">{error}</p>}
            <div className="st-dialog-actions">
              <button type="button" className="st-dialog-btn" onClick={cancel}>Cancel</button>
              <button type="submit" className="st-dialog-btn primary">{dialog.confirmLabel}</button>
            </div>
          </form>
        )}

        {dialog.kind === 'confirm' && (
          <div className="st-dialog-actions">
            {dialog.cancelLabel && <button type="button" className="st-dialog-btn" onClick={() => close(false)}>{dialog.cancelLabel}</button>}
            <button type="button" ref={okRef} className={`st-dialog-btn primary ${dialog.danger ? 'danger' : ''}`} onClick={() => close(true)}>{dialog.confirmLabel}</button>
          </div>
        )}

        {dialog.kind === 'choice' && (
          <div className="mt-4 flex flex-col gap-2">
            {dialog.options.map((o, i) => (
              <button key={o.value} type="button" ref={i === 0 ? okRef : undefined} className={`st-dialog-choice ${o.primary ? 'primary' : ''} ${o.danger ? 'danger' : ''}`} onClick={() => close(o.value)}>
                <span className="font-semibold">{o.label}</span>
                {o.description && <span className="st-dialog-choice-sub">{o.description}</span>}
              </button>
            ))}
            <button type="button" className="st-dialog-btn self-end mt-1" onClick={cancel}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
