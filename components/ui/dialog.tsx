'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

/** Minimal controlled dialog (shadcn-style API) with overlay + close button. */
export function Dialog({ open, onOpenChange, title, description, children, className }: DialogProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        aria-label="Close dialog"
        className="absolute inset-0 bg-[#1a1a2e]/60"
        onClick={() => onOpenChange(false)}
      />
      <div
        className={cn(
          'relative w-full max-w-lg rounded-xl bg-white p-6 shadow-xl',
          className,
        )}
      >
        <button
          aria-label="Close"
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-[#1a1a2e]"
        >
          <X className="h-4 w-4" />
        </button>
        {title ? <h2 className="text-lg font-semibold text-[#1a1a2e]">{title}</h2> : null}
        {description ? <p className="mt-1 text-sm text-[#4a4a68]">{description}</p> : null}
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
