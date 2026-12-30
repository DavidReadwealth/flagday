'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { SetupNotice } from '@/components/SetupNotice';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [company, setCompany] = React.useState('');
  const [consent, setConsent] = React.useState(false); // mandatory, unchecked by default
  const [consentError, setConsentError] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const configured = isSupabaseConfigured();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConsentError(false);
    if (!consent) {
      setConsentError(true);
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setError(error.message);
        return;
      }

      // Best effort: create their organisation (profile row is created by the
      // on_auth_user_created trigger in Postgres).
      if (data.user) {
        try {
          const { data: org, error: orgError } = await supabase
            .from('organisations')
            .insert({ owner_id: data.user.id, name: company.trim() || 'My organisation' })
            .select('id')
            .single();
          if (!orgError && org) {
            await supabase
              .from('organisation_members')
              .insert({ org_id: org.id, profile_id: data.user.id, role: 'owner' });
          }
        } catch {
          // Non-fatal — the vault works without an organisation row.
        }
      }

      if (data.session) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setNotice(
          'Account created. Please check your inbox for a confirmation email, then log in.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-up failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Create your free account</CardTitle>
          <p className="text-sm text-[#4a4a68]">
            3 contracts and monthly AI extractions included. No credit card.
          </p>
        </CardHeader>
        <CardContent>
          {!configured ? (
            <SetupNotice />
          ) : (
            <form onSubmit={submit} className="space-y-4" noValidate={false}>
              <div className="space-y-2">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Company / organisation name (optional)</Label>
                <Input
                  id="company"
                  type="text"
                  autoComplete="organization"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme Ltd"
                />
              </div>

              {/* Mandatory informed-consent checkbox — blocks submission until ticked. */}
              <div
                className={
                  consentError
                    ? 'rounded-md border border-red-300 bg-red-50 p-3'
                    : 'rounded-md border border-gray-200 bg-gray-50 p-3'
                }
              >
                <label htmlFor="consent" className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[#1a1a2e]">
                  <input
                    id="consent"
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => {
                      setConsent(e.target.checked);
                      if (e.target.checked) setConsentError(false);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-[#e94560] focus:ring-[#1a1a2e]"
                  />
                  <span>
                    I have read and agree to the{' '}
                    <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-4 hover:text-[#e94560]">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" target="_blank" className="font-semibold underline underline-offset-4 hover:text-[#e94560]">
                      Privacy Policy
                    </Link>
                    . I understand Flagday uses AI for extraction and results are not legal advice.
                  </span>
                </label>
                {consentError ? (
                  <p className="mt-2 text-sm font-medium text-red-700" role="alert">
                    Please tick the box to agree to the Terms of Service and Privacy Policy to continue.
                  </p>
                ) : null}
              </div>

              {error ? (
                <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
                  {notice}
                </p>
              ) : null}

              <Button type="submit" variant="accent" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : null} Create free account
              </Button>
              <p className="text-center text-sm text-[#4a4a68]">
                Already have an account?{' '}
                <Link href="/auth/login" className="font-semibold text-[#e94560] hover:underline">
                  Log in
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
