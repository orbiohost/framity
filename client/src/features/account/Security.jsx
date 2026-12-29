'use client';
/* Settings > Security: the password, Google, and other devices. */
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/dialogs';
import { GoogleLogo, googleError, useGoogle } from '@/features/auth/Google';
import { accountApi } from './api';
import { btn, Label, Loading, Row, SettingsCard, useAccount } from './settings';
import { ErrorNote, inputClass } from './ui';

function PasswordForm({ has, onSaved }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const ready = (!has || form.currentPassword) && form.newPassword && form.confirm;

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword !== form.confirm) return setError('The new passwords do not match');
    setSaving(true);
    try {
      await accountApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success(has ? 'Password changed. Your other devices and connected AI assistants are signed out.' : 'Password set');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 px-5 py-5">
      <ErrorNote>{error}</ErrorNote>
      {has ? (
        <label className="block">
          <Label>Current password</Label>
          <input type="password" autoComplete="current-password" className={inputClass} value={form.currentPassword} onChange={set('currentPassword')} />
        </label>
      ) : (
        <p className="text-[13px] leading-relaxed text-white/60">You sign in with Google. Set a password to log in with your email too, for example in the Windows and Android apps.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <Label>New password</Label>
          <input type="password" autoComplete="new-password" className={inputClass} value={form.newPassword} onChange={set('newPassword')} />
        </label>
        <label className="block">
          <Label>Confirm new password</Label>
          <input type="password" autoComplete="new-password" className={inputClass} value={form.confirm} onChange={set('confirm')} />
        </label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12.5px] text-white/50">At least 8 characters, with letters and numbers.</p>
        <button type="submit" disabled={!ready || saving} className={btn.secondary}>
          {saving ? 'Saving…' : has ? 'Update password' : 'Set password'}
        </button>
      </div>
    </form>
  );
}

function GoogleAccount({ signIn, onChanged }) {
  const { google } = useGoogle();
  const [busy, setBusy] = useState(false);
  if (!google && !signIn.google) return null;
  const disconnect = async () => {
    setBusy(true);
    try {
      await accountApi.disconnectGoogle();
      toast.success('Google disconnected');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Row title={<><GoogleLogo className="w-4 h-4" /> Google</>} description={signIn.google ? 'Connected. You can log in with one click.' : 'Connect it to log in with one click.'}>
      {signIn.google
        ? <button type="button" onClick={disconnect} disabled={busy || !signIn.password} title={signIn.password ? undefined : 'Set a password first'} className={btn.secondary}>Disconnect</button>
        : <a href="/api/auth/google?link=1" className={btn.secondary}>Connect Google</a>}
    </Row>
  );
}

function Sessions() {
  const [busy, setBusy] = useState(false);
  const signOutOthers = async () => {
    setBusy(true);
    try {
      await accountApi.signOutOthers();
      toast.success('Signed out of all other devices');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Row title="Other devices" description="Logged in on a shared or lost device? This logs you out everywhere except here.">
      <button type="button" onClick={signOutOthers} disabled={busy} className={btn.secondary}>
        {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        Log out other devices
      </button>
    </Row>
  );
}

export function Security() {
  const { data, error, load } = useAccount();
  useEffect(() => {
    // back from Google
    const google = new URLSearchParams(window.location.search).get('google');
    if (!google) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (google === 'connected') toast.success('Google connected');
    else toast.error(googleError(google));
  }, []);
  if (!data) return <Loading error={error} />;
  const signIn = data.signIn || { password: true, google: false };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-w-[860px]">
      <SettingsCard title={signIn.password ? 'Change password' : 'Set a password'} description={signIn.password ? 'Your other devices and connected AI assistants are logged out when you change it.' : undefined}>
        <PasswordForm key={String(signIn.password)} has={signIn.password} onSaved={load} />
      </SettingsCard>
      <SettingsCard title="Logging in">
        <Row title="Email" description={data.profile.email}><span className="text-[13px] text-white/55">{signIn.password ? 'With your password' : 'No password yet'}</span></Row>
        <GoogleAccount signIn={signIn} onChanged={load} />
        <Sessions />
      </SettingsCard>
    </div>
  );
}
