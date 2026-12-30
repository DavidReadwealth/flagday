import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, CalendarClock, FileText, RefreshCw } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { AlertBadge } from '@/components/AlertBadge';
import { ContractActions } from '@/components/ContractActions';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { SetupNotice } from '@/components/SetupNotice';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency, formatDate, type ContractRow } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-[#4a4a68]">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-[#1a1a2e]">{children}</dd>
    </div>
  );
}

export default async function ContractDetailPage({
  params,
}: {
  params: { id: string };
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-[#4a4a68] hover:text-[#e94560]">
          <ArrowLeft className="h-4 w-4" /> Back to vault
        </Link>
        <SetupNotice />
      </div>
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?next=/dashboard/contracts/${params.id}`);

  const { data: contract, error } = await supabase
    .from('contracts')
    .select('*')
    .eq('id', params.id)
    .eq('owner_id', user.id)
    .maybeSingle();

  if (error || !contract) notFound();
  const c = contract as ContractRow;

  return (
    <div className="space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-[#4a4a68] hover:text-[#e94560]">
        <ArrowLeft className="h-4 w-4" /> Back to vault
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1a1a2e]">{c.name}</h1>
          {c.vendor ? <p className="mt-1 text-[#4a4a68]">{c.vendor}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant={c.status === 'cancelled' ? 'secondary' : 'success'}>
              {(c.status ?? 'active').replace('_', ' ')}
            </Badge>
            {c.auto_renewal ? (
              <Badge variant="accent">
                <RefreshCw className="mr-1 h-3 w-3" /> Auto-renews
              </Badge>
            ) : (
              <Badge variant="outline">No auto-renewal found</Badge>
            )}
          </div>
        </div>
        <AlertBadge deadline={c.notice_deadline} className="px-3 py-1 text-sm" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#e94560]" /> Key dates &amp; terms
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-5 md:grid-cols-3">
            <Field label="Renewal date">{formatDate(c.renewal_date)}</Field>
            <Field label="Notice deadline">
              <span className="text-[#e94560]">{formatDate(c.notice_deadline)}</span>
            </Field>
            <Field label="Notice period">
              {c.notice_period_days ? `${c.notice_period_days} days` : '—'}
            </Field>
            <Field label="Contract value">
              {formatCurrency(c.contract_value, c.currency ?? 'EUR')}
            </Field>
            <Field label="Vendor">{c.vendor ?? '—'}</Field>
            <Field label="Status">{(c.status ?? 'active').replace('_', ' ')}</Field>
          </dl>
        </CardContent>
      </Card>

      {c.auto_renewal_clause ? (
        <Card>
          <CardHeader>
            <CardTitle>Auto-renewal clause (exact text)</CardTitle>
          </CardHeader>
          <CardContent>
            <blockquote className="border-l-4 border-[#f5a623] pl-4 text-sm leading-relaxed text-[#1a1a2e]">
              “{c.auto_renewal_clause}”
            </blockquote>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#4a4a68]" /> Stored document
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-[#4a4a68]">
          {c.file_url ? (
            <>
              <p>Your uploaded PDF is stored privately in Supabase Storage under your account.</p>
              {c.file_scheduled_delete_at ? (
                <p>
                  Auto-delete scheduled: <strong className="text-[#1a1a2e]">{formatDate(c.file_scheduled_delete_at)}</strong>{' '}
                  (90 days after upload, per our Privacy Policy).
                </p>
              ) : null}
            </>
          ) : c.raw_text ? (
            <p>This contract was created from pasted text rather than a PDF upload.</p>
          ) : (
            <p>No PDF is stored for this contract (it may have been auto-deleted after 90 days, or created from pasted text).</p>
          )}
          {c.raw_text ? (
            <details className="pt-2">
              <summary className="cursor-pointer font-medium text-[#1a1a2e] hover:text-[#e94560]">
                View stored contract text
              </summary>
              <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-4 text-xs leading-relaxed text-[#1a1a2e]">
                {c.raw_text}
              </pre>
            </details>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manage</CardTitle>
        </CardHeader>
        <CardContent>
          <ContractActions contractId={c.id} status={c.status} />
        </CardContent>
      </Card>

      <DisclaimerBanner />
    </div>
  );
}
