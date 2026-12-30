import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { extractContractData, withTimeout } from '@/lib/ai/extract';
import { currentMonthKey } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 4 * 1024 * 1024;

/**
 * POST /api/extract — authenticated contract upload + AI extraction.
 * FormData: `file` (PDF, optional) and/or `text` (pasted contract text),
 * optional `title`. Enforces plan contract/extraction limits, stores the
 * PDF in the private `contracts` bucket with a 90-day auto-delete date,
 * increments monthly usage, and inserts the contract row.
 */
export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data.' }, { status: 400 });
  }

  const file = form.get('file');
  const text = (form.get('text') as string | null)?.trim() ?? '';
  const title = (form.get('title') as string | null)?.trim() ?? '';
  const hasFile = file instanceof File && file.size > 0;

  if (hasFile) {
    if (file.type && file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Only PDF files are accepted.' },
        { status: 415 },
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'File is larger than the 4MB limit.' },
        { status: 413 },
      );
    }
  }
  if (!hasFile && text.length < 50) {
    return NextResponse.json(
      { error: 'Upload a PDF or paste at least a paragraph of contract text.' },
      { status: 400 },
    );
  }

  // Plan limits (fail closed).
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('contracts_limit, extractions_limit')
    .eq('id', user.id)
    .single();
  if (profileError || !profile) {
    return NextResponse.json(
      { error: 'Profile not found. Please finish sign-up again.' },
      { status: 404 },
    );
  }

  const { count: contractCount } = await supabase
    .from('contracts')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', user.id);
  if ((contractCount ?? 0) >= profile.contracts_limit) {
    return NextResponse.json(
      {
        error: `Contract limit reached (${profile.contracts_limit} on your plan). Upgrade to add more.`,
        code: 'CONTRACT_LIMIT',
        upgradeUrl: '/pricing',
      },
      { status: 403 },
    );
  }

  const monthKey = currentMonthKey();
  const { data: usage } = await supabase
    .from('monthly_extraction_usage')
    .select('count')
    .eq('profile_id', user.id)
    .eq('month_key', monthKey)
    .maybeSingle();
  const usedThisMonth = usage?.count ?? 0;
  if (usedThisMonth >= profile.extractions_limit) {
    return NextResponse.json(
      {
        error: `Monthly extraction limit reached (${profile.extractions_limit}). Upgrade for more extractions.`,
        code: 'EXTRACTION_LIMIT',
        upgradeUrl: '/pricing',
      },
      { status: 403 },
    );
  }

  // Extraction (15-page instruction lives in the provider prompt).
  let extraction;
  let pdfBuffer: Buffer | null = null;
  try {
    if (hasFile) {
      pdfBuffer = Buffer.from(await (file as File).arrayBuffer());
      extraction = await withTimeout(extractContractData(pdfBuffer), 25_000, 'Extraction');
    } else {
      extraction = await withTimeout(extractContractData(text), 25_000, 'Extraction');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed.';
    const timedOut = message.toLowerCase().includes('timed out');
    console.error('[flagday] extraction failed:', message);
    return NextResponse.json(
      { error: timedOut ? 'Extraction timed out. Try a smaller file.' : `Extraction failed: ${message}` },
      { status: timedOut ? 504 : 502 },
    );
  }

  // Store the PDF in the private bucket (best effort) with 90-day deletion.
  let fileUrl: string | null = null;
  let scheduledDeleteAt: string | null = null;
  if (hasFile && pdfBuffer) {
    scheduledDeleteAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    const safeName = ((file as File).name || 'contract.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from('contracts')
      .upload(path, pdfBuffer, { contentType: 'application/pdf', upsert: false });
    if (uploadError) {
      console.error('[flagday] storage upload failed (continuing without file):', uploadError.message);
      fileUrl = null;
      scheduledDeleteAt = null;
    } else {
      fileUrl = path;
    }
  }

  const fallbackName =
    title ||
    [extraction.vendor, extraction.renewal_date].filter(Boolean).join(' — ') ||
    'Untitled contract';

  const { data: contract, error: insertError } = await supabase
    .from('contracts')
    .insert({
      owner_id: user.id,
      name: fallbackName.slice(0, 200),
      vendor: extraction.vendor,
      contract_value: extraction.contract_value,
      currency: extraction.currency || 'EUR',
      renewal_date: extraction.renewal_date,
      notice_deadline: extraction.notice_deadline,
      notice_period_days: extraction.notice_period_days,
      auto_renewal: extraction.auto_renewal,
      auto_renewal_clause: extraction.auto_renewal_clause,
      raw_text: hasFile ? null : text.slice(0, 50_000),
      file_url: fileUrl,
      file_scheduled_delete_at: scheduledDeleteAt,
      status: 'active',
    })
    .select()
    .single();

  if (insertError || !contract) {
    return NextResponse.json(
      { error: `Could not save contract: ${insertError?.message ?? 'unknown error'}` },
      { status: 500 },
    );
  }

  // Increment monthly usage.
  const { error: usageError } = await supabase
    .from('monthly_extraction_usage')
    .upsert(
      { profile_id: user.id, month_key: monthKey, count: usedThisMonth + 1 },
      { onConflict: 'profile_id,month_key' },
    );
  if (usageError) {
    console.error('[flagday] usage increment failed:', usageError.message);
  }

  return NextResponse.json({ contract, extraction }, { status: 201 });
}
