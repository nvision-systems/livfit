"use client";

import Link from "next/link";
import { LiverCareIcon, LoginForm } from "@livfit/ui";

export default function PatientLoginPage() {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div
      data-role="recipient"
      className="relative flex min-h-screen flex-col overflow-hidden bg-background"
    >
      {/* Subtle liver-care corner accent */}
      <LiverCareIcon size={220} className="pointer-events-none absolute -right-12 -top-12 text-primary opacity-[0.08]" />
      <LiverCareIcon size={200} className="pointer-events-none absolute -bottom-12 -left-12 text-primary opacity-[0.06]" />

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10">
            <div className="mb-4 flex items-center gap-2.5">
              <LiverCareIcon size={72} className="rounded-2xl shadow-sm" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                LIVfit Care
              </p>
            </div>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Welcome
            </h1>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Back
            </h1>
          </div>

          <LoginForm onSuccessRedirect="/home" type="patient" allowSignup />

          <p className="mt-5 text-center text-xs text-muted-foreground">
            <Link href="/blog" className="font-semibold text-primary hover:underline">
              Read recovery &amp; nutrition guides →
            </Link>
          </p>

          {isDev && (
            <div className="mt-8 border-t border-border pt-5">
              <p className="mb-3 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Dev quick login
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const { login } = await import("@livfit/lib");
                    await login("john@example.com", "password");
                    window.location.href = "/home";
                  }}
                  className="rounded-full border border-[#0B4F33]/30 bg-[#E6EEE9] py-2.5 text-xs font-bold text-[#0B4F33] transition-opacity hover:opacity-85"
                >
                  Recipient
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const { login } = await import("@livfit/lib");
                    await login("donor@example.com", "password");
                    window.location.href = "/home";
                  }}
                  className="rounded-full border border-[#5B21B6]/30 bg-[#EDE9FE] py-2.5 text-xs font-bold text-[#5B21B6] transition-opacity hover:opacity-85"
                >
                  Donor
                </button>
              </div>
              <p className="mt-3 text-center text-[10px] text-muted-foreground">
                Development only — removed automatically in production builds.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
