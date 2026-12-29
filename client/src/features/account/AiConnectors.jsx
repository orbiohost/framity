'use client';
// Settings > MCP connectors: connect Claude, ChatGPT, Cursor and others to the Studio (MCP), and see what is connected.
// Web apps log in with the Framity account (OAuth) and then appear in the list by themselves; desktop and
// IDE apps use an access token made here, shown once.
import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { confirmDialog, toast } from '@/components/ui/dialogs';
import { Switch } from '@/features/campaigns/parts';
import { fmtDate } from './api';
import { btn, SettingsCard } from './settings';
import { inputClass } from './ui';

// `token`: works with an access token, otherwise it logs in by itself. `allow`: where that app's own pop-ups are turned off
const APPS = [
  { id: 'claude', name: 'Claude', open: 'In Claude, open Settings, then Connectors, and choose Add custom connector.', allow: 'In the pop-up choose "Always allow", or set it for Framity in Settings, Connectors.' },
  { id: 'chatgpt', name: 'ChatGPT', open: 'In ChatGPT, open Settings, then Connectors. Turn on developer mode and choose Create.', allow: 'Choose to remember your answer in the pop-up. A new chat asks again.' },
  { id: 'claude-code', name: 'Claude Code', token: 'command', allow: 'Choose "don\'t ask again", or allow the framity tools with /permissions.' },
  { id: 'claude-desktop', name: 'Claude Desktop', token: 'config', allow: 'In the pop-up choose "Always allow".' },
  { id: 'antigravity', name: 'Antigravity', token: 'config', allow: 'Look for "Always allow" in the pop-up or an allowlist in the MCP settings.' },
  { id: 'cursor', name: 'Cursor', token: 'config', short: true, allow: 'Look for "Always allow" in the pop-up or an allowlist in the MCP settings.' },
  { id: 'other', name: 'Another app', token: 'config', allow: 'Look for "Always allow" in the pop-up or an allowlist in the MCP settings.' },
];

const CAN = [
  'Read, create and edit your Studio projects, while the editor is open or closed',
  'Add titles, clips, graphics, captions, voice, music, effects and transitions',
  'Look at the video to check its own work, if you allow it',
  'Bring files it found or made into your project. Check their licence before you publish',
  'Save a checkpoint before its first edit, so you can go back. Pause it in the editor at any time',
];

function CopyField({ value, label, block }) {
  const [done, setDone] = useState(false);
  const copy = () => navigator.clipboard.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => toast.error('Could not copy'));
  const Icon = done ? Check : Copy;
  return (
    <div className={cn('flex gap-2 min-w-0', block ? 'flex-col items-start' : 'items-center')}>
      {block
        ? <pre className="w-full text-[12.5px] leading-relaxed p-3 rounded-[10px] bg-black/40 border border-white/[0.08] text-white/85 overflow-x-auto">{value}</pre>
        : <code className="flex-1 min-w-0 truncate px-3 h-10 leading-10 rounded-[10px] bg-black/40 border border-white/[0.08] text-[13px] text-white/85 font-mono" title={value}>{value}</code>}
      <button type="button" className={btn.secondary} onClick={copy} aria-label={`Copy ${label}`}><Icon className={cn('w-4 h-4', done && 'text-ios-green')} />{done ? 'Copied' : 'Copy'}</button>
    </div>
  );
}

const Step = ({ n, title, children }) => (
  <li className="flex gap-3.5">
    <span className="w-6 h-6 shrink-0 rounded-full border border-white/20 text-[12.5px] font-semibold text-white/80 flex items-center justify-center tabular-nums" aria-hidden>{n}</span>
    <div className="min-w-0 flex-1">
      <p className="text-[14px] leading-6 text-white/90">{title}</p>
      {children && <div className="mt-2.5">{children}</div>}
    </div>
  </li>
);

const Option = ({ on, onChange, label, hint }) => (
  <div className="flex items-center justify-between gap-4 py-2.5">
    <span className="min-w-0"><span className="block text-[13.5px] text-white/85">{label}</span><span className="block text-[12.5px] text-white/50">{hint}</span></span>
    <Switch on={on} onChange={onChange} label={label} />
  </div>
);

/** Makes a token for one app, then shows it with what to paste where. */
function TokenSteps({ app, url, onMade }) {
  const [name, setName] = useState(app.id === 'other' ? '' : app.name);
  const [write, setWrite] = useState(true), [view, setView] = useState(true);
  const [busy, setBusy] = useState(false), [token, setToken] = useState('');
  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const t = await api('/api/account/mcp/tokens', { method: 'POST', body: { name: name.trim() || 'AI assistant', scopes: ['read', ...(write ? ['write'] : []), ...(view ? ['view'] : [])] } });
      setToken(t.token);
      onMade();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const config = JSON.stringify({ mcpServers: { framity: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2);

  return (
    <ol className="space-y-6">
      <Step n={1} title={token ? 'Token made. Copy what you need now: it is not shown again.' : 'Make an access token. It lets this one app into your account.'}>
        {token ? <CopyField value={token} label="token" /> : (
          <form onSubmit={create} className="max-w-[460px]">
            <input className={inputClass} placeholder="Name, for example the app or the computer" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Token name" />
            <div className="my-2 divide-y divide-white/[0.07]">
              <Option on={write} onChange={setWrite} label="Can edit projects" hint="Off: it can only read them" />
              <Option on={view} onChange={setView} label="Can see the video" hint="Pictures of it are sent to the AI company" />
            </div>
            <button type="submit" className={btn.primary} disabled={busy}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Make token</button>
          </form>
        )}
      </Step>
      <Step n={2} title={app.token === 'command' ? 'Run this command in your terminal.' : `Add Framity to the MCP servers in ${app.id === 'other' ? 'the settings of your app' : app.name}.`}>
        {token && (app.token === 'command'
          ? <CopyField value={`claude mcp add --transport http framity ${url} --header "Authorization: Bearer ${token}"`} label="command" />
          : <CopyField block value={config} label="config" />)}
        {!token && <p className="text-[13px] text-white/50">It appears here, ready to copy, once the token is made.</p>}
      </Step>
    </ol>
  );
}

function Connect({ onMade }) {
  const [id, setId] = useState('claude');
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const app = APPS.find((a) => a.id === id);
  const url = `${origin}/api/mcp${app.short ? '/short' : ''}`;
  return (
    <SettingsCard title="Connect an AI app with MCP" description="MCP lets Claude, ChatGPT and other AI apps work in Framity. The app can then edit your Studio projects when you ask it to. You see every change right away, and Ctrl+Z undoes it.">
      <div className="px-5 py-4 flex flex-wrap gap-2" role="group" aria-label="Your AI app">
        {APPS.map((a) => (
          <button key={a.id} type="button" aria-pressed={a.id === id} onClick={() => setId(a.id)}
            className={cn('h-9 px-3.5 rounded-[10px] border text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/70', a.id === id ? 'border-brand bg-brand/[0.12] text-white' : 'border-white/[0.09] text-white/70 hover:text-white hover:bg-white/[0.05]')}>
            {a.name}
          </button>
        ))}
      </div>
      <div className="px-5 py-5">
        {app.token ? <TokenSteps key={id} app={app} url={url} onMade={onMade} /> : (
          <ol className="space-y-6">
            <Step n={1} title={app.open} />
            <Step n={2} title="Paste this address."><CopyField value={url} label="address" /></Step>
            <Step n={3} title={`Log in to Framity when ${app.name} asks, and allow it. It then appears in the list below.`} />
          </ol>
        )}
        {origin.startsWith('http://') && !app.token && <p className="mt-5 text-[13px] text-ios-orange">{app.name} can only reach Framity at a public https address, not at {origin}.</p>}
      </div>
      <div className="px-5 py-4 text-[13px] leading-relaxed text-white/60"><span className="font-medium text-white/85">It asks before every step?</span> Those pop-ups come from {app.id === 'other' ? 'your app' : app.name}. {app.allow}</div>
    </SettingsCard>
  );
}

const used = (d) => (d ? `last used ${fmtDate(d)}` : 'not used yet');

function Connected({ data, reload }) {
  const list = [...data.apps, ...data.tokens.map((t) => ({ ...t, token: true }))];
  const remove = async (c) => {
    if (!(await confirmDialog(`${c.name} can no longer open your projects. To use it again you have to connect it again.`, { title: `Disconnect ${c.name}?`, confirmLabel: 'Disconnect', danger: true }))) return;
    try {
      await api(`/api/account/mcp/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
      toast.success(`${c.name} disconnected`);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const allowView = (c, view) => api(`/api/account/mcp/${encodeURIComponent(c.id)}`, { method: 'PATCH', body: { view } }).then(reload, (e) => toast.error(e.message));
  return (
    <SettingsCard title="Connected apps" description={list.length ? undefined : 'Nothing is connected yet.'}>
      {list.map((c) => (
        <div key={c.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-medium text-white/90 truncate">{c.name}{c.token && <span className="ml-2 font-mono text-[12.5px] font-normal text-white/45">{c.prefix}…</span>}</div>
            <div className="mt-0.5 text-[13px] text-white/55">{c.scopes.includes('write') ? 'Can edit' : 'Can only read'} · connected {fmtDate(c.createdAt)} · {used(c.lastUsedAt)}</div>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-5">
            <span className="flex items-center gap-2.5 text-[13px] text-white/70"><Switch on={c.scopes.includes('view')} onChange={(on) => allowView(c, on)} label={`${c.name} can see the video`} />Can see the video</span>
            <button type="button" className={btn.secondary} onClick={() => remove(c)}>Disconnect</button>
          </div>
        </div>
      ))}
    </SettingsCard>
  );
}

export function AiConnectors() {
  const [data, setData] = useState(null);
  const load = useCallback(() => api('/api/account/mcp').then(setData, (e) => toast.error(e.message)), []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-w-[860px]">
      <Connect onMade={load} />
      {data && <Connected data={data} reload={load} />}
      <details className="group rounded-xl border border-white/[0.08] bg-[#131111]">
        <summary className="flex items-center justify-between px-5 py-4 text-[14px] font-medium text-white/90 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
          What a connected app can do<ChevronDown className="w-4 h-4 text-white/50 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="px-5 pb-5 pl-9 list-disc space-y-1.5 text-[13.5px] leading-relaxed text-white/65 marker:text-white/30">{CAN.map((c) => <li key={c}>{c}</li>)}</ul>
      </details>
    </div>
  );
}
