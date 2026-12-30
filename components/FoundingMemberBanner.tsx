'use client';

import * as React from 'react';
import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

interface Props {
  initialSold?: number;
  initialMax?: number;
}

/** Live Founding Member availability banner ("X of 30 seats remaining"). */
export function FoundingMemberBanner({ initialSold = 0, initialMax = 30 }: Props) {
  const [sold, setSold] = React.useState(initialSold);
  const [max, setMax] = React.useState(initialMax);

  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('system_config')
          .select('key, value')
          .in('key', ['founding_member_seats_sold', 'founding_member_seats_max']);
        if (!data || cancelled) return;
        const map = Object.fromEntries(data.map((r) => [r.key, parseInt(r.value as string, 10)]));
        if (!Number.isNaN(map.founding_member_seats_sold)) setSold(map.founding_member_seats_sold);
        if (!Number.isNaN(map.founding_member_seats_max)) setMax(map.founding_member_seats_max);
      } catch {
        // Anonymous visitors cannot read system_config (authenticated-only RLS);
        // the server-provided initial values remain authoritative.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const remaining = Math.max(0, max - sold);
  const soldOut = remaining <= 0;
  const pct = max > 0 ? Math.min(100, Math.round((sold / max) * 100)) : 0;

  return (
    <div className="rounded-xl bg-[#1a1a2e] p-5 text-white shadow-card md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#f5a623]">
            Founding Member — one-time €69
          </p>
          <p className="mt-1 text-lg font-semibold">
            {soldOut
              ? 'Founding Member seats are sold out'
              : `${remaining} of ${max} seats remaining`}
          </p>
          <p className="mt-1 max-w-xl text-sm text-gray-300">
            25 contracts, 50 AI extractions/month, all launch features frozen forever.
            Hard-capped at {max} seats — when they are gone, they are gone.
          </p>
        </div>
        {soldOut ? (
          <Link
            href="/auth/signup?intent=founding-waitlist"
            className="rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-[#1a1a2e] hover:bg-gray-100"
          >
            Join the waitlist
          </Link>
        ) : (
          <Link
            href="/pricing"
            className="rounded-md bg-[#e94560] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#c9354e]"
          >
            Claim your seat
          </Link>
        )}
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-[#e94560] transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-gray-400">
        {sold} of {max} Founding Member seats sold
      </p>
    </div>
  );
}

export default FoundingMemberBanner;
