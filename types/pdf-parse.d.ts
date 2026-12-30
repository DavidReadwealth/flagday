declare module 'pdf-parse/lib/pdf-parse.js' {
  export interface PdfParseResult {
    text: string;
    numpages: number;
    numrender: number;
    info: Record<string, unknown>;
    version: string;
  }
  const pdfParse: (data: Buffer | Uint8Array) => Promise<PdfParseResult>;
  export default pdfParse;
}

declare module 'pdf-parse' {
  import type { PdfParseResult } from 'pdf-parse/lib/pdf-parse.js';
  const pdfParse: (data: Buffer | Uint8Array) => Promise<PdfParseResult>;
  export default pdfParse;
}
