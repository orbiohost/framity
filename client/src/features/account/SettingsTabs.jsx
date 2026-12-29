'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

const TABS = [
  ['/account', 'Profile'],
  ['/account/security', 'Security'],
  ['/connectors', 'MCP connectors'],
  ['/billing', 'Plan and billing'],
  ['/usage', 'Usage'],
  ['/billing/invoices', 'Invoices'],
];

export function SettingsTabs() {
  const pathname = usePathname() || '', current = useRef(null);
  // on a phone the row scrolls sideways: bring the open tab into it, without moving the page
  useEffect(() => {
    const tab = current.current, row = tab?.parentElement;
    if (row) row.scrollLeft = tab.offsetLeft - row.offsetLeft - 24;
  }, [pathname]);
  if (/^\/billing\/invoices\/./.test(pathname)) return null; // one invoice is a page to print
  return (
    <header className="mb-7">
      <h1 className="text-[24px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em] text-white">Settings</h1>
      <nav aria-label="Settings" className="mt-4 flex gap-6 overflow-x-auto scrollbar-none border-b border-white/[0.08]">
        {TABS.map(([href, label]) => {
          const on = pathname === href;
          return (
            <Link key={href} ref={on ? current : undefined} href={href} aria-current={on ? 'page' : undefined}
              className={cn('h-11 shrink-0 inline-flex items-center border-b-2 text-[14px] font-medium transition-colors outline-none focus-visible:text-white', on ? 'border-brand text-white' : 'border-transparent text-white/60 hover:text-white')}>
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
