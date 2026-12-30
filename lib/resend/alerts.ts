import { Resend } from 'resend';
import { DISCLAIMER_TEXT, formatDate } from '@/lib/utils';

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  return key ? new Resend(key) : null;
}

function fromEmail(): string {
  return process.env.RESEND_FROM_EMAIL || 'alerts@flagday.vercel.app';
}

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const DISCLAIMER_FOOTER = `<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 12px" /><p style="font-size:12px;color:#92400e;background:#fef3c7;padding:10px 12px;border-radius:6px">${escapeHtml(DISCLAIMER_TEXT)}</p>`;

export interface RenewalAlertParams {
  to: string;
  contractName: string;
  vendor?: string | null;
  noticeDeadline?: string | null;
  renewalDate?: string | null;
  daysRemaining?: number | null;
  alertType?: string;
  contractValue?: number | string | null;
  currency?: string | null;
}

/** Send a single renewal-deadline alert (90/60/30/14/7-day cadence). */
export async function sendRenewalAlert(params: RenewalAlertParams) {
  const resend = getResend();
  const subject = `Flagday alert: ${params.contractName} — notice deadline ${formatDate(params.noticeDeadline)}`;

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto">
      <h2 style="color:#e94560;margin:0 0 8px">A contract deadline is approaching</h2>
      <p><strong>${escapeHtml(params.contractName)}</strong>${params.vendor ? ` (${escapeHtml(params.vendor)})` : ''}</p>
      <p>Notice deadline: <strong>${formatDate(params.noticeDeadline)}</strong>${
        typeof params.daysRemaining === 'number'
          ? ` — ${params.daysRemaining} day${params.daysRemaining === 1 ? '' : 's'} remaining`
          : ''
      }<br />Renewal date: ${formatDate(params.renewalDate)}${params.alertType ? `<br />Alert: ${escapeHtml(params.alertType)}` : ''}</p>
      <p><a href="${appUrl()}/dashboard" style="background:#1a1a2e;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Open Flagday dashboard</a></p>
      ${DISCLAIMER_FOOTER}
    </div>`;

  if (!resend) {
    console.warn('[flagday] RESEND_API_KEY not set — alert skipped:', { to: params.to, subject });
    return { skipped: true as const, id: null as string | null };
  }

  const { data, error } = await resend.emails.send({
    from: fromEmail(),
    to: params.to,
    subject,
    html,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
  return { skipped: false as const, id: data?.id ?? null };
}

export interface DigestContract {
  name: string;
  vendor?: string | null;
  notice_deadline?: string | null;
  renewal_date?: string | null;
}

/** Weekly digest: everything expiring soon, grouped into one email. */
export async function sendWeeklyDigest(params: { to: string; contracts: DigestContract[] }) {
  const resend = getResend();
  const rows = params.contracts
    .map(
      (c) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(c.name)}${c.vendor ? ` <span style="color:#6b7280">(${escapeHtml(c.vendor)})</span>` : ''}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb">${formatDate(c.notice_deadline)}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb">${formatDate(c.renewal_date)}</td>
      </tr>`,
    )
    .join('');

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto">
      <h2 style="margin:0 0 8px">Your Flagday weekly digest</h2>
      <p>${params.contracts.length} contract${params.contracts.length === 1 ? '' : 's'} with a notice deadline in the next 30 days:</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr><th align="left" style="padding:8px">Contract</th><th align="left" style="padding:8px">Notice by</th><th align="left" style="padding:8px">Renews</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin-top:16px"><a href="${appUrl()}/dashboard" style="background:#1a1a2e;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Open Flagday dashboard</a></p>
      ${DISCLAIMER_FOOTER}
    </div>`;

  if (!resend) {
    console.warn('[flagday] RESEND_API_KEY not set — weekly digest skipped:', params.to);
    return { skipped: true as const, id: null as string | null };
  }

  const { data, error } = await resend.emails.send({
    from: fromEmail(),
    to: params.to,
    subject: `Your Flagday weekly digest — ${params.contracts.length} contract(s) expiring soon`,
    html,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
  return { skipped: false as const, id: data?.id ?? null };
}

/** Sent by the Lemon Squeezy webhook on subscription_payment_failed. */
export async function sendPaymentFailedAlert(params: { to: string; plan?: string | null }) {
  const resend = getResend();
  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto">
      <h2 style="color:#e94560;margin:0 0 8px">Your Flagday payment failed</h2>
      <p>We could not collect payment for your Flagday plan${params.plan ? ` (${escapeHtml(params.plan)})` : ''}. Please update your payment method to keep your contracts and alerts active.</p>
      <p><a href="${appUrl()}/dashboard/settings" style="background:#1a1a2e;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Update billing</a></p>
      ${DISCLAIMER_FOOTER}
    </div>`;

  if (!resend) {
    console.warn('[flagday] RESEND_API_KEY not set — payment-failed alert skipped:', params.to);
    return { skipped: true as const, id: null as string | null };
  }

  const { data, error } = await resend.emails.send({
    from: fromEmail(),
    to: params.to,
    subject: 'Flagday: your payment failed — please update your billing',
    html,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
  return { skipped: false as const, id: data?.id ?? null };
}
