import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { handleWebhookEvent, verifyWebhookSignature } from '@/lib/lemonsqueezy/webhook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/webhooks/lemonsqueezy
 * Verifies the HMAC signature, then applies plan changes. Founding Member
 * orders atomically claim one of 30 seats; on cap exhaustion the order is
 * refunded via the API and this endpoint returns 409.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Webhook secret not configured.' }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-signature');
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  try {
    const supabase = createServiceClient();
    const result = await handleWebhookEvent(payload as never, supabase);
    if (result.capReached) {
      return NextResponse.json(
        { received: true, capReached: true, reason: result.reason },
        { status: 409 },
      );
    }
    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error('[flagday] webhook handling failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook handling failed.' },
      { status: 500 },
    );
  }
}
