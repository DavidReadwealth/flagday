import { UploadDropzone } from '@/components/UploadDropzone';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';

export const dynamic = 'force-dynamic';

export default function UploadPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-[#1a1a2e]">Upload a contract</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#4a4a68]">
          Drop a PDF (up to 4MB) or paste its text. AI extraction reads the first 15 pages and
          usually finishes in under 10 seconds. Your PDF is stored privately and automatically
          deleted after 90 days.
        </p>
      </div>
      <UploadDropzone />
      <DisclaimerBanner />
    </div>
  );
}
