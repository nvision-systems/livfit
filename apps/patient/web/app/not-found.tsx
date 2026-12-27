import Link from 'next/link';
import { Button } from '@livfit/ui';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <div className="max-w-md space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
          404
        </p>
        <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
        <p className="text-sm text-slate-600">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button asChild>
            <Link href="/home">Go to Home</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/blog">Read Guides</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
