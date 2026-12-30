import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarClock, Euro, FileText, Upload } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ContractCard } from '@/components/ContractCard';
import { SetupNotice } from '@/components/SetupNotice';
import { AlertBadge } from '@/components/AlertBadge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { daysUntil, formatCurrency, formatDate, type ContractRow } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-[#1a1a2e]">Contract vault</h1>
        <SetupNotice />
      </div>
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login?next=/dashboard');

  const { data: contracts, error } = await supabase
    .from('contracts')
    .select('*')
    .eq('owner_id', user.id)
    .order('notice_deadline', { ascending: true, nullsFirst: false });

  const rows = (contracts ?? []) as ContractRow[];
  const active = rows.filter((c) => c.status !== 'cancelled');

  const expiringSoon = active.filter((c) => {
    const d = daysUntil(c.notice_deadline);
    return d !== null && d >= 0 && d <= 30;
  }).length;

  const totalValue = active.reduce((sum, c) => {
    const v = typeof c.contract_value === 'string' ? Number(c.contract_value) : c.contract_value;
    return Number.isNaN(v ?? NaN) ? sum : sum + (v ?? 0);
  }, 0);

  const next = active.find((c) => {
    const d = daysUntil(c.notice_deadline);
    return d !== null && d >= 0;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1a1a2e]">Contract vault</h1>
          <p className="mt-1 text-sm text-[#4a4a68]">
            Signed in as {user.email}. Every deadline you have saved, in one place.
          </p>
        </div>
        <Link href="/dashboard/upload">
          <Button variant="accent">
            <Upload /> Upload contract
          </Button>
        </Link>
      </div>

      {error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          Failed to load contracts: {error.message}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-[#4a4a68]">
              <FileText className="h-4 w-4" /> Total contracts
            </p>
            <p className="mt-2 text-3xl font-bold text-[#1a1a2e]">{rows.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-[#4a4a68]">
              <CalendarClock className="h-4 w-4" /> Notice deadline ≤ 30 days
            </p>
            <p className="mt-2 text-3xl font-bold text-[#e94560]">{expiringSoon}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-[#4a4a68]">
              <Euro className="h-4 w-4" /> Tracked value (active)
            </p>
            <p className="mt-2 text-3xl font-bold text-[#1a1a2e]">{formatCurrency(totalValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-[#4a4a68]">Next notice deadline</p>
            {next ? (
              <div className="mt-2 space-y-1">
                <p className="font-semibold text-[#1a1a2e]">{next.name}</p>
                <p className="text-sm text-[#4a4a68]">{formatDate(next.notice_deadline)}</p>
                <AlertBadge deadline={next.notice_deadline} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-[#4a4a68]">None scheduled</p>
            )}
          </CardContent>
        </Card>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <FileText className="h-10 w-10 text-gray-300" />
            <h2 className="mt-4 font-semibold text-[#1a1a2e]">No contracts yet</h2>
            <p className="mt-1 max-w-sm text-sm text-[#4a4a68]">
              Upload your first contract PDF and Flagday will extract its renewal date and
              notice deadline in seconds. Or try the{' '}
              <Link href="/analyse" className="font-medium text-[#e94560] hover:underline">
                free analyser
              </Link>{' '}
              first — anonymous PDFs are never stored.
            </p>
            <Link href="/dashboard/upload" className="mt-5">
              <Button variant="accent">Upload your first contract</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((contract) => (
            <ContractCard key={contract.id} contract={contract} />
          ))}
        </div>
      )}
    </div>
  );
}
