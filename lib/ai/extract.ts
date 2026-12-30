import { geminiProvider } from '@/lib/ai/providers/gemini';
import { openaiProvider } from '@/lib/ai/providers/openai';
import type { AIProviderName, ExtractionResult } from '@/lib/ai/types';

export type { ExtractionResult, AIProviderName } from '@/lib/ai/types';
export { geminiProvider, openaiProvider };

/**
 * Single extraction entry point for the whole app.
 *
 * Routes by process.env.AI_PROVIDER:
 *   'gemini' (default) → gemini-2.0-flash, free, no credit card
 *   'openai'           → gpt-4o-mini, pay-per-use (~$0.0015/contract)
 *
 * If the selected provider's API key is not configured yet (e.g. local
 * preview before keys are added), falls back to a deterministic regex
 * heuristic so the UI can still be exercised end-to-end. Results from the
 * fallback are always confidence:'low'. Set the relevant *_API_KEY in
 * production — the fallback never runs when a key is present.
 */
export function getAIProviderName(): AIProviderName {
  const value = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  return value === 'openai' ? 'openai' : 'gemini';
}

export async function extractContractData(
  input: string | Buffer,
): Promise<ExtractionResult> {
  const provider = getAIProviderName();

  if (provider === 'openai') {
    if (!process.env.OPENAI_API_KEY) {
      console.warn('[flagday] OPENAI_API_KEY not set — using heuristic fallback extractor.');
      return heuristicExtract(input);
    }
    return openaiProvider.extractContractData(input);
  }

  if (!process.env.GEMINI_API_KEY) {
    console.warn('[flagday] GEMINI_API_KEY not set — using heuristic fallback extractor. Get a free key at https://aistudio.google.com');
    return heuristicExtract(input);
  }
  return geminiProvider.extractContractData(input);
}

/** Reject if `promise` has not settled within `ms` (used for the 15s analyse timeout). */
export function withTimeout<T>(promise: Promise<T>, ms: number, label = 'AI extraction'): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

async function inputToText(input: string | Buffer): Promise<string> {
  if (!Buffer.isBuffer(input)) return input;
  try {
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
    const parsed = await pdfParse(input);
    return parsed.text;
  } catch {
    return input.toString('utf8');
  }
}

/**
 * Deterministic regex fallback (no API key configured). Extracts ISO and
 * common European dates, a notice period, currency amounts and an
 * auto-renewal mention. Deliberately conservative: null over guesses.
 */
export async function heuristicExtract(input: string | Buffer): Promise<ExtractionResult> {
  const text = await inputToText(input);
  const head = text.slice(0, 120_000);

  const isoDates = [...head.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)].map((m) => m[0]);
  const euDates = [...head.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g)].map(
    (m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`,
  );
  const longDates = [...head.matchAll(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi)].map(
    (m) => {
      const months: Record<string, string> = {
        january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
        july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
      };
      return `${m[3]}-${months[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`;
    },
  );
  const allDates = [...new Set([...isoDates, ...euDates, ...longDates])].sort();

  const renewalDate = allDates.length > 0 ? allDates[allDates.length - 1] : null;

  const noticeMatch = head.match(/(\d+)\s*(days?|months?)\s+(?:of\s+)?(?:written\s+)?notice/i);
  let noticePeriodDays: number | null = null;
  if (noticeMatch) {
    const n = parseInt(noticeMatch[1], 10);
    noticePeriodDays =
      noticeMatch[2].toLowerCase().startsWith('month') ? n * 30 : n;
  }

  let noticeDeadline: string | null = null;
  if (renewalDate && noticePeriodDays) {
    const d = new Date(`${renewalDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - noticePeriodDays);
    noticeDeadline = d.toISOString().slice(0, 10);
  } else if (allDates.length > 1) {
    noticeDeadline = allDates[0];
  }

  const amountMatch = head.match(/(€|\$|£|EUR|USD|GBP)\s*([\d][\d.,\s]*\d(?:\.\d{2})?)/i);
  let contractValue: number | null = null;
  let currency: string | null = null;
  if (amountMatch) {
    const sym = amountMatch[1].toUpperCase();
    currency = sym === '€' ? 'EUR' : sym === '$' ? 'USD' : sym === '£' ? 'GBP' : sym;
    const raw = amountMatch[2].replace(/\s/g, '').replace(/,/g, '');
    const val = Number(raw.includes('.') && raw.split('.').pop()?.length === 2 ? raw : raw.replace(/\./g, ''));
    if (!Number.isNaN(val) && val > 0) contractValue = val;
  }

  const clauseMatch = head.match(/[^.]*auto(?:matic)?\s*renew[^.]*\./i);
  const autoRenewal = Boolean(clauseMatch);

  const vendorMatch =
    head.match(/(?:vendor|supplier|provider|service provider|counterparty)\s*[:\-]\s*([A-Z][A-Za-z0-9&.,'’\- ]{2,80})/i) ??
    head.match(/between\s+([A-Z][A-Za-z0-9&.,'’\- ]{2,80}?)\s+and\s/i);

  return {
    renewal_date: renewalDate,
    notice_deadline: noticeDeadline,
    notice_period_days: noticePeriodDays,
    auto_renewal: autoRenewal,
    auto_renewal_clause: clauseMatch ? clauseMatch[0].trim() : null,
    vendor: vendorMatch ? vendorMatch[1].trim().replace(/\s+/g, ' ') : null,
    contract_value: contractValue,
    currency: currency ?? 'EUR',
    confidence: 'low',
  };
}
