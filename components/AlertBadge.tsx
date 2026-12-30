import { ALERT_TONE_STYLES, daysUntil, getAlertTone } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface AlertBadgeProps {
  /** ISO date of the notice deadline. */
  deadline?: string | null;
  /** Or pass a precomputed day count. */
  days?: number | null;
  className?: string;
}

/**
 * Deadline urgency badge:
 * red ≤7d · orange 8–30d · yellow 31–90d · green >90d (to notice deadline).
 */
export function AlertBadge({ deadline, days, className }: AlertBadgeProps) {
  const d = days !== undefined && days !== null ? days : daysUntil(deadline);
  const tone = getAlertTone(d);

  let label = 'No deadline set';
  if (d !== null) {
    if (d < 0) label = `Deadline passed ${Math.abs(d)}d ago`;
    else if (d === 0) label = 'Deadline today';
    else label = `${d}d to deadline`;
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        ALERT_TONE_STYLES[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

export default AlertBadge;
