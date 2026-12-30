'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BellRing,
  FileSearch,
  Flag,
  LayoutDashboard,
  LogOut,
  Settings,
  Upload,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/dashboard', label: 'Contract vault', icon: LayoutDashboard },
  { href: '/dashboard/upload', label: 'Upload contract', icon: Upload },
  { href: '/dashboard/alerts', label: 'Alerts sent', icon: BellRing },
  { href: '/dashboard/settings', label: 'Settings & plan', icon: Settings },
  { href: '/analyse', label: 'Free analyser', icon: FileSearch },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const signOut = async () => {
    try {
      await createClient().auth.signOut();
    } catch {
      // Session may already be gone — redirect regardless.
    }
    router.push('/auth/login');
    router.refresh();
  };

  return (
    <aside className="border-b border-gray-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between px-4 py-4 lg:block lg:px-5">
        <Link href="/" className="flex items-center gap-2 font-bold text-[#1a1a2e]">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#e94560] text-white">
            <Flag className="h-4 w-4" />
          </span>
          Flagday
        </Link>
        <button
          onClick={signOut}
          className="flex items-center gap-1.5 text-sm font-medium text-[#4a4a68] hover:text-[#e94560] lg:hidden"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-3" aria-label="Dashboard">
        {LINKS.map((link) => {
          const active =
            link.href === '/dashboard'
              ? pathname === '/dashboard' ||
                (pathname?.startsWith('/dashboard/contracts') ?? false)
              : pathname?.startsWith(link.href);
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-[#1a1a2e] text-white'
                  : 'text-[#4a4a68] hover:bg-gray-100 hover:text-[#1a1a2e]',
              )}
            >
              <Icon className="h-4 w-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto hidden p-4 lg:block">
        <button
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#4a4a68] hover:bg-gray-100 hover:text-[#e94560]"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
        <p className="mt-3 px-3 text-xs leading-relaxed text-gray-400">
          Never pay for a contract you forgot you signed.
        </p>
      </div>
    </aside>
  );
}

export default Sidebar;
