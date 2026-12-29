'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRightLeft, Clapperboard, Download, FolderOpen, GraduationCap, HardDrive, Home, Menu, Palette, PanelLeft, Search, Settings, Sparkles, WandSparkles, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuth } from './AuthProvider';
import { Brand, BrandMark } from './Brand';
import { CommandPaletteProvider, useCommandPalette } from './CommandPalette';
import { CreateMenu } from './CreateMenu';
import { StudioDialogsProvider, useStudio } from './StudioDialogs';
import { CreditsPill } from './account/Credits';
import { UpgradeCard } from './account/PlanCard';
import { UserMenu } from './account/UserMenu';
import { Tip, TooltipProvider } from './ui/tooltip';
import { AnnouncementBar } from './AnnouncementBar';

// `feature`: only shown when the account has it switched on (user.features from /api/auth/me).
// MCP connectors, usage, billing and invoices are tabs of Settings.
const SETTINGS = ['/account', '/connectors', '/billing', '/usage'];
const SECTIONS = [
  {
    items: [
      { href: '/dashboard', label: 'Home', icon: Home, exact: true },
      { href: '/ai-editor', label: 'AI Editor', icon: WandSparkles, feature: 'aiEditor' },
      { href: '/projects', label: 'Projects', icon: FolderOpen },
      { href: '/storage', label: 'Storage', icon: HardDrive },
    ],
  },
  {
    title: 'Styles',
    items: [
      { href: '/reel-templates', label: 'Reel templates', icon: Clapperboard },
      // opens the template picker instead of leaving the app
      { id: 'templates', label: 'Caption templates', icon: Sparkles },
      { href: '/brand', label: 'Brand kit', icon: Palette },
      { href: '/skills', label: 'Skills', icon: GraduationCap },
    ],
  },
  {
    title: 'Tools',
    items: [
      { href: '/tools/converter', label: 'Media converter', icon: ArrowRightLeft },
      { href: '/tools/downloader', label: 'Video downloader', icon: Download, feature: 'downloader' },
    ],
  },
];

const COLLAPSE_KEY = 'capflow:sidebar-collapsed';

function NavItem({ item, active, collapsed, onClick }) {
  const Icon = item.icon, Tag = item.href ? Link : 'button';
  const props = item.href ? { href: item.href, 'aria-current': active ? 'page' : undefined } : { type: 'button' };
  return (
    <Tip label={item.label} side="right" disabled={!collapsed}>
      <Tag
        {...props}
        onClick={onClick}
        aria-label={collapsed ? item.label : undefined}
        className={cn(
          'group flex items-center gap-3 h-10 rounded-xl text-[14px] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-brand/70',
          collapsed ? 'justify-center w-10 mx-auto' : 'w-full px-3',
          active ? 'bg-brand/[0.16] text-white' : 'text-white/75 hover:text-white hover:bg-white/[0.06]',
        )}
      >
        <Icon className={cn('w-[18px] h-[18px] shrink-0 transition-colors', active ? 'text-brand' : 'text-white/60 group-hover:text-white/90')} strokeWidth={2} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Tag>
    </Tip>
  );
}

/** The menu at the left. onClose: it is the phone's drawer. */
function Sidebar({ pathname, collapsed, onClose }) {
  const { user } = useAuth();
  const studio = useStudio();
  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => !i.feature || user?.features?.[i.feature]) })).filter((s) => s.items.length);
  const isActive = ({ href, exact }) => !!href && (pathname === href || (!exact && pathname.startsWith(`${href}/`)));
  const side = collapsed ? 'px-2' : 'px-3';

  return (
    <div className="h-full flex flex-col">
      <div className={cn('h-16 flex items-center shrink-0', collapsed ? 'justify-center' : 'justify-between pl-5 pr-3')}>
        {collapsed ? <Link href="/dashboard" aria-label="Home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/70"><BrandMark className="h-6 w-auto" /></Link> : <Brand href="/dashboard" />}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className="w-10 h-10 flex items-center justify-center rounded-lg text-white/65 hover:text-white hover:bg-white/[0.07]">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className={cn('shrink-0 pb-3', side)}><CreateMenu collapsed={collapsed} onPick={onClose} /></div>

      <nav aria-label="Main" className={cn('flex-1 min-h-0 overflow-y-auto scrollbar-none pb-3', side)}>
        {sections.map((section, i) => (
          <div key={section.title || 'main'} className={i ? 'mt-4' : undefined}>
            {i > 0 && (collapsed ? <div className="mx-auto mb-3 w-6 h-px bg-white/10" /> : <h2 className="px-3 mb-1.5 text-[12.5px] font-medium text-white/50">{section.title}</h2>)}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavItem key={item.href || item.id} item={item} active={isActive(item)} collapsed={collapsed} onClick={() => { onClose?.(); if (item.id === 'templates') studio?.openTemplates(); }} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('shrink-0 py-2.5 space-y-2 border-t border-white/[0.06]', side)}>
        {!collapsed && <UpgradeCard onOpen={onClose} />}
        <NavItem item={{ href: '/account', label: 'Settings', icon: Settings }} active={SETTINGS.some((href) => isActive({ href }))} collapsed={collapsed} onClick={onClose} />
      </div>
    </div>
  );
}

/** Search as a wide field on large screens, as an icon on small ones. */
function SearchButton() {
  const { open } = useCommandPalette();
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);
  return (
    <>
      <button
        type="button"
        onClick={open}
        className="hidden sm:flex items-center gap-2.5 h-10 w-full max-w-[440px] pl-3.5 pr-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-white/60 hover:text-white/80 text-[14px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="flex-1 text-left truncate">Search videos, pages and actions</span>
        <kbd className="hidden md:block font-sans text-[11.5px] font-medium text-white/55 px-1.5 py-0.5 rounded-md bg-white/[0.08]">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <button type="button" onClick={open} aria-label="Search" className={cn(HEAD_BUTTON, 'sm:hidden ml-auto')}><Search className="w-5 h-5" /></button>
    </>
  );
}
const HEAD_BUTTON = 'w-10 h-10 shrink-0 flex items-center justify-center rounded-xl text-white/65 hover:text-white hover:bg-white/[0.07] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/70';

export function AppShell({ children }) {
  const pathname = usePathname() || '';
  const { status, user } = useAuth();
  const router = useRouter();
  // nothing works before the address is confirmed: that page says so and can send the link again
  useEffect(() => {
    if (user?.needsVerify) router.replace('/verify-email');
  }, [user?.needsVerify, router]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'), []);

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });

  return (
    <TooltipProvider>
      <StudioDialogsProvider>
        <CommandPaletteProvider>
        <div className="bg-[#0d0c0c] font-apple flex-1 flex min-h-screen text-white antialiased">
          {/* docked sidebar: flush to the top, left and bottom edges, a hairline on the right */}
          <aside
            className={cn(
              'hidden lg:block shrink-0 sticky top-0 h-screen overflow-hidden print:hidden transition-[width] duration-300 ease-apple',
              'bg-[#111010] border-r border-white/[0.06]',
              collapsed ? 'w-[72px]' : 'w-[248px]',
            )}
          >
            <Sidebar pathname={pathname} collapsed={collapsed} />
          </aside>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden print:hidden">
              <div className="absolute inset-0 bg-black/50 animate-in fade-in-0" onClick={() => setMobileOpen(false)} />
              <aside className="absolute left-0 top-0 bottom-0 w-[280px] max-w-[85vw] bg-[#131111] border-r border-white/[0.07] shadow-2xl animate-in slide-in-from-left duration-300 ease-apple">
                <Sidebar pathname={pathname} onClose={() => setMobileOpen(false)} />
              </aside>
            </div>
          )}

          <div className="flex-1 min-w-0 flex flex-col">
            {/* the site-wide message from Admin -> Website */}
            <AnnouncementBar />
            <header className="sticky top-0 z-40 print:hidden bg-[#0d0c0c]/90 backdrop-blur-xl border-b border-white/[0.06]">
              <div className="h-16 px-3 sm:px-4 flex items-center gap-2 sm:gap-3">
                <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className={cn(HEAD_BUTTON, 'lg:hidden')}><Menu className="w-5 h-5" /></button>
                <Tip label={collapsed ? 'Show the menu' : 'Make the menu small'} side="bottom">
                  <button type="button" onClick={toggle} aria-label={collapsed ? 'Show the menu' : 'Make the menu small'} aria-expanded={!collapsed} className={cn(HEAD_BUTTON, 'hidden lg:flex')}><PanelLeft className="w-[18px] h-[18px]" /></button>
                </Tip>
                <span className="lg:hidden shrink-0 sm:mr-1"><Brand href="/dashboard" /></span>
                <SearchButton />
                <div className="sm:ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
                  <CreditsPill />
                  {status === 'signed-in' ? <UserMenu named /> : <span className="w-9 h-9 rounded-full bg-white/[0.06] animate-pulse" />}
                </div>
              </div>
            </header>

            <div className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 print:p-0 print:max-w-none">{children}</div>
          </div>
        </div>
        </CommandPaletteProvider>
      </StudioDialogsProvider>
    </TooltipProvider>
  );
}
