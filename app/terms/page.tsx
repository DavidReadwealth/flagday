import type { Metadata } from 'next';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Flagday Terms of Service — service description, acceptable use, payment terms and limitation of liability.',
};

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-[#1a1a2e]">
        {n}. {title}
      </h2>
      <div className="mt-2 space-y-3 leading-relaxed">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  const contactEmail = process.env.CONTACT_EMAIL || 'hello@flagday.example.com';
  const companyName = process.env.COMPANY_NAME || 'Flagday';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-bold text-[#1a1a2e]">Terms of Service</h1>
      <p className="mt-2 text-sm text-[#4a4a68]">Last updated: {new Date().getFullYear()}</p>
      <p className="mt-4 leading-relaxed text-[#4a4a68]">
        These Terms govern your use of {companyName} (&ldquo;Flagday&rdquo;, &ldquo;the
        Service&rdquo;). By creating an account or using the free analyser, you agree to these
        Terms and to the{' '}
        <a href="/privacy" className="font-medium text-[#1a1a2e] underline-offset-4 hover:underline">
          Privacy Policy
        </a>
        .
      </p>

      <div className="mt-10 space-y-10 text-[#1a1a2e]">
        <Section n={1} title="Service Description">
          <p>
            Flagday is a contract date extraction and reminder tool. You upload a contract
            document (PDF or text); our systems use AI to extract structured data such as
            renewal dates, notice deadlines, notice periods, auto-renewal clauses, vendors and
            contract values, and we send you email reminders before those deadlines.
          </p>
          <p>
            Flagday is <strong>not a law firm</strong> and does not provide legal advice,
            legal review, or any representation about the legal effect of any contract or
            clause. Extraction results are informational only (see Section 2).
          </p>
        </Section>

        <Section n={2} title="Disclaimer">
          <DisclaimerBanner />
          <p>
            You are responsible for verifying every extracted date and clause against the
            original document before acting on it.
          </p>
        </Section>

        <Section n={3} title="Acceptable Use">
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Do not upload contracts containing personal data of third parties (for example
              employees&rsquo; or customers&rsquo; personal details) without a lawful basis and,
              where required, their consent.
            </li>
            <li>Do not use the Service for any illegal purpose.</li>
            <li>
              Do not attempt automated bulk scraping, abuse or circumvention of the free
              /analyse endpoint, its rate limits, or any technical protection measures.
            </li>
            <li>Do not misrepresent your identity or upload documents you have no right to process.</li>
          </ul>
        </Section>

        <Section n={4} title="Payment Terms">
          <p>
            Paid plans are sold and processed by Lemon Squeezy, our merchant-of-record payment
            provider. Flagday never stores your card details.
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Founding Member:</strong> a one-time payment (€69) with a hard cap of 30
              seats. Seats are claimed atomically at purchase; if the cap has been reached, the
              order is refunded automatically. Founding Member includes the features available
              at launch, frozen at that state. No refunds are given after 14 days from purchase.
            </li>
            <li>
              <strong>Monthly plans (Solo, Team, Agency):</strong> billed in advance each month
              and may be cancelled at any time. Cancellation takes effect at the end of the
              current billing period; you retain access until then.
            </li>
            <li>
              Plan limits (contracts, monthly extractions, seats) apply as described on the{' '}
              <a href="/pricing" className="font-medium underline-offset-4 hover:underline">pricing page</a>.
            </li>
          </ul>
        </Section>

        <Section n={5} title="Limitation of Liability">
          <p>
            To the maximum extent permitted by law, Flagday&rsquo;s total liability arising out
            of or in connection with the Service is limited to the amounts you paid to Flagday
            in the three (3) months preceding the event giving rise to the claim.
          </p>
          <p>
            Flagday is not liable for missed deadlines, unwanted auto-renewals, or any financial
            or other losses resulting from reliance on extracted dates, clauses or reminder
            emails, or from failure of email delivery. It is your responsibility to verify
            critical dates with the original document and, where appropriate, a qualified legal
            professional.
          </p>
        </Section>

        <Section n={6} title="Governing Law">
          <p>
            These Terms are governed by the laws of Portugal and the European Union. Any dispute
            will be subject to the jurisdiction of the courts of Lisbon, Portugal, unless
            mandatory EU consumer-protection rules provide otherwise.
          </p>
        </Section>

        <Section n={7} title="Contact">
          <p>
            Questions about these Terms:{' '}
            <a href={`mailto:${contactEmail}`} className="font-medium underline-offset-4 hover:underline">
              {contactEmail}
            </a>
          </p>
        </Section>
      </div>
    </div>
  );
}
