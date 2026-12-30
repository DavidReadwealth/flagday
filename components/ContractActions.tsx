'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

interface Props {
  contractId: string;
  status: string | null;
}

/** Mark cancelled / reactivate / delete actions for a contract. */
export function ContractActions({ contractId, status }: Props) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  const run = async (fn: () => Promise<{ error: { message: string } | null }>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      const { error } = await fn();
      if (error) {
        setError(error.message);
        return;
      }
      if (after) after();
      else router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (next: 'cancelled' | 'active') =>
    run(async () => {
      const { error } = await createClient()
        .from('contracts')
        .update({ status: next })
        .eq('id', contractId);
      return { error };
    });

  const remove = () =>
    run(
      async () => {
        const { error } = await createClient().from('contracts').delete().eq('id', contractId);
        return { error };
      },
      () => router.push('/dashboard'),
    );

  return (
    <div className="space-y-3">
      {error ? (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {status === 'cancelled' ? (
          <Button variant="outline" disabled={busy} onClick={() => setStatus('active')}>
            {busy ? <Loader2 className="animate-spin" /> : <RotateCcw />}
            Reactivate contract
          </Button>
        ) : (
          <Button variant="outline" disabled={busy} onClick={() => setStatus('cancelled')}>
            {busy ? <Loader2 className="animate-spin" /> : <Ban />}
            Mark as cancelled
          </Button>
        )}
        {confirmingDelete ? (
          <Button variant="accent" disabled={busy} onClick={remove}>
            {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
            Confirm delete forever
          </Button>
        ) : (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 /> Delete contract
          </Button>
        )}
      </div>
      {confirmingDelete ? (
        <p className="text-sm text-red-700">
          This permanently deletes the contract and its alert history. This cannot be undone.
        </p>
      ) : null}
    </div>
  );
}

export default ContractActions;
