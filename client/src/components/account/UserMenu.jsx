'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, ChevronDown, CreditCard, Home, LogOut, Plug, Receipt, Settings } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { isAppRoute } from '@/components/appRoutes';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/cn';
import { photoUrl, shapeOf, ShapeAvatar } from './avatars';
import { CreditsMeter } from './Credits';

export function initials(user) {
  const source = (user?.name || user?.email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
}

const SIZES = {
  md: 'w-8 h-8 text-[12px]',
  lg: 'w-11 h-11 text-[15px]',
  xl: 'w-16 h-16 text-xl',
  '2xl': 'w-24 h-24 text-[30px]',
};

// uploaded photo, one of the built-in shapes, or initials on the brand gradient
export function Avatar({ user, size = 'md', className }) {
  const shape = shapeOf(user?.avatar);
  const photo = photoUrl(user?.avatar);
  return (
    <span
      className={cn(
        SIZES[size] || SIZES.md,
        'shrink-0 rounded-full overflow-hidden text-white font-semibold flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]',
        !shape && !photo && 'bg-brand-gradient',
        className,
      )}
    >
      {photo ? (
        <img src={photo} alt="" className="w-full h-full object-cover" />
      ) : shape ? (
        <ShapeAvatar shape={shape} className="w-full h-full" />
      ) : (
        initials(user)
      )}
    </span>
  );
}

const LINKS = [
  { href: '/account', label: 'Settings', icon: Settings },
  { href: '/connectors', label: 'MCP connectors', icon: Plug },
  { href: '/billing', label: 'Plan and billing', icon: CreditCard },
  { href: '/usage', label: 'Usage', icon: BarChart3 },
  { href: '/billing/invoices', label: 'Invoices', icon: Receipt },
];

/** The profile button of the top bar and its menu. named: the first name stands next to the picture on wide screens. */
export function UserMenu({ named = false }) {
  const { user, logout } = useAuth();
  const router = useRouter(), pathname = usePathname() || '';
  const [open, setOpen] = useState(false);
  if (!user) return null;

  const signOut = async () => {
    await logout();
    router.replace('/');
  };
  // on the public pages the menu is also the way into the app
  const links = isAppRoute(pathname) ? LINKS : [{ href: '/dashboard', label: 'Open the app', icon: Home }, ...LINKS];

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Your account"
          className={cn('flex items-center gap-2 rounded-full p-1 outline-none transition-colors hover:bg-white/[0.08] data-[state=open]:bg-white/[0.1] focus-visible:ring-2 focus-visible:ring-brand/70', named && 'xl:pr-2.5')}
        >
          <Avatar user={user} />
          {named && (
            <>
              <span className="hidden xl:block max-w-[140px] truncate text-[14px] font-medium text-white/90">{(user.name || 'Account').split(' ')[0]}</span>
              <ChevronDown aria-hidden className={cn('hidden xl:block w-4 h-4 text-white/55 transition-transform', open && 'rotate-180')} />
            </>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" collisionPadding={12} className="w-[min(320px,calc(100vw-24px))] !bg-[#1f1b1a]">
        <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
          <Avatar user={user} size="lg" />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-white truncate">{user.name || 'Your account'}</div>
            <div className="text-[13px] text-white/60 truncate" title={user.email}>{user.email}</div>
          </div>
        </div>
        {/* its own links are no menu items: the menu closes when one is used */}
        <div onClick={(e) => e.target.closest('a, button') && setOpen(false)}><CreditsMeter className="mx-1 mb-1" /></div>
        <DropdownMenuSeparator />
        {links.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild className="py-2.5 text-[14px]">
            <Link href={href}><Icon />{label}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={signOut} className="py-2.5 text-[14px]">
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
