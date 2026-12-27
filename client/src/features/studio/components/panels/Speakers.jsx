'use client';

/* Who says what, in the Captions panel: the people with their colours, and the name on each line. */
import { useMemo } from 'react';
import { Check, Pencil, Plus, UserRound, Users, X } from 'lucide-react';
import { cleanSpeaker, lineSpeaker, renameSpeaker, setLineSpeaker, speakerCredits, speakerPalette, speakersIn, speakersOf } from '@framity/shared/studio/speakers';
import { ColorButton } from '@/components/color/ColorPicker';
import { useEditorStore } from '@/features/captions/editor/store';
import { useStudio } from '../../store';
import { useT } from '../../i18n';
import { findSpeakers } from '../../speakerJobs';
import { InfoTip, askConfirm, askText, openMenu } from '../ui';

const S = () => useStudio.getState();
const validName = (v) => (cleanSpeaker(v) ? null : 'Write a name');

/** The menu row for a captioned file. */
export const speakerMenuItem = (media, tr, disabled) => tr && {
  label: `${speakersOf(tr.segments).length ? 'Find the speakers again' : 'Find the speakers'}${media.duration ? ` (${speakerCredits(media.duration)} credits)` : ''}`,
  icon: Users, disabled, onClick: () => findSpeakers(media.id),
};

async function rename(name) {
  const next = cleanSpeaker(await askText({ title: 'Name of the speaker', label: 'Name', value: name, message: 'Changes on every line of this person. The name of another speaker joins the two.', validate: validName }));
  if (next && next !== name) S().commit((d) => renameSpeaker(d.captions, name, next));
}

const show = (what) => S().commit((d) => (d.captions.speakers = { names: false, colors: false, ...d.captions.speakers, [what]: !d.captions.speakers?.[what] }));

export function SpeakerBar({ busy }) {
  const t = useT();
  const cap = useStudio((s) => s.doc.captions);
  const media = useStudio((s) => s.doc.media.find((m) => m.id === s.doc.captions?.mediaId));
  const palette = useMemo(() => speakerPalette(cap), [cap]);
  const names = useMemo(() => speakersOf(cap.segments), [cap.segments]);
  const removeAll = async () => {
    if (!(await askConfirm({ title: 'Take the speaker names off?', message: 'The captions themselves stay.', confirmLabel: 'Take off' }))) return;
    S().commit((d) => { for (const n of speakersIn(d.captions)) renameSpeaker(d.captions, n, ''); });
  };

  if (!names.length) {
    if (!media) return null;
    return (
      <div className="st-cap-speakers">
        <button type="button" className="st-cap-tool" disabled={busy} onClick={() => findSpeakers(media.id)}><Users className="w-3.5 h-3.5" />{t('Find the speakers')}</button>
        {media.duration > 0 && <span className="st-cap-sub">{speakerCredits(media.duration)} {t('credits')}</span>}
        <InfoTip>{t('For interviews, podcasts and talks: marks who says each line. Your captions stay as they are.')}</InfoTip>
      </div>
    );
  }
  return (
    <div className="st-cap-speakers">
      {names.map((name) => (
        <span key={name} className="st-cap-speaker">
          <ColorButton value={palette.get(name)} onChange={(c) => S().commit((d) => (d.captions.speakers = { ...d.captions.speakers, palette: { ...d.captions.speakers?.palette, [name]: c } }), 'speaker-color')} className="st-cap-dot" style={{ background: palette.get(name) }} title={t('Colour of this speaker')}><span /></ColorButton>
          <button type="button" className="truncate" title={t('Change the name')} onClick={() => rename(name)}>{name}</button>
        </span>
      ))}
      <span className="flex items-center gap-1 ml-auto">
      <button type="button" className="st-cap-toggle" aria-pressed={!!cap.speakers?.names} title={t('Show the name above the captions in the video')} onClick={() => show('names')}>{t('Names')}</button>
      <button type="button" className="st-cap-toggle" aria-pressed={!!cap.speakers?.colors} title={t('Each speaker’s words in their own colour. Designed caption styles keep the colours of their words.')} onClick={() => show('colors')}>{t('Colours')}</button>
      <button type="button" className="st-cap-icon" title={t('Take the names off')} aria-label={t('Take the names off')} onClick={removeAll}><X className="w-3.5 h-3.5" /></button>
      </span>
    </div>
  );
}

/** The name at the head of a line: click to say it was somebody else. */
export function LineSpeaker({ seg }) {
  const t = useT();
  const replaceSegments = useEditorStore((s) => s.replaceSegments);
  const cap = useStudio((s) => s.doc.captions);
  const name = lineSpeaker(seg);
  if (!name && !speakersIn(cap).length) return null;
  const palette = speakerPalette(cap);
  const give = (who) => replaceSegments(setLineSpeaker(useEditorStore.getState().segments, seg.id, who));
  const menu = (e) => openMenu(e, [
    ...[...palette.keys()].map((n) => ({ label: n, icon: n === name ? Check : UserRound, onClick: () => give(n) })),
    '-',
    { label: t('Someone else…'), icon: Plus, onClick: async () => {
      const next = cleanSpeaker(await askText({ title: 'Who says this line?', label: 'Name', validate: validName }));
      if (next) give(next);
    } },
    name && { label: t('Change this name everywhere'), icon: Pencil, onClick: () => rename(name) },
    name && { label: t('Nobody in particular'), icon: X, onClick: () => give('') },
  ].filter(Boolean));
  return (
    <button type="button" className="st-cap-who" style={{ '--who': palette.get(name) || 'var(--s-faint)' }} title={t('Who says this line')} onClick={menu}>
      <span className="truncate">{name || t('Who?')}</span>
    </button>
  );
}
