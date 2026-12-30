import { createHash } from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient, isServiceRoleConfigured } from '@/lib/supabase/server';
import { extractContractData, withTimeout } from '@/lib/ai/extract';
import type { ExtractionResult } from '@/lib/ai/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIN_FILE_BYTES = 5 * 1024; // 5KB
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4MB
const AI_TIMEOUT_MS = 15_000;

/**
 * POST /api/analyse — free, unauthenticated contract analysis.
 *
 * Abuse protection, enforced in order (first failure wins):
 *   1. Honeypot field `website` filled → fake 200, no AI, no logging
 *   2. File validation (PDF only, 5KB–4MB)
 *   3. IP rate limit: SHA-256(ip) ≥ 3 analyses / 24h → 429
 *   4. 15-second AI timeout → 504 (nothing saved)
 *   5. Prompt instructs the model to use the first 15 pages only
 *
 * GDPR: only { session_id, ip_hash, result } is persisted — never the raw
 * PDF, filename, identity or raw contract text.
 */
export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') ?? '';

  let website = '';
  let text = '';
  let sessionId = '';
  let file: File | null = null;

  if (contentType.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Invalid form submission.' }, { status: 400 });
    }
    website = String(form.get('website') ?? '');
    text = String(form.get('text') ?? '').trim();
    sessionId = String(form.get('session_id') ?? '');
    const f = form.get('file');
    if (f instanceof File && f.size > 0) file = f;
  } else {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      website = String(body.website ?? '');
      text = String(body.text ?? '').trim();
      sessionId = String(body.session_id ?? '');
    } catch {
      return NextResponse.json({ error: 'Expected a PDF upload or JSON body.' }, { status: 400 });
    }
  }

  // ── CHECK 1: honeypot (silently trap bots with a fake success) ──────────
  if (website.trim().length > 0) {
    const fake: ExtractionResult & { watermark: true } = {
      renewal_date: null,
      notice_deadline: null,
      notice_period_days: null,
      auto_renewal: false,
      auto_renewal_clause: null,
      vendor: null,
      contract_value: null,
      currency: null,
      confidence: 'low',
      watermark: true,
    };
    return NextResponse.json(fake, { status: 200 });
  }

  // ── CHECK 2: file validation (before reading file content) ──────────────
  if (file) {
    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Only PDF files are accepted for free analysis.' },
        { status: 415 },
      );
    }
    if (file.size < MIN_FILE_BYTES) {
      return NextResponse.json(
        { error: 'That file is too small to be a contract PDF (minimum 5KB).' },
        { status: 400 },
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'File exceeds the 4MB free-analysis limit.' },
        { status: 413 },
      );
    }
  } else if (text.length < 50) {
    return NextResponse.json(
      { error: 'Upload a PDF (5KB–4MB) or paste at least a paragraph of contract text.' },
      { status: 400 },
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: 'Free analysis is not configured yet. Please create a free account instead.' },
      { status: 503 },
    );
  }

  // ── CHECK 3: IP rate limit via Supabase (one indexed query) ─────────────
  const ip =
    (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    'unknown';
  const ipHash = createHash('sha256').update(ip).digest('hex');
  if (!sessionId) sessionId = `ip-${ipHash.slice(0, 16)}`;

  const supabase = createServiceClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from('public_analyses')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', since);

  if (countError) {
    console.error('[flagday] analyse rate-limit query failed:', countError.message);
    return NextResponse.json(
      { error: 'Analysis service unavailable. Please try again shortly.' },
      { status: 503 },
    );
  }

  if ((count ?? 0) >= 3) {
    return NextResponse.json(
      {
        error: 'Free limit reached. Sign up for a free account to analyse more contracts.',
        upgradeUrl: '/auth/signup',
        cta: 'Create a free account',
      },
      { status: 429 },
    );
  }

  // ── CHECK 4: 15-second AI timeout (CHECK 5 — first-15-pages — is in the
  // provider prompt). The PDF buffer is processed in memory only. ─────────
  let extraction: ExtractionResult;
  try {
    const input: string | Buffer = file
      ? Buffer.from(await file.arrayBuffer())
      : text;
    extraction = await withTimeout(extractContractData(input), AI_TIMEOUT_MS, 'Analysis');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Analysis failed.';
    if (message.toLowerCase().includes('timed out')) {
      console.error('[flagday] analyse timed out:', message);
      return NextResponse.json(
        { error: 'Analysis timed out after 15 seconds. Try a smaller document.' },
        { status: 504 },
      );
    }
    console.error('[flagday] analyse extraction failed:', message);
    return NextResponse.json(
      { error: `Analysis failed: ${message}` },
      { status: 502 },
    );
  }

  const result = { ...extraction, watermark: true as const };

  // Persist ONLY { session_id, ip_hash, result } — never PDF/text/identity.
  const { error: saveError } = await supabase.from('public_analyses').insert({
    session_id: sessionId.slice(0, 200),
    ip_hash: ipHash,
    result,
  });
  if (saveError) {
    console.error('[flagday] failed to save public analysis:', saveError.message);
  }

  return NextResponse.json(result, { status: 200 });
}
