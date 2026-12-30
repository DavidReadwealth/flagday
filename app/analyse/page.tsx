'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ExtractionResult, type ExtractionDisplay } from '@/components/ExtractionResult';
import { cn } from '@/lib/utils';

function getSessionId(): string {
  const KEY = 'flagday_analyse_session_id';
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return `s-${Date.now()}`;
  }
}

export default function AnalysePage() {
  const [file, setFile] = React.useState<File | null>(null);
  const [text, setText] = React.useState('');
  const [website, setWebsite] = React.useState(''); // honeypot — humans never see/fill this
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [upgradeCta, setUpgradeCta] = React.useState(false);
  const [result, setResult] = React.useState<ExtractionDisplay | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setUpgradeCta(false);
    if (f.type !== 'application/pdf') {
      setError('Only PDF files are accepted for free analysis.');
      return;
    }
    if (f.size < 5 * 1024) {
      setError('That file is under 5KB — it does not look like a contract PDF.');
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      setError('File exceeds the 4MB free-analysis limit.');
      return;
    }
    setFile(f);
    setText('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUpgradeCta(false);
    setResult(null);
    if (!file && text.trim().length < 50) {
      setError('Upload a PDF or paste at least a paragraph of contract text.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      if (file) form.append('file', file);
      else form.append('text', text);
      form.append('website', website); // honeypot field
      form.append('session_id', getSessionId());

      const res = await fetch('/api/analyse', { method: 'POST', body: form });
      const json = (await res.json().catch(() => ({}))) as ExtractionDisplay & {
        error?: string;
        upgradeUrl?: string;
      };
      if (res.status === 429) {
        setError(json.error ?? 'Free limit reached. Sign up for a free account to analyse more contracts.');
        setUpgradeCta(true);
        return;
      }
      if (!res.ok) {
        setError(json.error ?? `Analysis failed (${res.status}).`);
        return;
      }
      setResult(json);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-[#e94560]">Free contract analyser</p>
      <h1 className="mt-2 text-4xl font-bold text-[#1a1a2e]">Analyse a contract, free</h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-[#4a4a68]">
        Upload a PDF (5KB–4MB) or paste contract text. We extract the renewal date, notice
        deadline, auto-renewal clause, vendor and value from the first 15 pages.
      </p>
      <p className="mt-3 flex items-start gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-[#14532d]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Privacy first:</strong> anonymous PDFs are processed in memory only and are
          never stored. Only the extracted result is kept (auto-deleted after 7 days), with a
          hashed — never raw — IP address for rate limiting.
        </span>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        {/* Honeypot: hidden with CSS display:none (NOT type="hidden" — bots skip those).
            Humans never see or fill this field; bots that fill every field get a fake 200. */}
        <div style={{ display: 'none' }} aria-hidden="true">
          <label>
            Website
            <input
              name="website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-label="Upload contract PDF for free analysis"
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 py-10 text-center transition-colors',
            dragging ? 'border-[#e94560] bg-red-50' : 'border-gray-300 hover:border-[#1a1a2e]',
          )}
        >
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          {file ? (
            <>
              <FileText className="h-9 w-9 text-[#e94560]" />
              <p className="mt-2 font-medium text-[#1a1a2e]">{file.name}</p>
              <p className="text-sm text-[#4a4a68]">{(file.size / 1024).toFixed(0)} KB — click to replace</p>
            </>
          ) : (
            <>
              <Upload className="h-9 w-9 text-[#4a4a68]" />
              <p className="mt-2 font-medium text-[#1a1a2e]">Drop a contract PDF here, or click to browse</p>
              <p className="text-sm text-[#4a4a68]">PDF only · 5KB–4MB · first 15 pages analysed</p>
            </>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="analyse-text">…or paste contract text</Label>
          <textarea
            id="analyse-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.trim()) setFile(null);
            }}
            rows={7}
            placeholder="Paste the renewal / termination clauses here…"
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a2e]"
          />
        </div>

        {error ? (
          <div className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
            <p>{error}</p>
            {upgradeCta ? (
              <Link href="/auth/signup" className="mt-1 inline-block font-semibold underline underline-offset-4">
                Create a free Flagday account →
              </Link>
            ) : null}
          </div>
        ) : null}

        <Button type="submit" variant="accent" size="lg" disabled={busy} className="w-full sm:w-auto">
          {busy ? (
            <>
              <Loader2 className="animate-spin" /> Analysing… (first 15 pages)
            </>
          ) : (
            'Analyse contract (free)'
          )}
        </Button>
        <p className="text-xs text-[#4a4a68]">
          Free analyses are limited to 3 per day per connection. AI extraction can make
          mistakes — verify critical dates against the original document.
        </p>
      </form>

      {result ? (
        <div className="mt-10 space-y-6">
          <ExtractionResult result={result} />
          <Card className="border-2 border-[#1a1a2e]">
            <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-[#1a1a2e]">Track this deadline automatically</h2>
                <p className="mt-1 text-sm text-[#4a4a68]">
                  Create a free account to save contracts and get alerts 90/60/30/14/7 days
                  before every notice deadline.
                </p>
              </div>
              <Link
                href="/auth/signup"
                className="inline-flex h-10 shrink-0 items-center rounded-md bg-[#e94560] px-5 text-sm font-semibold text-white hover:bg-[#c9354e]"
              >
                Sign up free
              </Link>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
