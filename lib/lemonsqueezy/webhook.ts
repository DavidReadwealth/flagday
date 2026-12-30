import { createHmac, timingSafeEqual } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PLAN_LIMITS, type PlanKey } from '@/lib/utils';
import { getVariantIdForPlan, type CheckoutPlan } from '@/lib/lemonsqueezy/checkout';
import { sendPaymentFailedAlert } from '@/lib/resend/alerts';

/** Verify the Lemon Squeezy webhook signature (HMAC-SHA256, timing-safe). */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature) return false;
  const digest = createHmac('sha256', secret).update(rawBody).digest('hex');
  const expected = Buffer.from(digest);
  const received = Buffer.from(signature);
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}

type WebhookPayload = {
  meta?: {
    event_name?: string;
    custom_data?: Record<string, unknown>;
  };
  data?: {
    id?: string;
    type?: string;
    attributes?: Record<string, any>;
    relationships?: Record<string, any>;
  };
};

function variantToPlan(variantId: string | null | undefined): CheckoutPlan | null {
  if (!variantId) return null;
  const plans: CheckoutPlan[] = ['founding', 'solo', 'team', 'agency'];
  for (const plan of plans) {
    if (getVariantIdForPlan(plan) === String(variantId)) return plan;
  }
  return null;
}

function orderVariantId(payload: WebhookPayload): string | null {
  const attrs = payload.data?.attributes ?? {};
  const direct =
    attrs.first_order_item?.variant_id ??
    payload.data?.relationships?.first_order_item?.data?.id ??
    attrs.variant_id;
  return direct ? String(direct) : null;
}

function applyPlan(limits: { contracts: number; extractions: number; seats: number }) {
  return {
    contracts_limit: limits.contracts,
    extractions_limit: limits.extractions,
    seats_limit: limits.seats,
  };
}

async function attemptRefund(orderId: string, apiKey: string): Promise<void> {
  try {
    const res = await fetch(`https://api.lemonsqueezy.com/v1/orders/${orderId}/refunds`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
      },
      body: JSON.stringify({
        data: { type: 'refunds', attributes: { reason: 'Founding Member seats sold out (30-seat hard cap)' } },
      }),
    });
    if (!res.ok) {
      console.error(`[flagday] Founding cap refund attempt failed for order ${orderId}: ${res.status} ${await res.text()}`);
    }
  } catch (err) {
    console.error('[flagday] Founding cap refund attempt errored:', err);
  }
}

export interface WebhookResult {
  handled: boolean;
  capReached?: boolean;
  reason?: string;
}

/**
 * Handle a verified Lemon Squeezy webhook event. `supabase` must be a
 * service-role client (bypasses RLS — plan changes are billing-owned).
 */
export async function handleWebhookEvent(
  payload: WebhookPayload,
  supabase: SupabaseClient,
): Promise<WebhookResult> {
  const eventName = payload.meta?.event_name ?? '';
  const attrs = payload.data?.attributes ?? {};
  const email: string | undefined =
    attrs.user_email || attrs.email || (payload.meta?.custom_data?.email as string | undefined);
  const customerId = attrs.customer_id ? String(attrs.customer_id) : null;
  const subscriptionId = payload.data?.type === 'subscriptions' ? payload.data?.id ?? null : null;

  // ── Founding Member: one-time order, atomic 30-seat cap ──────────────────
  if (eventName === 'order_created') {
    const plan = variantToPlan(orderVariantId(payload));
    if (plan !== 'founding') return { handled: false, reason: 'not a founding order' };
    if (!email) return { handled: false, reason: 'no customer email on order' };

    const { data: claimed, error } = await supabase.rpc('increment_founding_seats');
    if (error) throw new Error(`increment_founding_seats failed: ${error.message}`);

    if (!claimed) {
      // Cap reached — refund via API and signal 409 to the caller.
      const apiKey = process.env.LEMON_SQUEEZY_API_KEY;
      if (apiKey && payload.data?.id) await attemptRefund(payload.data.id, apiKey);
      console.error('[flagday] Founding Member cap reached — order refund attempted for', email);
      return { handled: true, capReached: true, reason: 'founding seats exhausted' };
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        plan: 'founding' as PlanKey,
        ...applyPlan(PLAN_LIMITS.founding),
        ...(customerId ? { ls_customer_id: customerId } : {}),
      })
      .eq('email', email);
    if (updateError) throw new Error(`profiles update failed: ${updateError.message}`);
    return { handled: true };
  }

  // ── Subscriptions ─────────────────────────────────────────────────────────
  if (eventName === 'subscription_created' || eventName === 'subscription_updated') {
    const plan = variantToPlan(attrs.variant_id ? String(attrs.variant_id) : null);
    if (!plan || plan === 'founding' || !email) {
      return { handled: false, reason: 'unknown variant or missing email' };
    }
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        plan: plan as PlanKey,
        ...applyPlan(PLAN_LIMITS[plan]),
        ...(customerId ? { ls_customer_id: customerId } : {}),
        ...(subscriptionId ? { ls_subscription_id: String(subscriptionId) } : {}),
        plan_expires_at: attrs.current_period_end ?? attrs.ends_at ?? null,
      })
      .eq('email', email);
    if (updateError) throw new Error(`profiles update failed: ${updateError.message}`);
    return { handled: true };
  }

  if (eventName === 'subscription_cancelled') {
    if (!email) return { handled: false, reason: 'missing email' };
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        plan: 'free' as PlanKey,
        ...applyPlan(PLAN_LIMITS.free),
        ls_subscription_id: null,
        plan_expires_at: attrs.ends_at ?? null,
      })
      .eq('email', email);
    if (updateError) throw new Error(`profiles update failed: ${updateError.message}`);
    return { handled: true };
  }

  if (eventName === 'subscription_payment_failed') {
    if (email) {
      const plan = variantToPlan(attrs.variant_id ? String(attrs.variant_id) : null);
      await sendPaymentFailedAlert({ to: email, plan });
    }
    return { handled: true };
  }

  return { handled: false, reason: `unhandled event: ${eventName}` };
}
