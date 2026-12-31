'use client';
/* The Assistant's list of skills: a search field, then my own and the library by group. It scrolls inside a popover. */
import { useEffect, useState } from 'react';
import { Briefcase, Flame, GraduationCap, Palette, Plus, Search, ShoppingBag, Smartphone, WandSparkles } from 'lucide-react';
import { SKILL_CATEGORIES } from '@framity/shared/studio/aiSkills';
import { useT } from '../../i18n';

const LOOK = { mine: [GraduationCap, '#e8590c'], trends: [Flame, '#e0366f'], social: [Smartphone, '#2f7de1'], shops: [ShoppingBag, '#b7791f'], business: [Briefcase, '#0f8f7e'], craft: [WandSparkles, '#7c5cdb'], directions: [Palette, '#c2418f'] };

/**
 * lite: the request goes to Lune Lite, so a library skill made only for Lune High is marked (onPick(id, true)).
 * high: whether the plan has Lune High; without it those can't be picked.
 */
export function SkillPicker({ load, skip, lite, high, onPick, onNew }) {
  const t = useT();
  const [all, setAll] = useState(null), [problem, setProblem] = useState(''), [find, setFind] = useState('');
  useEffect(() => {
    let live = true;
    load().then((d) => live && setAll(d)).catch((e) => live && setProblem(e.message));
    return () => { live = false; };
  }, [load]);
  const q = find.trim().toLowerCase(), needsHigh = (s) => lite && !!s.places && !s.places.includes('lite');
  const fits = (s) => (!s.places || s.places.includes('high') || s.places.includes('lite')) && !skip.includes(s.id) && (!q || `${s.name} ${s.about || ''} ${s.words || ''}`.toLowerCase().includes(q));
  const known = SKILL_CATEGORIES.map(([id]) => id);
  const groups = !all ? [] : [
    ['mine', t('My skills'), all.mine.filter((s) => s.enabled && fits(s))],
    ...SKILL_CATEGORIES.map(([id, name]) => [id, t(name), all.library.filter((s) => s.category === id && fits(s))]),
    ['other', t('Library'), all.library.filter((s) => !known.includes(s.category) && fits(s))],
  ].filter(([, , list]) => list.length);
  const first = groups.flatMap(([, , list]) => list).find((s) => high || !needsHigh(s));
  return (
    <div className="st-sk">
      <div className="st-sk-top">
        <label><Search className="w-3.5 h-3.5" /><input type="text" value={find} placeholder={t('Search skills')} aria-label={t('Search skills')} onChange={(e) => setFind(e.target.value)}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setFind(''); if (e.key === 'Enter' && q && first) onPick(first.id, needsHigh(first)); }} /></label>
        <button type="button" className="st-btn sm" onClick={onNew}><Plus className="w-3.5 h-3.5" />{t('Write a new one')}</button>
      </div>
      <div className="st-sk-list st-scroll">
        {groups.map(([id, name, list]) => {
          const [Icon, color] = LOOK[id] || LOOK.craft;
          return (
            <section key={id} aria-label={name} style={{ '--c': color }}>
              <h4>{name}</h4>
              {list.map((s) => <button key={s.id} type="button" disabled={needsHigh(s) && !high} title={needsHigh(s) ? t(high ? 'This skill works with Lune High' : 'This skill works with Lune High, on paid plans') : undefined} onClick={() => onPick(s.id, needsHigh(s))}><span className="st-icon-tile"><Icon className="w-4 h-4" /></span><span><b>{s.name}{needsHigh(s) && <em>Lune High</em>}</b>{s.about && <small>{s.about}</small>}</span></button>)}
            </section>
          );
        })}
        {!groups.length && <p>{problem || (all ? t('No skill found') : `${t('Loading')}…`)}</p>}
      </div>
    </div>
  );
}
