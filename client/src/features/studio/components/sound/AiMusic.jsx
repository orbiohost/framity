'use client';
/* Sound -> Music -> AI music: a new track from a description, or a song with the user's own words. */
import { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Square, Volume2 } from 'lucide-react';
import {
  AI_MUSIC_BPM, AI_MUSIC_STYLES, LYRICS_LANGUAGES, MAX_LYRICS, MAX_MUSIC_SEED, MAX_MUSIC_WORDS, musicCredits, musicSeconds,
} from '@framity/shared/studio/aiMusic';
import { useOpenStudio as useStudio } from '../../store';
import { projectDuration } from '../../model';
import { useT } from '../../i18n';
import { firstPart, makeAiMusic } from '../../audio/aiMusic';
import { stopPreview, togglePreview, usePreviewKey } from '../../audio/previewSound';
import { setSound, useSound } from '../../audio/soundStore';
import { voiceInfo } from '../../audio/voice';
import { Btn, Section, Select, Slider, Toggle } from '../ui';

const S = () => useStudio.getState();
const LENGTHS = [['end', 'To the end of the video'], ['15', '15 s'], ['30', '30 s'], ['60', '1 min'], ['120', '2 min'], ['180', '3 min']];

/** Chips, AddLabel, useBusy, deliver: the parts all pages of the Sound panel share. */
export function AiMusic({ parts: { Chips, AddLabel, useBusy, deliver } }) {
  const t = useT();
  const m = useSound((s) => s.aiMusic);
  const set = (change) => setSound('aiMusic', change);
  const [info, setInfo] = useState(null); // { available, credits } from the server, or { error }
  const [busy, run] = useBusy();
  const [step, setStep] = useState('');
  const stop = useRef(null), kept = useRef(null); // kept: { key, buffer }, heard already, so adding uses the same track
  const playing = usePreviewKey();
  const rest = useStudio((s) => (s.doc ? Math.round((projectDuration(s.doc) - s.time) * 10) / 10 : 0));
  const load = () => voiceInfo().then(setInfo, (e) => setInfo({ error: e.message }));
  useEffect(() => {
    load();
    return () => stop.current?.abort();
  }, []);

  const wanted = m.length === 'end' ? Math.max(3, Math.min(180, rest)) : Number(m.length);
  const seconds = musicSeconds(wanted), sung = m.sing ? m.lyrics.trim() : '';
  const spec = {
    ...(m.prompt.trim() && { prompt: m.prompt.trim() }), ...(m.style && { style: m.style }), ...(sung && { lyrics: sung, language: m.language }),
    ...(m.bpm && { bpm: m.bpm }), ...(m.seed !== null && { seed: m.seed }),
  };
  const key = `aimusic:${JSON.stringify(spec)}`;
  // the playhead may have moved since it was heard: a track that is long enough is not made (and paid) again
  const ready = () => kept.current?.key === key && kept.current.buffer.duration >= wanted - 0.05;
  const credits = musicCredits(seconds);
  const off = info && !info.available;
  const missing = (!spec.prompt && !spec.style) || (m.sing && !sung);
  const tooFew = info?.credits != null && credits > info.credits + 1e-9 && !ready();

  const make = async () => {
    if (ready()) return kept.current;
    stop.current = new AbortController();
    setStep(t('Making the music'));
    try {
      const { buffer } = await makeAiMusic({ ...spec, seconds }, { title: S().doc.name, signal: stop.current.signal, onProgress: (words) => setStep(t(words || 'Making the music')) });
      kept.current = { key, buffer, seconds };
      load();
      return kept.current;
    } finally {
      setStep('');
    }
  };
  const listen = () => (playing === key ? stopPreview() : run('listen', async () => togglePreview(key, (await make()).buffer)));
  const add = () => run('add', async () => {
    stopPreview();
    const track = await make(), buffer = firstPart(track.buffer, wanted);
    const name = sung ? 'AI song' : `AI music: ${(spec.prompt || AI_MUSIC_STYLES.find(([id]) => id === spec.style)[1]).replace(/\s+/g, ' ').slice(0, 40)}`;
    await deliver({ buffer, name, role: 'music', made: { tool: 'aimusic', ...spec, seconds: track.seconds }, duck: m.duck, fadeIn: sung ? 0 : 0.5, fadeOut: Math.min(2, buffer.duration / 4) });
  });
  const custom = m.length !== 'end' && !LENGTHS.some(([id]) => id === String(m.length));

  return (
    <>
      <Section title={t('What should it sound like?')}>
        <Chips label={t('Style')} value={m.style} onChange={(style) => set({ style: style === m.style ? '' : style })} options={AI_MUSIC_STYLES.map(([id, name]) => [id, t(name)])} />
        <textarea className="st-textarea sp-text mt-2" rows={3} maxLength={MAX_MUSIC_WORDS} value={m.prompt} onChange={(e) => set({ prompt: e.target.value })} placeholder={t('Like: warm acoustic guitar with soft piano, hopeful, for a travel video')} aria-label={t('What should it sound like?')} />
        <p className="st-hint mt-1.5">{t('Genre, mood and instruments, best in English. No names of artists.')}</p>
      </Section>
      <Section>
        <Toggle label={t('With singing')} checked={m.sing} onChange={(sing) => set({ sing })} />
        {m.sing && (
          <>
            <textarea className="st-textarea sp-text mt-2" rows={6} maxLength={MAX_LYRICS} value={m.lyrics} onChange={(e) => set({ lyrics: e.target.value })} placeholder={'[Verse]\n…\n[Chorus]\n…'} aria-label={t('The words to sing')} />
            <p className="st-hint mt-1.5">{t('Two short verses and a chorus fill about a minute.')}</p>
            <Select label={t('Language')} value={m.language} onChange={(language) => set({ language })} options={LYRICS_LANGUAGES.map(([id, name]) => [id, t(name)])} />
          </>
        )}
      </Section>
      <Section>
        <Select label={t('Length')} value={String(m.length)} onChange={(length) => set({ length })} options={[...(custom ? [[String(m.length), `${m.length} s`]] : []), ...LENGTHS].map(([id, label]) => [id, t(label)])} />
        <Toggle label={t('Choose the speed')} checked={!!m.bpm} onChange={(on) => set({ bpm: on ? 110 : null })} />
        {!!m.bpm && <Slider label={t('Speed')} value={m.bpm} min={AI_MUSIC_BPM.min} max={AI_MUSIC_BPM.max} step={1} suffix=" bpm" onChange={(bpm) => set({ bpm: Math.round(bpm) })} />}
        <Toggle label={t('Lower the music when someone speaks')} checked={m.duck} onChange={(duck) => set({ duck })} />
        <Btn size="sm" variant="ghost" title={t('Makes other music from the same description. Uses credits again.')} onClick={() => set({ seed: Math.floor(Math.random() * MAX_MUSIC_SEED) })}><RefreshCw className="w-3.5 h-3.5" />{t('Another version')}</Btn>
      </Section>
      <p className="sp-note px-3 py-2.5">{t('Listen and Add use your credits once for the same music. Tell your viewers when music is made by AI.')}</p>
      <div className="sp-actions">
        <p className="sp-count" data-bad={tooFew || undefined}>{credits} {t('credits')}{info?.credits != null && <> · {Math.floor(info.credits)} {t('credits left')}</>}</p>
        {off && <p className="st-hint">{info.error || t('AI music is not available right now.')}</p>}
        {tooFew && <p className="st-hint">{t('Not enough credits for this music.')} <a href="/billing" target="_blank" rel="noreferrer">{t('Get more credits')}</a></p>}
        {step && <p className="st-hint flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />{step}… {t('This can take a few minutes.')}</p>}
        <div className="flex gap-2">
          <Btn disabled={missing || off || tooFew || (!!busy && busy !== 'listen')} onClick={busy === 'listen' ? () => stop.current?.abort() : listen}>
            {busy === 'listen' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : playing === key ? <Square className="w-3 h-3" fill="currentColor" /> : <Volume2 className="w-3.5 h-3.5" />}{busy === 'listen' ? t('Cancel') : playing === key ? t('Stop') : t('Listen')}
          </Btn>
          <Btn variant="primary" className="flex-1" disabled={missing || off || tooFew || !!busy} onClick={add}><AddLabel busy={busy === 'add'} /></Btn>
        </div>
      </div>
    </>
  );
}
