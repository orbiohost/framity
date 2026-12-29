'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/cn';

const normOption = (o) =>
  Array.isArray(o)
    ? { value: o[0], label: o[1] }
    : { value: o.value ?? o.id, label: o.label ?? o.name, disabled: o.disabled, hint: o.hint, note: o.note };
const normOptions = (options) => {
  const out = [];
  for (const o of options || []) {
    if (o && !Array.isArray(o) && Array.isArray(o.options)) {
      out.push({ header: o.group });
      for (const x of o.options) out.push(normOption(x));
    } else out.push(normOption(o));
  }
  return out;
};

const LOOK = {
  button: 'group flex items-center gap-2 text-left cursor-pointer outline-none disabled:cursor-default disabled:opacity-50',
  text: 'flex-1 min-w-0 truncate',
  placeholder: 'flex-1 min-w-0 truncate opacity-50',
  chevron: 'w-3.5 h-3.5 shrink-0 opacity-50 transition-transform group-data-[open]:rotate-180',
  menu: 'fixed z-[1500] flex flex-col p-1 rounded-xl bg-[#211b18] border border-white/[0.12] shadow-2xl outline-none font-apple text-white animate-in fade-in-0 duration-100',
  search: 'shrink-0 flex items-center gap-2 h-9 mb-1 px-2.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-white/45 focus-within:border-white/30',
  input: 'flex-1 min-w-0 bg-transparent text-[16px] sm:text-[13px] text-white placeholder:text-white/35 outline-none',
  list: 'min-h-0 overflow-y-auto overscroll-contain custom-scrollbar',
  group: 'px-2.5 pt-2.5 pb-1 text-[11.5px] font-medium text-white/40',
  option:
    'flex items-center gap-2.5 min-h-[34px] max-lg:min-h-[42px] px-2.5 py-1.5 rounded-lg text-[13.5px] text-white/85 cursor-pointer select-none data-[active]:bg-white/[0.08] aria-selected:text-white aria-selected:font-medium aria-disabled:opacity-40 aria-disabled:cursor-default',
  hint: 'block mt-0.5 text-[12px] font-normal leading-snug text-white/45 tabular-nums',
  note: 'shrink-0 h-5 px-2 inline-flex items-center rounded-full bg-white/[0.07] text-[11.5px] font-normal text-white/60',
  check: 'w-4 h-4 shrink-0 text-brand-soft',
  empty: 'px-2.5 py-3 text-center text-[13px] text-white/40',
};

// While a list is open its keys are its own: Delete must not remove a layer behind it, nor a letter pick a
// tool. Listening from the moment this file loads puts it ahead of every shortcut handler in the app.
let openList = null;
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => openList?.(e), true);

/**
 * The app's dropdown: our own list instead of the browser's. className styles the button.
 * `options`: [value, label] pairs, { value, label, disabled } objects, or { group, options } for a titled
 * group. An option's `hint` is a line under its name, its `note` a small tag at the end. onChange gets the
 * option's value unchanged (numbers stay numbers), and only when another one was chosen.
 * Long lists get a search box; arrows / Home / End / Enter / Esc and type-to-jump work.
 * children: what the button shows in place of the chosen name (an icon, say).
 * menuWidth: at least this wide. look, host: the Studio gives its own classes and place to draw in.
 */
export function Select({
  value, onChange, options, placeholder = 'Select…', className = '', style, title, ariaLabel, searchable, disabled,
  menuWidth = 170, children, look = LOOK, host, id,
}) {
  const items = useMemo(() => normOptions(options), [options]);
  const choices = items.filter((i) => !i.header);
  const current = choices.find((i) => String(i.value) === String(value ?? ''));
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const onKey = useRef(null);
  const listId = useId();
  const canSearch = searchable ?? choices.length > 12;

  const needle = q.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!needle) return items;
    const out = [];
    let header = null;
    for (const i of items) {
      if (i.header) header = i;
      else if (`${i.label} ${i.hint || ''}`.toLowerCase().includes(needle)) {
        if (header) out.push(header), (header = null);
        out.push(i);
      }
    }
    return out;
  }, [items, needle]);
  const visibleChoices = visible.filter((i) => !i.header);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 8, above = r.top - 8;
    const up = below < 220 && above > below;
    const width = Math.min(Math.max(r.width, menuWidth), window.innerWidth - 16);
    setPos({
      left: Math.max(8, Math.min(window.innerWidth - width - 8, r.left)),
      width,
      maxHeight: Math.max(120, Math.min(340, up ? above : below)),
      top: up ? undefined : r.bottom + 4,
      bottom: up ? window.innerHeight - r.top + 4 : undefined,
    });
  }, [menuWidth]);
  const show = () => {
    if (disabled) return;
    place();
    setQ('');
    setActive(Math.max(0, choices.indexOf(current)));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  };
  const pick = (item) => {
    if (!item || item.disabled) return;
    close();
    if (String(item.value) !== String(value ?? '')) onChange(item.value);
  };

  useEffect(() => {
    if (!open) return;
    const width = window.innerWidth;
    const off = (e) => !menu.current?.contains(e.target) && !btn.current?.contains(e.target) && close(false);
    const scroll = (e) => e.target.contains?.(btn.current) && close(false); // what scrolls elsewhere doesn't move the button
    const resize = () => (window.innerWidth === width ? place() : close(false)); // only the height: a phone's keyboard came up
    const keys = (e) => onKey.current(e);
    openList = keys;
    window.addEventListener('pointerdown', off, true);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    // on a touch screen the keyboard would cover the list: there a tap on the search box brings it
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    ((!touch && menu.current?.querySelector('input')) || menu.current)?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('pointerdown', off, true);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
      if (openList === keys) openList = null;
    };
  }, [open, place]);
  // keep the highlighted row in view
  useEffect(() => {
    if (open) menu.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active, needle]);

  const move = (d, from = active) => {
    const n = visibleChoices.length;
    let i = from;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (!visibleChoices[i].disabled) return setActive(i);
    }
  };
  const onMenuKey = (e) => {
    if (e.ctrlKey || e.metaKey) return; // Ctrl+S and the like still reach the page
    e.stopImmediatePropagation();
    if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'Home') move(1, -1);
    else if (e.key === 'End') move(-1, visibleChoices.length);
    else if (e.key === 'Enter' || (e.key === ' ' && !canSearch)) pick(visibleChoices[active]);
    else if (e.key === 'Escape') close(); // the list, not the dialog around it
    else if (e.key === 'Tab') return close(); // on from the button
    else if (!canSearch && e.key.length === 1) {
      // type to jump, like a native select
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = visibleChoices.findIndex((c) => String(c.label).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    } else return;
    e.preventDefault();
  };
  useEffect(() => {
    onKey.current = onMenuKey;
  });

  let ci = -1;
  const name = ariaLabel || title;
  return (
    <>
      <button
        ref={btn}
        id={id}
        type="button"
        className={cn(look.button, className)}
        style={style}
        title={title}
        aria-label={name ? `${name}${current ? `: ${current.label}` : ''}` : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        data-open={open || undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            show();
          }
        }}
      >
        {children ?? (
          <>
            <span className={current ? look.text : look.placeholder}>{current ? current.label : placeholder}</span>
            <ChevronDown className={look.chevron} aria-hidden="true" />
          </>
        )}
      </button>
      {open && pos && createPortal(
        <div
          ref={menu}
          id={listId}
          className={look.menu}
          role="listbox"
          aria-label={name}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          tabIndex={-1}
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
        >
          {canSearch && (
            <div className={look.search}>
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <input
                className={look.input}
                value={q}
                onChange={(e) => { setQ(e.target.value); setActive(0); }}
                placeholder="Search…"
                aria-label="Search options"
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              />
            </div>
          )}
          <div className={look.list}>
            {visible.map((item, k) => {
              if (item.header) return <div key={`h${k}`} className={look.group}>{item.header}</div>;
              ci++;
              const idx = ci;
              const selected = item === current;
              return (
                <div
                  key={`${k}:${item.value}`}
                  id={`${listId}-${idx}`}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={item.disabled || undefined}
                  data-active={idx === active || undefined}
                  className={look.option}
                  onPointerMove={() => idx !== active && setActive(idx)}
                  onClick={() => pick(item)}
                >
                  <span className="flex-1 min-w-0"><span className="block truncate">{item.label}</span>{item.hint && <small className={look.hint}>{item.hint}</small>}</span>
                  {item.note && <span className={look.note}>{item.note}</span>}
                  {selected && <Check className={look.check} aria-hidden="true" />}
                </div>
              );
            })}
            {!visibleChoices.length && <div className={look.empty}>{needle ? 'No match' : 'Nothing to choose'}</div>}
          </div>
        </div>,
        host?.(btn.current) || document.body,
      )}
    </>
  );
}
