'use client';

import Link from 'next/link';
import { Button } from '@livfit/ui';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <div className="max-w-md space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-rose-700">
          Something went wrong
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          We hit an unexpected error
        </h1>
        <p className="text-sm text-slate-600">
          Please try again. If the problem continues, contact your care team.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button onClick={() => reset()}>Try again</Button>
          <Button variant="outline" asChild>
            <Link href="/home">Go home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
