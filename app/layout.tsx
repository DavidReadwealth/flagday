import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import { Flag } from 'lucide-react';
import './globals.css';
import { NavBar } from '@/components/NavBar';
import { ToastProvider } from '@/components/ui/toast';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: 'Flagday — Never pay for a contract you forgot you signed',
    template: '%s | Flagday',
  },
  description:
    'AI-powered contract renewal tracking. Upload a PDF and Flagday extracts renewal dates, notice deadlines and auto-renewal clauses — then alerts you 90/60/30/14/7 days before it is too late to cancel.',
  openGraph: {
    title: 'Flagday — Never pay for a contract you forgot you signed',
    description:
      'Upload a contract PDF. Get the renewal date, notice deadline and auto-renewal clause in seconds — plus email alerts before every deadline.',
    url: appUrl,
    siteName: 'Flagday',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Flagday pricing and product overview' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Flagday — contract renewal alerts',
    description: 'Never pay for a contract you forgot you signed.',
    images: ['/og.png'],
  },
};

const FOOTER_LINKS = [
  { href: '/analyse', label: 'Free analyser' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/cookie-policy', label: 'Cookie Policy' },
  { href: '/auth/login', label: 'Log in' },
  { href: '/auth/signup', label: 'Sign up' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const contactEmail = process.env.CONTACT_EMAIL || 'hello@flagday.example.com';

  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans">
        <ToastProvider>
          <NavBar />
          <main>{children}</main>
          <footer className="border-t border-gray-200 bg-white">
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div>
                  <Link href="/" className="flex items-center gap-2 font-bold text-[#1a1a2e]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#e94560] text-white">
                      <Flag className="h-4 w-4" />
                    </span>
                    Flagday
                  </Link>
                  <p className="mt-3 max-w-sm text-sm text-[#4a4a68]">
                    Never pay for a contract you forgot you signed. AI extraction of renewal
                    dates and notice deadlines, with alerts before it is too late.
                  </p>
                  <p className="mt-2 text-sm text-[#4a4a68]">
                    Contact:{' '}
                    <a href={`mailto:${contactEmail}`} className="font-medium text-[#1a1a2e] underline-offset-4 hover:underline">
                      {contactEmail}
                    </a>
                  </p>
                </div>
                <nav className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm" aria-label="Footer">
                  {FOOTER_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="text-[#4a4a68] transition-colors hover:text-[#e94560]"
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
              <p className="mt-8 border-t border-gray-100 pt-4 text-xs leading-relaxed text-gray-400">
                Flagday is an informational extraction and reminder tool, not a law firm and
                not legal advice. Always verify critical dates with the original document.
              </p>
            </div>
          </footer>
        </ToastProvider>
      </body>
    </html>
  );
}
