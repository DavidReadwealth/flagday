import { z } from 'zod';

export interface ExtractionResult {
  renewal_date: string | null; // ISO date YYYY-MM-DD
  notice_deadline: string | null; // ISO date YYYY-MM-DD
  notice_period_days: number | null;
  auto_renewal: boolean;
  auto_renewal_clause: string | null; // exact clause text from the document
  vendor: string | null;
  contract_value: number | null;
  currency: string | null;
  confidence: 'high' | 'medium' | 'low';
}

export interface AIProvider {
  extractContractData(input: string | Buffer): Promise<ExtractionResult>;
}

export type AIProviderName = 'gemini' | 'openai';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .catch(null);

export const extractionResultSchema = z.object({
  renewal_date: isoDate.default(null),
  notice_deadline: isoDate.default(null),
  notice_period_days: z.number().int().positive().nullable().catch(null).default(null),
  auto_renewal: z.boolean().catch(false).default(false),
  auto_renewal_clause: z.string().nullable().catch(null).default(null),
  vendor: z.string().nullable().catch(null).default(null),
  contract_value: z.number().nullable().catch(null).default(null),
  currency: z.string().nullable().catch(null).default(null),
  confidence: z.enum(['high', 'medium', 'low']).catch('low').default('low'),
});

/** Validate/normalise whatever JSON a provider returned. */
export function parseExtraction(raw: unknown): ExtractionResult {
  return extractionResultSchema.parse(raw);
}

export const EXTRACTION_PROMPT = `You extract contract renewal data from a document.

Focus on the first 15 pages only. If the document exceeds 15 pages, extract from the first 15 pages.

Return ONLY a JSON object (no markdown, no commentary) with exactly these fields:
{
  "renewal_date": "YYYY-MM-DD or null",
  "notice_deadline": "YYYY-MM-DD or null — the last date by which notice to cancel/non-renew must be given",
  "notice_period_days": "integer number of days of notice required, or null",
  "auto_renewal": true/false,
  "auto_renewal_clause": "the exact auto-renewal clause text copied verbatim from the document, or null",
  "vendor": "the other contracting party / supplier name, or null",
  "contract_value": "the total contract value as a number (no currency symbol, no thousands separators), or null",
  "currency": "ISO 4217 code such as EUR, GBP, USD, or null",
  "confidence": "high if all key dates are explicit, medium if inferred, low if uncertain"
}

Rules:
- Dates must be ISO format YYYY-MM-DD, or null if not stated. Never guess a date that is not in the document.
- If the document states a notice period (e.g. "90 days' written notice before the renewal date") but no explicit notice deadline date, compute notice_deadline = renewal_date minus notice_period_days.
- Copy the auto-renewal clause exactly; do not paraphrase it.`;

export function stripCodeFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
}
