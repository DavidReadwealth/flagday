import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/** Shown until Supabase env vars are configured (local preview / first deploy). */
export function SetupNotice() {
  return (
    <Card className="border-[#f5a623]">
      <CardHeader>
        <CardTitle>Supabase is not configured yet</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm leading-relaxed text-[#4a4a68]">
        <p>
          This page needs a Supabase project. Copy <code className="rounded bg-gray-100 px-1">.env.local.example</code> to{' '}
          <code className="rounded bg-gray-100 px-1">.env.local</code>, fill in
          your Supabase URL and keys, run <code className="rounded bg-gray-100 px-1">supabase/schema.sql</code> in the
          Supabase SQL editor, then restart the dev server. See the README for the
          full step-by-step setup.
        </p>
      </CardContent>
    </Card>
  );
}

export default SetupNotice;
