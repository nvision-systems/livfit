import type { Metadata } from 'next';
import Link from 'next/link';
import { LiverCareIcon } from '@livfit/ui';

export const metadata: Metadata = {
  title: 'Privacy Policy — LivFit',
  description: 'How LivFit collects, uses, and protects your health and account information.',
};

export default function PrivacyPolicyPage() {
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
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Privacy Policy</h1>
          <p className="text-sm text-slate-500">Last updated: 28-Dec-2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">1. Information We Collect</h2>
          <p className="text-sm leading-relaxed">
            LivFit collects account details (name, email, phone, emergency contact, role) and
            health tracking records you or your care team enter, including meals, fluid intake,
            workout completions, daily check-ins, lab values used for MELD-Na calculations, and
            messages with your assigned care team.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">2. How We Use Information</h2>
          <p className="text-sm leading-relaxed">
            Your data is used solely to deliver your personalized prehab and recovery program,
            display progress trends, and enable secure communication between you and your
            assigned doctors and nutritionists within your clinic. We do not sell your personal
            or health information.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">3. Access &amp; Security</h2>
          <p className="text-sm leading-relaxed">
            Access to patient records is restricted by role-based access controls and row-level
            security policies. Only you, your assigned care team, and authorized clinic
            administrators can view your records. All traffic is transmitted over encrypted HTTPS
            connections.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">4. Your Rights &amp; Deletion</h2>
          <p className="text-sm leading-relaxed">
            You may request access to, correction of, or deletion of your account and associated
            data by contacting your clinic administrator or reaching out to{' '}
            <a href="mailto:support@livfit.app" className="text-emerald-800 underline">
              support@livfit.app
            </a>
            .
          </p>
        </section>

        <div className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          See also our{' '}
          <Link href="/terms" className="text-slate-700 underline">
            Terms of Service
          </Link>
          .
        </div>
      </main>
    </div>
  );
}
