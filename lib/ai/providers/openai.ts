import OpenAI from 'openai';
import {
  EXTRACTION_PROMPT,
  parseExtraction,
  type AIProvider,
  type ExtractionResult,
} from '@/lib/ai/types';

/**
 * Optional provider — OpenAI GPT-4o-mini. Enable after the first sale by
 * setting AI_PROVIDER=openai (zero code change). PDFs are converted to text
 * with pdf-parse first, then sent as text.
 */
export async function extractContractData(
  input: string | Buffer,
): Promise<ExtractionResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY is not configured. Set AI_PROVIDER=gemini or add an OpenAI key.',
    );
  }

  let text: string;
  if (Buffer.isBuffer(input)) {
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
    const parsed = await pdfParse(input);
    text = parsed.text;
  } else {
    text = input;
  }

  const client = new OpenAI({ apiKey });
  const completion = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You extract contract renewal data and always reply with a single JSON object matching the requested schema. No markdown.',
      },
      { role: 'user', content: `${EXTRACTION_PROMPT}\n\n---\n${text.slice(0, 120_000)}` },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? '{}';
  return parseExtraction(JSON.parse(content));
}

export const openaiProvider: AIProvider = { extractContractData };
