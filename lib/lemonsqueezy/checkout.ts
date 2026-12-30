import type { PlanKey } from '@/lib/utils';

export type CheckoutPlan = Exclude<PlanKey, 'free'>;

const VARIANT_ENV: Record<CheckoutPlan, string> = {
  founding: 'LEMON_SQUEEZY_VARIANT_FOUNDING',
  solo: 'LEMON_SQUEEZY_VARIANT_SOLO',
  team: 'LEMON_SQUEEZY_VARIANT_TEAM',
  agency: 'LEMON_SQUEEZY_VARIANT_AGENCY',
};

export function getVariantIdForPlan(plan: CheckoutPlan): string | null {
  return process.env[VARIANT_ENV[plan]] || null;
}

export function isCheckoutConfigured(plan: CheckoutPlan): boolean {
  return Boolean(
    process.env.LEMON_SQUEEZY_API_KEY &&
      process.env.LEMON_SQUEEZY_STORE_ID &&
      getVariantIdForPlan(plan),
  );
}

/**
 * Create a Lemon Squeezy checkout session via the REST API
 * (equivalent to the SDK's createCheckout; avoids an SDK version lock-in).
 * Returns the hosted checkout URL to redirect the customer to.
 */
export async function createCheckoutUrl(params: {
  plan: CheckoutPlan;
  userId?: string;
  email?: string;
}): Promise<string> {
  const apiKey = process.env.LEMON_SQUEEZY_API_KEY;
  const storeId = process.env.LEMON_SQUEEZY_STORE_ID;
  const variantId = getVariantIdForPlan(params.plan);

  if (!apiKey || !storeId || !variantId) {
    throw new Error(
      'Lemon Squeezy is not configured. Set LEMON_SQUEEZY_API_KEY, LEMON_SQUEEZY_STORE_ID and the variant ID env vars for this plan.',
    );
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

  const res = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/vnd.api+json',
      'Content-Type': 'application/vnd.api+json',
    },
    body: JSON.stringify({
      data: {
        type: 'checkouts',
        attributes: {
          checkout_data: {
            email: params.email,
            custom: { user_id: params.userId ?? '', plan: params.plan },
          },
          product_options: {
            redirect_url: `${appUrl}/dashboard/settings?checkout=success`,
          },
        },
        relationships: {
          store: { data: { type: 'stores', id: String(storeId) } },
          variant: { data: { type: 'variants', id: String(variantId) } },
        },
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Lemon Squeezy checkout failed (${res.status}): ${body.slice(0, 500)}`);
  }

  const json = (await res.json()) as { data?: { attributes?: { url?: string } } };
  const url = json.data?.attributes?.url;
  if (!url) throw new Error('Lemon Squeezy checkout response contained no URL.');
  return url;
}
