'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { PlanKey } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { FoundingMemberBanner } from '@/components/FoundingMemberBanner';

interface PlanDef {
  key: PlanKey;
  name: string;
  price: string;
  cadence: string;
  blurb: string;
  features: string[];
  cta: string;
  highlight?: boolean;
}

const PLANS: PlanDef[] = [
  {
    key: 'free',
    name: 'Free',
    price: '€0',
    cadence: 'forever',
    blurb: 'For trying Flagday on your first contracts.',
    features: ['3 contracts', '10 AI extractions / month', '1 user', 'Email alerts included'],
    cta: 'Start free',
  },
  {
    key: 'founding',
    name: 'Founding Member',
    price: '€69',
    cadence: 'one-time',
    blurb: 'Limited to 30 seats. Launch features frozen forever.',
    features: ['25 contracts', '50 AI extractions / month', '1 user', 'All launch features frozen'],
    cta: 'Claim Founding seat',
    highlight: true,
  },
  {
    key: 'solo',
    name: 'Solo',
    price: '€19',
    cadence: '/month',
    blurb: 'For individuals managing their own subscriptions.',
    features: ['25 contracts', 'Unlimited extractions', '1 user', 'All features'],
    cta: 'Start Solo',
  },
  {
    key: 'team',
    name: 'Team',
    price: '€39',
    cadence: '/month',
    blurb: 'For small teams sharing one contract register.',
    features: ['Unlimited contracts', 'Unlimited extractions', '5 users', 'API access', 'CSV export', 'All features'],
    cta: 'Start Team',
  },
  {
    key: 'agency',
    name: 'Agency',
    price: '€79',
    cadence: '/month',
    blurb: 'For agencies managing contracts across clients.',
    features: ['Unlimited contracts', 'Unlimited users', 'White-label email alerts', 'All features'],
    cta: 'Start Agency',
  },
];

interface Props {
  initialSeatsSold?: number;
  initialSeatsMax?: number;
}

export function PricingTable({ initialSeatsSold = 0, initialSeatsMax = 30 }: Props) {
  const router = useRouter();
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const remaining = Math.max(0, initialSeatsMax - initialSeatsSold);

  const startCheckout = async (plan: PlanDef) => {
    setError(null);
    if (plan.key === 'free') {
      router.push('/auth/signup');
      return;
    }
    setBusyPlan(plan.key);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan.key }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.status === 401) {
        router.push('/auth/signup?next=/pricing');
        return;
      }
      if (!res.ok || !json.url) {
        setError(json.error ?? 'Checkout is unavailable right now.');
        return;
      }
      window.location.href = json.url;
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <div className="space-y-8">
      <FoundingMemberBanner initialSold={initialSeatsSold} initialMax={initialSeatsMax} />

      {error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-5">
        {PLANS.map((plan) => {
          const foundingSoldOut = plan.key === 'founding' && remaining <= 0;
          return (
            <Card
              key={plan.key}
              className={cn(
                'relative flex flex-col',
                plan.highlight && 'border-2 border-[#e94560] shadow-lg',
              )}
            >
              {plan.highlight ? (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#e94560] px-3 py-1 text-xs font-semibold text-white">
                  {foundingSoldOut ? 'Sold out' : `${remaining} of ${initialSeatsMax} left`}
                </span>
              ) : null}
              <CardHeader>
                <h3 className="text-base font-semibold text-[#1a1a2e]">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-[#1a1a2e]">
                  {plan.price}
                  <span className="ml-1 text-sm font-normal text-[#4a4a68]">{plan.cadence}</span>
                </p>
                <p className="mt-1 text-sm text-[#4a4a68]">{plan.blurb}</p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                <ul className="flex-1 space-y-2 text-sm text-[#1a1a2e]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0f9b58]" />
                      {f}
                    </li>
                  ))}
                </ul>
                {foundingSoldOut ? (
                  <Button
                    variant="outline"
                    className="mt-6 w-full"
                    onClick={() => router.push('/auth/signup?intent=founding-waitlist')}
                  >
                    Join the waitlist
                  </Button>
                ) : (
                  <Button
                    variant={plan.highlight ? 'accent' : 'default'}
                    className="mt-6 w-full"
                    disabled={busyPlan === plan.key}
                    onClick={() => startCheckout(plan)}
                  >
                    {busyPlan === plan.key ? <Loader2 className="animate-spin" /> : null}
                    {plan.cta}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-center text-sm text-[#4a4a68]">
        Payments are processed securely by Lemon Squeezy. Monthly plans can be cancelled
        anytime; access continues until the end of the billing period. Founding Member is a
        one-time payment with a 30-seat hard cap.
      </p>
    </div>
  );
}

export default PricingTable;
