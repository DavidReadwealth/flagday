import Link from 'next/link';
import { CalendarClock, RefreshCw } from 'lucide-react';
import type { ContractRow } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { AlertBadge } from '@/components/AlertBadge';

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'accent' | 'secondary'> = {
  active: 'success',
  expiring_soon: 'warning',
  expired: 'accent',
  cancelled: 'secondary',
};

export function ContractCard({ contract }: { contract: ContractRow }) {
  return (
    <Link href={`/dashboard/contracts/${contract.id}`} className="block">
      <Card className="h-full transition-shadow hover:shadow-lg">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-[#1a1a2e]">{contract.name}</h3>
              {contract.vendor ? (
                <p className="truncate text-sm text-[#4a4a68]">{contract.vendor}</p>
              ) : null}
            </div>
            <Badge variant={STATUS_VARIANTS[contract.status ?? 'active'] ?? 'secondary'}>
              {(contract.status ?? 'active').replace('_', ' ')}
            </Badge>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-lg font-semibold text-[#1a1a2e]">
              {formatCurrency(contract.contract_value, contract.currency ?? 'EUR')}
            </span>
            <AlertBadge deadline={contract.notice_deadline} />
          </div>

          <dl className="mt-4 space-y-1.5 text-sm text-[#4a4a68]">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5" /> Notice by
              </dt>
              <dd className="font-medium text-[#1a1a2e]">{formatDate(contract.notice_deadline)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Renews</dt>
              <dd className="font-medium text-[#1a1a2e]">{formatDate(contract.renewal_date)}</dd>
            </div>
            {contract.auto_renewal ? (
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5 text-[#e94560]" /> Auto-renewal
                </dt>
                <dd className="font-medium text-[#e94560]">Yes</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>
    </Link>
  );
}

export default ContractCard;
