import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createCheckoutUrl, isCheckoutConfigured, type CheckoutPlan } from '@/lib/lemonsqueezy/checkout';
import { isPlanKey } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/checkout { plan } → { url } Lemon Squeezy hosted checkout. */
export async function POST(request: NextRequest) {
  let plan: string | undefined;
  try {
    const body = (await request.json()) as { plan?: string };
    plan = body.plan;
  } catch {
    return NextResponse.json({ error: 'Expected JSON { plan }.' }, { status: 400 });
  }

  if (!plan || !isPlanKey(plan) || plan === 'free') {
    return NextResponse.json(
      { error: 'Invalid plan. Choose founding, solo, team or agency.' },
      { status: 400 },
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const checkoutPlan = plan as CheckoutPlan;
  if (!isCheckoutConfigured(checkoutPlan)) {
    return NextResponse.json(
      { error: 'Checkout is not configured yet. Please try again later.' },
      { status: 503 },
    );
  }

  try {
    const url = await createCheckoutUrl({ plan: checkoutPlan, userId: user.id, email: user.email });
    return NextResponse.json({ url });
  } catch (err) {
    console.error('[flagday] checkout creation failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not create checkout.' },
      { status: 502 },
    );
  }
}
