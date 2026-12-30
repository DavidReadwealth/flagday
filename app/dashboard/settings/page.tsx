'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { SetupNotice } from '@/components/SetupNotice';
import {
  currentMonthKey,
  formatLimit,
  type ContractRow,
  type PlanKey,
  type ProfileRow,
} from '@/lib/utils';

type PaidPlan = Exclude<PlanKey, 'free'>;

const UPGRADE_OPTIONS: { plan: PaidPlan; label: string; detail: string }[] = [
  { plan: 'founding', label: 'Founding Member — €69 one-time', detail: '25 contracts · 50 extractions/mo · 30-seat cap' },
  { plan: 'solo', label: 'Solo — €19/month', detail: '25 contracts · unlimited extractions' },
  { plan: 'team', label: 'Team — €39/month', detail: 'Unlimited contracts · 5 users · CSV export · API access' },
  { plan: 'agency', label: 'Agency — €79/month', detail: 'Unlimited everything · white-label alerts' },
];

export default function SettingsPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [loading, setLoading] = React.useState(configured);
  const [profile, setProfile] = React.useState<ProfileRow | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [usageCount, setUsageCount] = React.useState<number>(0);
  const [contractCount, setContractCount] = React.useState<number>(0);
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [banners, setBanners] = React.useState<{ success?: boolean; error?: string }>({});

  const load = React.useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        router.push('/auth/login?next=/dashboard/settings');
        return;
      }
      const { data: prof, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (profError || !prof) {
        setError('Profile not found yet. If you just signed up, wait a moment and refresh.');
        return;
      }
      setProfile(prof as ProfileRow);

      const monthKey = currentMonthKey();
      const [{ data: usage }, { count }] = await Promise.all([
        supabase
          .from('monthly_extraction_usage')
          .select('count')
          .eq('profile_id', user.id)
          .eq('month_key', monthKey)
          .maybeSingle(),
        supabase
          .from('contracts')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', user.id),
      ]);
      setUsageCount(usage?.count ?? 0);
      setContractCount(count ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, [configured, router]);

  React.useEffect(() => {
    void load();
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('checkout') === 'success') setBanners({ success: true });
      const err = params.get('error');
      if (err) setBanners({ error: err });
    } catch {}
  }, [load]);

  const startCheckout = async (plan: PaidPlan) => {
    setError(null);
    setBusyPlan(plan);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? 'Checkout is unavailable right now.');
        return;
      }
      window.location.href = json.url;
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusyPlan(null);
    }
  };

  const exportCsv = async () => {
    if (!profile) return;
    setExporting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('contracts')
        .select('*')
        .eq('owner_id', profile.id)
        .order('notice_deadline', { ascending: true });
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as ContractRow[];
      const headers = [
        'Name', 'Vendor', 'Contract value', 'Currency', 'Renewal date', 'Notice deadline',
        'Notice period (days)', 'Auto renewal', 'Auto renewal clause', 'Status', 'Created',
      ];
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [
        headers.map(esc).join(','),
        ...rows.map((r) =>
          [
            r.name, r.vendor, r.contract_value, r.currency, r.renewal_date, r.notice_deadline,
            r.notice_period_days, r.auto_renewal ? 'yes' : 'no', r.auto_renewal_clause,
            r.status, r.created_at,
          ].map(esc).join(','),
        ),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'flagday-contracts.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  if (!configured) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-[#1a1a2e]">Settings &amp; plan</h1>
        <SetupNotice />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-[#1a1a2e]">Settings &amp; plan</h1>

      {banners.success ? (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-800" role="status">
          Payment received — your plan updates automatically via the Lemon Squeezy webhook
          (usually within a minute). Refresh in a moment if it has not changed yet.
        </p>
      ) : null}
      {banners.error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {banners.error}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {loading || !profile ? (
        <p className="flex items-center gap-2 text-sm text-[#4a4a68]">
          <Loader2 className="animate-spin" /> Loading your plan…
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Current plan</CardTitle>
                <Badge variant={profile.plan === 'free' ? 'secondary' : 'accent'}>
                  {profile.plan}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-[#4a4a68]">Account email</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">{profile.email}</dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Contracts</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">
                    {contractCount} / {formatLimit(profile.contracts_limit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Extractions this month</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">
                    {usageCount} / {formatLimit(profile.extractions_limit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Seats</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">{formatLimit(profile.seats_limit)}</dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="outline" disabled={exporting} onClick={exportCsv}>
                  {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                  Export contracts (CSV)
                </Button>
                <Link
                  href="/pricing"
                  className="inline-flex h-9 items-center rounded-md px-4 text-sm font-medium text-[#4a4a68] hover:bg-gray-100 hover:text-[#1a1a2e]"
                >
                  Compare plans
                </Link>
              </div>
              <p className="mt-3 text-xs text-[#4a4a68]">
                CSV export is included on all plans in this build; Team and Agency are the
                contracted tiers for API access and white-label alerts.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upgrade or change plan</CardTitle>
              <p className="text-sm text-[#4a4a68]">
                Secure checkout by Lemon Squeezy. Your plan applies automatically when payment
                completes. Monthly plans can be cancelled anytime.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {UPGRADE_OPTIONS.map((opt) => (
                <div
                  key={opt.plan}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4"
                >
                  <div>
                    <p className="font-medium text-[#1a1a2e]">{opt.label}</p>
                    <p className="text-sm text-[#4a4a68]">{opt.detail}</p>
                  </div>
                  <Button
                    variant={opt.plan === profile.plan ? 'outline' : opt.plan === 'founding' ? 'accent' : 'default'}
                    disabled={busyPlan === opt.plan || opt.plan === profile.plan}
                    onClick={() => startCheckout(opt.plan)}
                  >
                    {busyPlan === opt.plan ? <Loader2 className="animate-spin" /> : null}
                    {opt.plan === profile.plan ? 'Current plan' : 'Upgrade'}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your data</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm leading-relaxed text-[#4a4a68]">
              <p>
                Uploaded PDFs are auto-deleted after 90 days. Anonymous free analyses are never
                stored as files. To request access, correction or deletion of your data, contact
                us via the details in our{' '}
                <Link href="/privacy" className="font-medium text-[#1a1a2e] underline-offset-4 hover:underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
