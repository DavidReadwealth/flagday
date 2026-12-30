'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Flag } from 'lucide-react';

export function NavBar() {
  const pathname = usePathname();
  if (pathname?.startsWith('/dashboard')) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-[#1a1a2e]">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#e94560] text-white">
            <Flag className="h-4 w-4" />
          </span>
          Flagday
        </Link>
        <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main">
          <Link href="/analyse" className="hidden text-sm font-medium text-[#1a1a2e] hover:text-[#e94560] sm:block">
            Analyse free
          </Link>
          <Link href="/pricing" className="hidden text-sm font-medium text-[#1a1a2e] hover:text-[#e94560] sm:block">
            Pricing
          </Link>
          <Link href="/auth/login" className="text-sm font-medium text-[#1a1a2e] hover:text-[#e94560]">
            Log in
          </Link>
          <Link
            href="/auth/signup"
            className="inline-flex h-9 items-center justify-center rounded-md bg-[#e94560] px-4 text-sm font-medium text-white shadow transition-colors hover:bg-[#c9354e]"
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}

export default NavBar;
