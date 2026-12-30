import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Unlimited limits are stored in the DB as a very large sentinel value. */
export const UNLIMITED = 999999;

export type PlanKey = 'free' | 'founding' | 'solo' | 'team' | 'agency';

export interface PlanLimits {
  contracts: number;
  extractions: number;
  seats: number;
  priceEur: number;
  recurring: boolean;
}

export const PLAN_LIMITS: Record<PlanKey, PlanLimits> = {
  free: { contracts: 3, extractions: 10, seats: 1, priceEur: 0, recurring: false },
  founding: { contracts: 25, extractions: 50, seats: 1, priceEur: 69, recurring: false },
  solo: { contracts: 25, extractions: UNLIMITED, seats: 1, priceEur: 19, recurring: true },
  team: { contracts: UNLIMITED, extractions: UNLIMITED, seats: 5, priceEur: 39, recurring: true },
  agency: { contracts: UNLIMITED, extractions: UNLIMITED, seats: UNLIMITED, priceEur: 79, recurring: true },
};

export function isUnlimited(value: number): boolean {
  return value >= UNLIMITED;
}

export function formatLimit(value: number): string {
  return isUnlimited(value) ? 'Unlimited' : String(value);
}

export function isPlanKey(value: string): value is PlanKey {
  return ['free', 'founding', 'solo', 'team', 'agency'].includes(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatCurrency(
  value: number | string | null | undefined,
  currency = 'EUR',
): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency,
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

/** Whole days from today until the given date (negative = in the past). */
export function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  );
  return Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / 86_400_000,
  );
}

export type AlertTone = 'critical' | 'warning' | 'soon' | 'safe' | 'none';

/**
 * Alert colour rules (based on days until the notice deadline):
 * red ≤7d · orange 8–30d · yellow 31–90d · green >90d
 */
export function getAlertTone(days: number | null): AlertTone {
  if (days === null) return 'none';
  if (days <= 7) return 'critical';
  if (days <= 30) return 'warning';
  if (days <= 90) return 'soon';
  return 'safe';
}

export const ALERT_TONE_STYLES: Record<AlertTone, string> = {
  critical: 'bg-[#e94560] text-white',
  warning: 'bg-[#f5a623] text-[#1a1a2e]',
  soon: 'bg-[#fde68a] text-[#92400e]',
  safe: 'bg-[#0f9b58] text-white',
  none: 'bg-gray-200 text-gray-600',
};

export function currentMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export type ContractStatus = 'active' | 'expiring_soon' | 'expired' | 'cancelled';

export interface ContractRow {
  id: string;
  owner_id: string | null;
  org_id: string | null;
  name: string;
  vendor: string | null;
  contract_value: number | string | null;
  currency: string | null;
  renewal_date: string | null;
  notice_deadline: string | null;
  notice_period_days: number | null;
  auto_renewal: boolean | null;
  auto_renewal_clause: string | null;
  raw_text: string | null;
  file_url: string | null;
  file_scheduled_delete_at: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ProfileRow {
  id: string;
  email: string;
  plan: string;
  plan_expires_at: string | null;
  contracts_limit: number;
  extractions_limit: number;
  seats_limit: number;
  created_at: string | null;
  updated_at: string | null;
}

/**
 * GDPR disclaimer (verbatim). Rendered by <DisclaimerBanner /> under every
 * extraction result and included in the footer of every alert email.
 */
export const DISCLAIMER_TEXT =
  '⚠️ Informational use only. Flagday uses AI to extract dates and clauses from uploaded documents. Results may contain errors or omissions. This is not legal advice. Always verify critical dates with the original document and a qualified legal professional before making any business decision. Flagday accepts no liability for missed deadlines or financial losses.';
