'use client';
/*
 * A big library as a list that stays quick to use: a search box, Favourites and Recent, then its groups,
 * which fold open one by one. Only what is open is on the page, a group shows its first tiles and the
 * rest on demand. Used by the Animate tab and the text styles.
 *
 *   items   [{ id, name, group, about? }]      groups  [[id, name]]
 *   kind    where favourites, recent and open groups are kept (prefs.libs[kind])
 *   tile    (item, { key }) => node            columns the class of the grid around the tiles
 *   right   a control beside the search box    after   (search words, nothing found) => what comes below the groups
 */
import { useMemo, useState } from 'react';
import { ChevronRight, Heart } from 'lucide-react';
import { useStudio } from '../../store';
import { useT } from '../../i18n';
import { LibrarySearch } from '../panels/LibraryHeader';
import './library.css';

const S = () => useStudio.getState();
const NONE = {}, EMPTY = [];
const FIRST = 24, MORE = 60;

const keep = (kind, changes) => { const libs = S().prefs.libs || NONE; S().setPref('libs', { ...libs, [kind]: { ...libs[kind], ...changes } }); };
export const remember = (kind, id) => { const recent = S().prefs.libs?.[kind]?.recent || EMPTY; if (recent[0] !== id) keep(kind, { recent: [id, ...recent.filter((x) => x !== id)].slice(0, 12) }); };

// "color" finds "Colour" too, and "3d" finds "3D"
const plain = (s) => String(s || '').toLowerCase().replace(/colour/g, 'color').replace(/grey/g, 'gray');
/** The items that have every word of the search in their name, group or description; better matches first. */
export function searchItems(items, query, groupName = () => '') {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  const out = [];
  for (const x of items) {
    const name = plain(x.name), all = `${name} ${plain(groupName(x.group))} ${plain(x.about)}`;
    if (words.every((w) => all.includes(w))) out.push([words.every((w) => name.includes(w)) ? (name.startsWith(words[0]) ? 0 : 1) : 2, x]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}

export function LibraryHeart({ kind, id }) {
  const t = useT();
  const on = useStudio((s) => !!s.prefs.libs?.[kind]?.favs?.includes(id));
  return (
    <span role="button" tabIndex={-1} className="lbx-heart" data-on={on || undefined} title={t(on ? 'Remove from Favourites' : 'Add to Favourites')}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); const favs = S().prefs.libs?.[kind]?.favs || EMPTY; keep(kind, { favs: on ? favs.filter((x) => x !== id) : [id, ...favs] }); }}>
      <Heart className="w-3 h-3" fill={on ? 'currentColor' : 'none'} />
    </span>
  );
}

export function LibraryList({ kind, items, groups, tile, columns, placeholder, before = null, after = null, right = null, note = null, firstOpen = null }) {
  const t = useT();
  const mine = useStudio((s) => s.prefs.libs?.[kind]) || NONE;
  const [query, setQuery] = useState(''), [shown, setShown] = useState(NONE);
  const names = useMemo(() => new Map(groups.map(([id, name]) => [id, name])), [groups]);
  const byId = useMemo(() => new Map(items.map((x) => [x.id, x])), [items]);
  const byGroup = useMemo(() => { const m = new Map(groups.map(([id]) => [id, []])); for (const x of items) m.get(x.group)?.push(x); return m; }, [items, groups]);
  const q = query.trim();
  const found = useMemo(() => (q ? searchItems(items.map((x) => (t(x.name) === x.name ? x : { ...x, about: `${x.about || ''} ${t(x.name)}` })), q, (g) => `${names.get(g)} ${t(names.get(g) || '')}`) : null), [items, q, names, t]);
  const pick = (ids) => (ids || EMPTY).map((id) => byId.get(id)).filter(Boolean);
  const sections = found
    ? [['found', `${t('Found')}`, found]]
    : [['favs', t('Favourites'), pick(mine.favs)], ['recent', t('Recent'), pick(mine.recent)], ...groups.map(([id, name]) => [id, t(name), byGroup.get(id)])].filter(([, , list]) => list.length);
  const open = mine.open || { favs: true, [firstOpen || groups[0]?.[0]]: true };
  const toggle = (id, e) => {
    const on = !open[id];
    keep(kind, { open: e.ctrlKey || e.metaKey ? Object.fromEntries(sections.map(([x]) => [x, on])) : { ...open, [id]: on } });
  };
  return (
    <div className="lbx" onKeyDown={(e) => e.stopPropagation()}>
      <LibrarySearch value={query} onChange={setQuery} placeholder={`${t(placeholder)} (${items.length})`} label={t(placeholder)} right={right} inputProps={{ onKeyDown: (e) => { if (e.key === 'Escape' && query) setQuery(''); } }} />
      {note}
      {before && !q && <div className={columns}>{before}</div>}
      {found && !found.length && !after && <p className="lbx-none">{`${t('Nothing matches')} “${q}”.`}</p>}
      {sections.map(([id, name, list]) => {
        const on = !!found || !!open[id], most = shown[id] || (found ? MORE : FIRST), rest = list.length - most;
        if (found && !list.length) return null;
        return (
          <section key={id} className="lbx-group">
            <button type="button" className="lbx-head" aria-expanded={on} disabled={!!found} onClick={(e) => toggle(id, e)} title={found ? undefined : t('Ctrl + click: open or close every category')}>
              <ChevronRight className="lbx-chev w-3.5 h-3.5" /><span className="truncate">{name}</span><span className="lbx-count">{list.length}</span>
            </button>
            {on && <div className={columns}>{list.slice(0, most).map((x) => tile(x, { key: `${id}/${x.id}` }))}</div>}
            {on && rest > 0 && <button type="button" className="st-btn sm lbx-more" onClick={() => setShown({ ...shown, [id]: most + MORE })}>{`${t('Show more')} (${rest})`}</button>}
          </section>
        );
      })}
      {after?.(q, !found?.length)}
    </div>
  );
}
