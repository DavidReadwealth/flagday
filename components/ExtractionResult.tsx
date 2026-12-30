import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertBadge } from '@/components/AlertBadge';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import type { ExtractionResult as Extraction } from '@/lib/ai/types';
import { formatCurrency, formatDate } from '@/lib/utils';

export type ExtractionDisplay = Extraction & { watermark?: boolean };

const CONFIDENCE_VARIANT: Record<Extraction['confidence'], 'success' | 'warning' | 'secondary'> = {
  high: 'success',
  medium: 'warning',
  low: 'secondary',
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-[#4a4a68]">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-[#1a1a2e]">{value ?? '—'}</dd>
    </div>
  );
}

/**
 * Rendered extraction result. When `watermark` is true (free /analyse),
 * the clause is overlaid with a preview watermark and an upgrade CTA is
 * implied by the parent page. The legal DisclaimerBanner is always shown
 * below the result and cannot be dismissed.
 */
export function ExtractionResult({ result }: { result: ExtractionDisplay }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Extraction result</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant={CONFIDENCE_VARIANT[result.confidence]}>
                {result.confidence} confidence
              </Badge>
              {result.watermark ? <Badge variant="accent">Free preview</Badge> : null}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Field label="Vendor" value={result.vendor} />
            <Field
              label="Contract value"
              value={formatCurrency(result.contract_value, result.currency ?? 'EUR')}
            />
            <Field label="Renewal date" value={formatDate(result.renewal_date)} />
            <Field label="Notice period" value={result.notice_period_days ? `${result.notice_period_days} days` : null} />
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg bg-gray-50 p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#4a4a68]">Notice deadline</p>
              <p className="mt-0.5 text-base font-semibold text-[#1a1a2e]">
                {formatDate(result.notice_deadline)}
              </p>
            </div>
            <AlertBadge deadline={result.notice_deadline} />
            <Badge variant={result.auto_renewal ? 'accent' : 'secondary'}>
              {result.auto_renewal ? 'Auto-renews' : 'No auto-renewal found'}
            </Badge>
          </div>

          {result.auto_renewal_clause ? (
            <div className="relative mt-5 overflow-hidden rounded-lg border border-gray-200">
              {result.watermark ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="-rotate-12 select-none text-2xl font-bold tracking-widest text-[#1a1a2e]/10 md:text-3xl">
                    FLAGDAY PREVIEW
                  </span>
                </div>
              ) : null}
              <p className="px-4 pb-1 pt-4 text-xs font-medium uppercase tracking-wide text-[#4a4a68]">
                Auto-renewal clause (exact text)
              </p>
              <blockquote className="relative px-4 pb-4 text-sm leading-relaxed text-[#1a1a2e]">
                “{result.auto_renewal_clause}”
              </blockquote>
            </div>
          ) : null}

          {result.watermark ? (
            <p className="mt-4 text-sm text-[#4a4a68]">
              This is a watermarked free preview. Create a free account to save this
              contract, track its deadline, and receive alerts 90/60/30/14/7 days before
              the notice deadline.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <DisclaimerBanner />
    </div>
  );
}

export default ExtractionResult;
