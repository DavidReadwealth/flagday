import type { Metadata } from 'next';
import { PricingTable } from '@/components/PricingTable';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { getFoundingSeats } from '@/lib/seats';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Flagday pricing: Free, Founding Member (€69 one-time, 30 seats), Solo €19/mo, Team €39/mo and Agency €79/mo.',
};

export default async function PricingPage() {
  const seats = await getFoundingSeats();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
      <h1 className="text-4xl font-bold text-[#1a1a2e]">Pricing</h1>
      <p className="mt-3 max-w-2xl text-[#4a4a68]">
        One subscription that pays for itself the first time it stops you renewing a contract
        you no longer need. Start free — upgrade when you outgrow the limits.
      </p>
      <div className="mt-10">
        <PricingTable initialSeatsSold={seats.sold} initialSeatsMax={seats.max} />
      </div>

      <div className="mx-auto mt-12 max-w-3xl space-y-4 text-sm leading-relaxed text-[#4a4a68]">
        <h2 className="text-xl font-semibold text-[#1a1a2e]">Billing notes</h2>
        <p>
          <strong className="text-[#1a1a2e]">Founding Member (€69, one-time):</strong> hard-capped
          at 30 seats, claimed atomically at purchase. Includes 25 contracts and 50 AI
          extractions per month with all launch features frozen. Refundable within 14 days of
          purchase; after that, non-refundable as set out in the Terms of Service.
        </p>
        <p>
          <strong className="text-[#1a1a2e]">Monthly plans:</strong> processed by Lemon Squeezy.
          Cancel anytime — you keep access until the end of the billing period, then the account
          returns to Free limits. Your saved contracts are never deleted when a plan lapses.
        </p>
        <DisclaimerBanner />
      </div>
    </div>
  );
}
