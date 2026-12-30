import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Flagday Privacy Policy — GDPR Article 13 information: data collected, retention, legal bases, sub-processors and your rights.',
};

const SUBPROCESSORS = [
  {
    name: 'Supabase Inc.',
    purpose: 'Database, authentication and file storage — EU region (Frankfurt)',
    url: 'https://supabase.com',
  },
  {
    name: 'Resend Inc.',
    purpose: 'Transactional email delivery (deadline alerts and digests)',
    url: 'https://resend.com',
  },
  {
    name: 'Lemon Squeezy',
    purpose: 'Payment processing (merchant of record) — card data is handled entirely by Lemon Squeezy',
    url: 'https://lemonsqueezy.com',
  },
  {
    name: 'Google LLC',
    purpose:
      'AI extraction via the Gemini API. Google does not use API data for model training under its API Terms.',
    url: 'https://ai.google.dev',
  },
  {
    name: 'Vercel Inc.',
    purpose: 'Application hosting and delivery (EU region, fra1)',
    url: 'https://vercel.com',
  },
];

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-[#1a1a2e]">
        {n}. {title}
      </h2>
      <div className="mt-2 space-y-3 leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const contactEmail = process.env.CONTACT_EMAIL || 'hello@flagday.example.com';
  const companyName = process.env.COMPANY_NAME || 'Flagday';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-bold text-[#1a1a2e]">Privacy Policy</h1>
      <p className="mt-2 text-sm text-[#4a4a68]">
        GDPR Article 13 information · Last updated: {new Date().getFullYear()}
      </p>

      <div className="mt-10 space-y-10 text-[#1a1a2e]">
        <Section n={1} title="Data Controller">
          <p>
            The data controller is <strong>{companyName}</strong>. For any privacy question or
            to exercise your rights, contact:{' '}
            <a href={`mailto:${contactEmail}`} className="font-medium underline-offset-4 hover:underline">
              {contactEmail}
            </a>
            .
          </p>
        </Section>

        <Section n={2} title="Data Collected">
          <ul>
            <li>
              <strong>Email address</strong> — when you create an account, and to send deadline
              alerts.
            </li>
            <li>
              <strong>Contract metadata and AI-extracted JSON</strong> — for authenticated users:
              contract name, vendor, value, renewal and notice dates, the auto-renewal clause,
              and the extracted text of that data, plus the uploaded PDF file itself (stored in
              a private storage bucket) so you can review it later.
            </li>
            <li>
              <strong>IP address hash</strong> — for the anonymous free analyser, your IP address
              is hashed with SHA-256 and only the hash is stored (for rate limiting). The raw IP
              address is never stored.
            </li>
            <li>
              <strong>Payment data</strong> — handled entirely by Lemon Squeezy, our payment
              processor. Flagday never receives or stores card numbers; we only store the
              resulting plan, customer/subscription identifiers and limits.
            </li>
            <li>
              <strong>Alert history</strong> — which deadline alerts were sent to your email and
              when.
            </li>
          </ul>
        </Section>

        <Section n={3} title="What Is NOT Collected">
          <ul>
            <li>
              <strong>
                Raw PDF files of anonymous /analyse users are processed in memory only and are
                never written to disk or Supabase Storage.
              </strong>{' '}
              For anonymous analyses we store only the extracted JSON result and the IP hash —
              never the PDF bytes, the filename, your identity, or the raw contract text.
            </li>
            <li>No tracking cookies, no advertising identifiers, no analytics tracking (see the Cookie Policy).</li>
          </ul>
        </Section>

        <Section n={4} title="Retention">
          <ul>
            <li>
              <strong>Authenticated user PDFs:</strong> automatically deleted after 90 days from
              upload (an automated monthly cleanup job removes the file and clears the reference).
            </li>
            <li>
              <strong>public_analyses rows</strong> (free analyser results + IP hash): automatically
              deleted after 7 days.
            </li>
            <li>
              <strong>Account data:</strong> deleted within 30 days of an account deletion request,
              except records we must keep by law (e.g. billing identifiers required for tax).
            </li>
            <li>Contract metadata you save remains until you delete the contract or your account.</li>
          </ul>
        </Section>

        <Section n={5} title="Legal Basis (GDPR Article 6)">
          <ul>
            <li>
              <strong>Paying users:</strong> performance of a contract — Article 6(1)(b). We
              process your account, contracts and alerts to provide the service you subscribed to.
            </li>
            <li>
              <strong>Free tool (anonymous) users:</strong> legitimate interests — Article 6(1)(f).
              Providing the free analyser while preventing abuse (IP-hash rate limiting) is our
              legitimate interest, balanced against your rights by minimising what we store.
            </li>
            <li>
              <strong>Free accounts:</strong> steps prior to entering a contract / legitimate
              interest in operating the free tier, as applicable.
            </li>
          </ul>
        </Section>

        <Section n={6} title="Sub-processors">
          <p>We use the following sub-processors, each bound by a data processing agreement:</p>
          <ul>
            {SUBPROCESSORS.map((sp) => (
              <li key={sp.name}>
                <a
                  href={sp.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {sp.name}
                </a>{' '}
                — {sp.purpose}.
              </li>
            ))}
          </ul>
          <p>
            AI extraction is performed by Google Gemini. Under Google&rsquo;s Gemini API Terms,
            data sent via the API is not used to train Google&rsquo;s models. We recommend not
            uploading documents containing special-category personal data.
          </p>
        </Section>

        <Section n={7} title="Your Rights">
          <p>
            Under the GDPR you have the right to access, rectification, erasure, portability of
            your data, and to object to or restrict processing. Contact{' '}
            <a href={`mailto:${contactEmail}`} className="font-medium underline-offset-4 hover:underline">
              {contactEmail}
            </a>{' '}
            and we will respond within 30 days. You also have the right to lodge a complaint with
            your supervisory authority — in Portugal, the CNPD (Comissão Nacional de Proteção de
            Dados).
          </p>
        </Section>

        <Section n={8} title="Cookies">
          <p>
            Flagday uses <strong>no tracking cookies</strong>. The only cookie we set is a strictly
            necessary session cookie (Supabase authentication), required for account login to
            function. No consent banner is required for strictly necessary cookies under the EU
            ePrivacy Directive. See the{' '}
            <a href="/cookie-policy" className="font-medium underline-offset-4 hover:underline">
              Cookie Policy
            </a>{' '}
            for details.
          </p>
        </Section>
      </div>
    </div>
  );
}
