'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

const ToastContext = React.createContext<{
  toast: (t: Omit<ToastItem, 'id'>) => void;
}>({ toast: () => {} });

export const useToast = () => React.useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const toast = React.useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { ...t, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'flex items-start justify-between gap-3 rounded-lg border bg-white p-4 shadow-lg',
              t.variant === 'destructive' ? 'border-red-200' : 'border-gray-200',
            )}
            role="status"
          >
            <div>
              <p className={cn('text-sm font-semibold', t.variant === 'destructive' ? 'text-red-700' : 'text-[#1a1a2e]')}>
                {t.title}
              </p>
              {t.description ? <p className="mt-0.5 text-sm text-[#4a4a68]">{t.description}</p> : null}
            </div>
            <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-gray-400 hover:text-[#1a1a2e]">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
