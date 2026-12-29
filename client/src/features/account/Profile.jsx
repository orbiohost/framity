'use client';
/* Settings > Profile: picture, name, what the account is, and closing it. */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, Loader2, Upload } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { AVATAR_SHAPES, ShapeAvatar } from '@/components/account/avatars';
import { Avatar } from '@/components/account/UserMenu';
import { CreditsMeter } from '@/components/account/Credits';
import { toast } from '@/components/ui/dialogs';
import { cn } from '@/lib/cn';
import { APP_VERSION, BUILD_SHA, EDITOR_VERSION } from '@/lib/version';
import { accountApi, fmtDate } from './api';
import { btn, CARD, Label, Loading, Row, SettingsCard, useAccount } from './settings';
import { ErrorNote, inputClass } from './ui';

// square-crops the picture from its centre and shrinks it to 256px before it leaves the browser
async function toAvatarImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPG, PNG or WebP image');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is over 15 MB');
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  bitmap.close?.();
  const webp = canvas.toDataURL('image/webp', 0.86);
  // browsers without a WebP encoder hand back a PNG; JPEG is smaller then
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.88);
}

function AvatarPicker({ profile, onSaved }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(''); // 'photo' | shape id | 'remove'
  const current = profile.avatar || null;

  const run = async (key, fn) => {
    setBusy(key);
    try {
      const { profile: p } = await fn();
      onSaved(p);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) run('photo', async () => accountApi.uploadAvatar(await toAvatarImage(file)));
  };

  const pick = (avatar) => avatar !== current && run(avatar || 'remove', () => accountApi.updateProfile({ avatar }));

  return (
    <div>
      <div className="flex items-center gap-5">
        <div className="relative">
          <Avatar user={profile} size="2xl" className="ring-1 ring-white/10" />
          {busy && (
            <span className="absolute inset-0 rounded-full bg-black/55 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            </span>
          )}
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={!!busy} className={btn.secondary}>
              <Upload className="w-3.5 h-3.5" /> Upload photo
            </button>
            {current && (
              <button type="button" onClick={() => pick(null)} disabled={!!busy} className={btn.ghost}>
                Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-[12.5px] text-white/50">JPG, PNG or WebP. Cropped to a square.</p>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
      </div>

      <div className="mt-6">
        <Label>Or pick an avatar</Label>
        <div role="radiogroup" aria-label="Avatar" className="flex flex-wrap gap-2.5">
          {AVATAR_SHAPES.map((s) => {
            const value = `shape:${s.id}`;
            const on = current === value;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={s.id}
                disabled={!!busy}
                onClick={() => pick(value)}
                className={cn(
                  'relative w-10 h-10 rounded-full overflow-hidden transition-transform hover:scale-[1.06] focus-visible:outline-none',
                  on ? 'ring-2 ring-white ring-offset-2 ring-offset-ink' : 'ring-1 ring-white/10 hover:ring-white/30',
                )}
              >
                <ShapeAvatar shape={s} className="w-full h-full" />
                {on && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <Check className="w-4 h-4 text-white" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NameForm({ profile, onSaved }) {
  const [name, setName] = useState(profile.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = name.trim() !== (profile.name || '');

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await accountApi.updateProfile({ name });
      onSaved(res.profile);
      toast.success('Name updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 px-5 py-5">
      <ErrorNote>{error}</ErrorNote>
      <label className="block">
        <Label>Full name</Label>
        <div className="flex gap-2">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          {dirty && (
            <button type="submit" disabled={saving} className={btn.primary}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </label>
      <label className="block">
        <Label hint="Contact support to change it">Email</Label>
        <input className={inputClass} value={profile.email} disabled />
      </label>
    </form>
  );
}

function DeleteAccount({ hasPassword }) {
  const router = useRouter();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await accountApi.remove({ password, confirm });
      await logout();
      router.replace('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <Row title="Delete account" description="Your projects and videos are deleted for good. GST invoices are kept for tax records, and time left on a paid plan is not refunded.">
        <button type="button" onClick={() => setOpen(true)} className={btn.danger}>Delete account</button>
      </Row>
    );
  }

  return (
    <form onSubmit={remove} className="space-y-4 px-5 py-5">
      <div className="flex gap-2 text-[13px] text-[#FF6961]">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        All your projects and exported videos are deleted immediately.
      </div>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {hasPassword && (
          <label className="block">
            <Label>Your password</Label>
            <input type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <label className="block">
          <Label>Type DELETE to confirm</Label>
          <input className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy || (hasPassword && !password) || confirm !== 'DELETE'}
          className="h-9 px-4 rounded-[10px] text-[13px] font-semibold bg-ios-red hover:brightness-110 text-white disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy ? 'Deleting…' : 'Permanently delete'}
        </button>
      </div>
    </form>
  );
}

const Fact = ({ name, children }) => (
  <div className="flex items-baseline justify-between gap-4 px-5 py-3 text-[13px]">
    <dt className="text-white/55 shrink-0">{name}</dt>
    <dd className="text-white/90 font-medium tabular-nums truncate">{children}</dd>
  </div>
);

const copyVersion = () => navigator.clipboard.writeText(`Framity v${APP_VERSION} · Editor v${EDITOR_VERSION} · build ${BUILD_SHA}`)
  .then(() => toast.success('Version copied'), () => toast.error('Could not copy'));

export function Profile() {
  const { patchUser } = useAuth();
  const { data, setData, error } = useAccount();
  const router = useRouter();
  // old links: Google used to come back to this page, and AI connectors were a part of it
  useEffect(() => {
    if (window.location.hash === '#ai-connectors') router.replace('/connectors');
    else if (new URLSearchParams(window.location.search).has('google')) router.replace(`/account/security${window.location.search}`);
  }, [router]);
  if (!data) return <Loading error={error} />;

  const { profile, stats, signIn = { password: true } } = data;
  const onSaved = (p) => {
    setData((d) => ({ ...d, profile: { ...d.profile, ...p } }));
    patchUser({ name: p.name, avatar: p.avatar ?? null });
  };
  return (
    <div className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_320px] items-start">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 min-w-0">
        <SettingsCard title="Your profile" description="Your name also goes on invoices when no billing name is set.">
          <div className="px-5 py-5"><AvatarPicker profile={profile} onSaved={onSaved} /></div>
          <NameForm profile={profile} onSaved={onSaved} />
        </SettingsCard>
        <section className={CARD}><DeleteAccount hasPassword={signIn.password} /></section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 min-w-0">
        <CreditsMeter className="bg-[#131111] border-white/[0.08] p-5" />
        <SettingsCard title="Account">
          <dl className="divide-y divide-white/[0.07]">
            <Fact name="Member since">{fmtDate(profile.createdAt)}</Fact>
            <Fact name="Last log in">{fmtDate(profile.lastLoginAt)}</Fact>
            <Fact name="Caption videos">{stats.projects.toLocaleString('en-IN')}</Fact>
            <Fact name="Exports">{stats.exports.toLocaleString('en-IN')}</Fact>
            <Fact name="Framity version">
              <button type="button" onClick={copyVersion} title="Copy it for a message to support" className="hover:text-white underline decoration-white/25 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-brand/70 rounded">{APP_VERSION} ({BUILD_SHA})</button>
            </Fact>
          </dl>
        </SettingsCard>
      </div>
    </div>
  );
}
