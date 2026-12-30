import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description: 'Flagday Cookie Policy — zero tracking cookies; one strictly necessary authentication session cookie.',
};

export default function CookiePolicyPage() {
  const contactEmail = process.env.CONTACT_EMAIL || 'hello@flagday.example.com';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-bold text-[#1a1a2e]">Cookie Policy</h1>
      <p className="mt-2 text-sm text-[#4a4a68]">Last updated: {new Date().getFullYear()}</p>

      <div className="mt-10 space-y-6 leading-relaxed text-[#1a1a2e]">
        <p className="text-lg">
          Flagday uses <strong>zero tracking or advertising cookies</strong>.
        </p>
        <p>
          One strictly necessary cookie is used: the <strong>Supabase authentication session
          cookie</strong>, which is required for account login to function (it keeps you signed
          in securely). Without it, the dashboard could not operate.
        </p>
        <ul className="list-disc space-y-2 pl-6">
          <li>No analytics cookies.</li>
          <li>No advertising or marketing cookies.</li>
          <li>No third-party cookies.</li>
          <li>No fingerprinting or cross-site tracking.</li>
        </ul>
        <p>
          No cookie consent banner is displayed because strictly necessary cookies are exempt
          from consent under the EU ePrivacy Directive.
        </p>
        <p>
          Questions? Contact{' '}
          <a href={`mailto:${contactEmail}`} className="font-medium underline-offset-4 hover:underline">
            {contactEmail}
          </a>
          . See also our{' '}
          <a href="/privacy" className="font-medium underline-offset-4 hover:underline">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
