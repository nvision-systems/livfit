import type { Metadata } from 'next';
import Link from 'next/link';
import { LiverCareIcon } from '@livfit/ui';

export const metadata: Metadata = {
  title: 'Terms of Service — LivFit',
  description: 'Terms governing the use of the LivFit patient portal and mobile app.',
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/login" className="inline-flex items-center">
            <LiverCareIcon size={36} showWordmark />
          </Link>
          <Link href="/blog" className="text-sm font-medium text-slate-600 hover:text-slate-900">
            Guides
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-6 py-12 text-slate-700">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Terms of Service</h1>
          <p className="text-sm text-slate-500">Last updated: 28-Dec-2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">1. Medical Disclaimer</h2>
          <p className="text-sm leading-relaxed">
            LivFit is a care-coordination and wellness tracking tool supporting liver transplant
            prehab and recovery. It does not replace professional medical advice, diagnosis, or
            emergency care. In an emergency, call local emergency services immediately.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">2. Accounts &amp; Responsibilities</h2>
          <p className="text-sm leading-relaxed">
            You are responsible for keeping your login credentials secure and providing accurate
            contact, emergency contact, and health logging information so your care team can
            support you effectively.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">3. Acceptable Use</h2>
          <p className="text-sm leading-relaxed">
            You agree not to misuse the platform, attempt unauthorized access to other users&apos;
            records, or submit unlawful or harmful content through messaging features.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">4. Contact</h2>
          <p className="text-sm leading-relaxed">
            Questions about these terms can be directed to{' '}
            <a href="mailto:support@livfit.app" className="text-emerald-800 underline">
              support@livfit.app
            </a>
            .
          </p>
        </section>

        <div className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          See also our{' '}
          <Link href="/privacy" className="text-slate-700 underline">
            Privacy Policy
          </Link>
          .
        </div>
      </main>
    </div>
  );
}
