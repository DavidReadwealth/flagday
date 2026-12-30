'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface UploadDropzoneProps {
  /** Called with the API response on success (defaults to redirecting to the contract). */
  onExtracted?: (data: unknown) => void;
}

export function UploadDropzone({ onExtracted }: UploadDropzoneProps) {
  const router = useRouter();
  const [file, setFile] = React.useState<File | null>(null);
  const [text, setText] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    if (f.type !== 'application/pdf') {
      setError('Only PDF files are accepted.');
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      setError('File is larger than the 4MB limit.');
      return;
    }
    setFile(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file && text.trim().length < 50) {
      setError('Upload a PDF or paste at least a paragraph of contract text.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      if (file) form.append('file', file);
      else form.append('text', text);
      if (title.trim()) form.append('title', title.trim());

      const res = await fetch('/api/extract', { method: 'POST', body: form });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        contract?: { id: string };
      };
      if (!res.ok) {
        setError(json.error ?? `Upload failed (${res.status}).`);
        return;
      }
      if (onExtracted) {
        onExtracted(json);
      } else if (json.contract?.id) {
        router.push(`/dashboard/contracts/${json.contract.id}`);
        router.refresh();
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload contract PDF"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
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
          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 py-12 text-center transition-colors',
          dragging ? 'border-[#e94560] bg-red-50' : 'border-gray-300 hover:border-[#1a1a2e]',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        {file ? (
          <>
            <FileText className="h-10 w-10 text-[#e94560]" />
            <p className="mt-3 font-medium text-[#1a1a2e]">{file.name}</p>
            <p className="text-sm text-[#4a4a68]">{(file.size / 1024).toFixed(0)} KB — click to replace</p>
          </>
        ) : (
          <>
            <Upload className="h-10 w-10 text-[#4a4a68]" />
            <p className="mt-3 font-medium text-[#1a1a2e]">Drag a contract PDF here, or click to browse</p>
            <p className="text-sm text-[#4a4a68]">PDF only, up to 4MB. The first 15 pages are analysed.</p>
          </>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="contract-title">Contract name (optional)</Label>
        <Input
          id="contract-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Office cleaning — Acme Ltd"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contract-text">…or paste contract text</Label>
        <textarea
          id="contract-text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.trim()) setFile(null);
          }}
          rows={6}
          placeholder="Paste the contract text here if you do not have the PDF handy…"
          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a2e]"
        />
      </div>

      {error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="accent" size="lg" disabled={busy} className="w-full sm:w-auto">
        {busy ? (
          <>
            <Loader2 className="animate-spin" /> Extracting dates… (usually under 10 seconds)
          </>
        ) : (
          'Extract renewal data'
        )}
      </Button>
      <p className="text-xs text-[#4a4a68]">
        Uploaded PDFs for accounts are auto-deleted after 90 days. AI extraction can make
        mistakes — always verify critical dates against the original document.
      </p>
    </form>
  );
}

export default UploadDropzone;
