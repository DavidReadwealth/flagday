import { GoogleGenerativeAI, type Part } from '@google/generative-ai';
import {
  EXTRACTION_PROMPT,
  parseExtraction,
  stripCodeFences,
  type AIProvider,
  type ExtractionResult,
} from '@/lib/ai/types';

/**
 * Default provider at launch — Google Gemini 2.0 Flash via Google AI Studio.
 * Free tier (1,500 requests/day), no credit card required. PDF buffers are
 * sent directly (multimodal), so no pdf-parse step is needed.
 */
export async function extractContractData(
  input: string | Buffer,
): Promise<ExtractionResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Create one at https://aistudio.google.com (free, no credit card).',
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
    },
  });

  const parts: Part[] = [{ text: EXTRACTION_PROMPT }];
  if (Buffer.isBuffer(input)) {
    parts.push({
      inlineData: {
        data: input.toString('base64'),
        mimeType: 'application/pdf',
      },
    });
  } else {
    parts.push({ text: input.slice(0, 120_000) });
  }

  const result = await model.generateContent(parts);
  const text = result.response.text();
  return parseExtraction(JSON.parse(stripCodeFences(text)));
}

export const geminiProvider: AIProvider = { extractContractData };
