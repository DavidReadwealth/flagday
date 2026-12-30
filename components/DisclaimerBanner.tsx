import { AlertTriangle } from 'lucide-react';
import { DISCLAIMER_TEXT, cn } from '@/lib/utils';

/**
 * GDPR/legal disclaimer. Non-dismissible by design — rendered below every
 * extraction result (free /analyse and dashboard) and mirrored in the
 * footer of every alert email.
 */
export function DisclaimerBanner({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-lg bg-[#f5a623] p-4 text-sm leading-relaxed text-[#1a1a2e]',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <p>{DISCLAIMER_TEXT}</p>
    </div>
  );
}

export default DisclaimerBanner;
