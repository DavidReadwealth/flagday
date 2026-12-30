import Link from 'next/link';
import { BellRing, CalendarClock, FileSearch, ShieldCheck, Upload } from 'lucide-react';
import { AlertBadge } from '@/components/AlertBadge';
import { PricingTable } from '@/components/PricingTable';
import { FoundingMemberBanner } from '@/components/FoundingMemberBanner';
import { Card, CardContent } from '@/components/ui/card';
import { getFoundingSeats } from '@/lib/seats';
import { formatCurrency, formatDate } from '@/lib/utils';

const STEPS = [
  {
    icon: Upload,
    title: '1. Upload your contract',
    text: 'Drop in a PDF — service contracts, SaaS subscriptions, office agreements, supplier deals. The first 15 pages are analysed.',
  },
  {
    icon: FileSearch,
    title: '2. AI extracts the dates',
    text: 'Flagday pulls out the renewal date, the exact notice deadline, the notice period, any auto-renewal clause, vendor and contract value — usually in under 10 seconds.',
  },
  {
    icon: BellRing,
    title: '3. Get alerted in time',
    text: 'Email alerts land 90, 60, 30, 14 and 7 days before the notice deadline — while there is still time to cancel, renegotiate, or walk away.',
  },
];

const STATS = [
  {
    value: '90 / 60 / 30 / 14 / 7',
    label: 'Alert cadence',
    text: 'Five chances to act before a notice deadline closes — not one email the day after you renewed.',
  },
  {
    value: '10 seconds',
    label: 'Upload to extracted',
    text: 'From PDF to renewal date, notice deadline, auto-renewal clause and contract value, without reading 40 pages.',
  },
  {
    value: 'From €0',
    label: 'To get started',
    text: 'Free accounts include 3 contracts and monthly AI extractions. No credit card to analyse your first contract.',
  },
];

const PROBLEM = [
  {
    title: 'Silent auto-renewals',
    text: 'A contract you stopped using renews itself — often at a higher price — because nobody diarised the cancellation window.',
  },
  {
    title: 'Missed notice windows',
    text: 'Many contracts require 60 or 90 days of written notice before renewal. Miss the window by a day and you are locked in for another full term.',
  },
  {
    title: 'No central register',
    text: 'Renewal dates live across email threads, inboxes and one person\u2019s memory. When they leave, the deadlines leave with them.',
  },
];

const FAQS = [
  {
    q: 'What contract types does Flagday support?',
    a: 'Any B2B contract supplied as a PDF (or pasted text): SaaS and software subscriptions, service and maintenance agreements, office and facilities contracts, supplier and vendor agreements, leases and more. Flagday extracts the renewal date, notice period and deadline, auto-renewal clauses, vendor and contract value. It works best on contracts in English and other European languages with machine-readable text.',
  },
  {
    q: 'Is my data secure and GDPR compliant?',
    a: 'Yes. Data is stored in the EU (Supabase, Frankfurt region) with row-level security so only you can see your contracts. Free /analyse PDFs are processed in memory and never stored — only the extracted JSON result is kept, alongside a SHA-256 hash of your IP address (never the raw IP) for rate limiting, and those rows are auto-deleted after 7 days. Account PDFs are auto-deleted after 90 days. See our Privacy Policy for the full GDPR details, including our sub-processors.',
  },
  {
    q: 'How does the AI extraction work?',
    a: 'You upload a PDF; Flagday sends it (or its text) to an AI model — Google Gemini 2.0 Flash by default — with a strict instruction to read the first 15 pages and return structured JSON: renewal date, notice deadline, notice period, auto-renewal clause copied verbatim, vendor and value. Structured output is validated before it reaches your dashboard. AI can make mistakes, so every result carries a disclaimer and you should always verify critical dates in the original document.',
  },
  {
    q: 'What is a Founding Member and why is there a 30-seat cap?',
    a: 'Founding Members pay a one-time €69 (no subscription) and receive 25 contracts, 50 AI extractions per month, and every feature as it exists at launch — frozen permanently, even if prices rise later. The 30-seat cap is enforced atomically in our database: each purchase claims one seat, and when all 30 are gone the button is replaced with a waitlist and late orders are refunded automatically.',
  },
  {
    q: 'Can I cancel my subscription anytime?',
    a: 'Yes. Monthly plans (Solo, Team, Agency) are processed by Lemon Squeezy and can be cancelled anytime from your billing settings; you keep access until the end of the paid period, then your account returns to the free plan limits. Founding Member is a one-time payment (refundable within the first 14 days) and never renews.',
  },
];

export default async function HomePage() {
  const seats = await getFoundingSeats();

  return (
    <div>
      {/* Hero */}
      <section className="bg-[#1a1a2e] text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <p className="text-sm font-semibold uppercase tracking-widest text-[#f5a623]">
            Contract renewal tracker for small B2B teams
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            Never pay for a contract you forgot you signed.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-gray-300">
            Upload a contract PDF and Flagday extracts the renewal date, notice deadline and
            auto-renewal clause in seconds — then emails you 90, 60, 30, 14 and 7 days before
            it is too late to cancel.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/analyse"
              className="inline-flex h-12 items-center rounded-md bg-[#e94560] px-7 text-base font-semibold text-white shadow hover:bg-[#c9354e]"
            >
              Analyse a Contract Free
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-12 items-center rounded-md border border-white/40 px-7 text-base font-semibold text-white hover:bg-white/10"
            >
              See pricing
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-400">
            No sign-up needed for your first analysis. Anonymous PDFs are processed in memory
            and never stored.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="-mt-8 relative z-10">
          <FoundingMemberBanner initialSold={seats.sold} initialMax={seats.max} />
        </div>
      </div>

      {/* Problem */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 className="text-3xl font-bold text-[#1a1a2e]">The silent cost of forgotten renewals</h2>
        <p className="mt-3 max-w-2xl text-[#4a4a68]">
          Most small teams do not lose money on bad contracts. They lose it on contracts nobody
          was watching.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PROBLEM.map((item) => (
            <Card key={item.title}>
              <CardContent className="p-6">
                <h3 className="font-semibold text-[#e94560]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4a4a68]">{item.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {STATS.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-[#1a1a2e] p-6 text-white">
              <p className="text-2xl font-bold text-[#f5a623]">{stat.value}</p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-wide">{stat.label}</p>
              <p className="mt-2 text-sm leading-relaxed text-gray-300">{stat.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <h2 className="text-3xl font-bold text-[#1a1a2e]">How Flagday works</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-50 text-[#e94560]">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 font-semibold text-[#1a1a2e]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4a4a68]">{step.text}</p>
                </div>
              );
            })}
          </div>

          {/* Example result */}
          <div className="mt-14 grid items-center gap-8 rounded-xl bg-[#f8f9fa] p-6 md:grid-cols-[1.4fr_1fr] md:p-8">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-[#4a4a68]">Example extraction</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-semibold text-[#1a1a2e]">Print &amp; facilities services — example</h3>
                <AlertBadge days={24} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
                <div>
                  <dt className="text-[#4a4a68]">Vendor</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">Example Supplier Ltd</dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Value</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">{formatCurrency(18400)}</dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Renews</dt>
                  <dd className="mt-0.5 font-medium text-[#1a1a2e]">{formatDate('2026-03-01')}</dd>
                </div>
                <div>
                  <dt className="text-[#4a4a68]">Notice by</dt>
                  <dd className="mt-0.5 font-medium text-[#e94560]">{formatDate('2025-12-01')}</dd>
                </div>
              </dl>
              <blockquote className="mt-4 border-l-4 border-[#f5a623] pl-4 text-sm italic leading-relaxed text-[#4a4a68]">
                “This agreement shall automatically renew for successive twelve (12) month terms
                unless either party provides written notice at least ninety (90) days prior to
                the renewal date.”
              </blockquote>
            </div>
            <div className="rounded-lg bg-white p-5 shadow-card">
              <p className="flex items-center gap-2 font-semibold text-[#1a1a2e]">
                <CalendarClock className="h-5 w-5 text-[#e94560]" /> Alert scheduled
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#4a4a68]">
                You would be emailed at 90, 60, 30, 14 and 7 days before{' '}
                <strong className="text-[#1a1a2e]">1 Dec 2025</strong> — while cancellation is
                still possible.
              </p>
              <Link href="/analyse" className="mt-4 inline-block text-sm font-semibold text-[#e94560] hover:underline">
                Try it on your own contract →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 className="text-3xl font-bold text-[#1a1a2e]">Simple pricing, no renewal surprises</h2>
        <p className="mt-3 max-w-2xl text-[#4a4a68]">
          Start free. Upgrade when the register grows. The Founding Member deal is a one-time
          payment capped at 30 seats.
        </p>
        <div className="mt-10">
          <PricingTable initialSeatsSold={seats.sold} initialSeatsMax={seats.max} />
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-gray-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-20">
          <h2 className="text-3xl font-bold text-[#1a1a2e]">Frequently asked questions</h2>
          <div className="mt-8 divide-y divide-gray-200">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group py-5">
                <summary className="cursor-pointer list-none font-semibold text-[#1a1a2e] hover:text-[#e94560]">
                  {faq.q}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-[#4a4a68]">{faq.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-[#4a4a68]">
            <ShieldCheck className="h-4 w-4 text-[#0f9b58]" />
            EU-hosted (Frankfurt), GDPR compliant, no tracking cookies. Read our{' '}
            <Link href="/privacy" className="font-medium text-[#1a1a2e] underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-[#1a1a2e]">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
          <h2 className="text-3xl font-bold text-white">Find your next deadline before it finds you</h2>
          <p className="mx-auto mt-3 max-w-xl text-gray-300">
            Analyse one contract free — no account, no stored PDF, no credit card.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/analyse"
              className="inline-flex h-11 items-center rounded-md bg-[#e94560] px-8 text-base font-semibold text-white shadow hover:bg-[#c9354e]"
            >
              Analyse a Contract Free
            </Link>
            <Link
              href="/auth/signup"
              className="inline-flex h-11 items-center rounded-md border border-white/40 px-8 text-base font-semibold text-white hover:bg-white/10"
            >
              Create free account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
