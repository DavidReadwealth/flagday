import { createServiceClient, isServiceRoleConfigured } from '@/lib/supabase/server';

export interface FoundingSeats {
  sold: number;
  max: number;
  remaining: number;
}

/**
 * Server-side read of the Founding Member seat counter (system_config is
 * authenticated-read only; public pages use this via the service role).
 * Falls back to the seeded defaults when Supabase is not configured.
 */
export async function getFoundingSeats(): Promise<FoundingSeats> {
  const fallback: FoundingSeats = { sold: 0, max: 30, remaining: 30 };
  if (!isServiceRoleConfigured()) return fallback;
  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from('system_config')
      .select('key, value')
      .in('key', ['founding_member_seats_sold', 'founding_member_seats_max']);
    if (error || !data) return fallback;
    const map = Object.fromEntries(data.map((r) => [r.key, parseInt(r.value, 10)]));
    const sold = Number.isNaN(map.founding_member_seats_sold) ? 0 : map.founding_member_seats_sold;
    const max = Number.isNaN(map.founding_member_seats_max) ? 30 : map.founding_member_seats_max;
    return { sold, max, remaining: Math.max(0, max - sold) };
  } catch {
    return fallback;
  }
}
