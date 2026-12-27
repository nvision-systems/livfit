"use client";

import { LiverCareIcon, LoginForm, toast } from "@livfit/ui";
import { login } from "@livfit/lib";

export default function StaffLoginPage() {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div
      data-role="platform_admin"
      className="relative flex min-h-screen flex-col overflow-hidden bg-background"
    >
      {/* Subtle liver-care corner accent */}
      <LiverCareIcon size={220} className="pointer-events-none absolute -right-12 -top-12 text-primary opacity-[0.06]" />
      <LiverCareIcon size={200} className="pointer-events-none absolute -bottom-12 -left-12 text-primary opacity-[0.05]" />

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10">
            <div className="mb-4 flex items-center gap-2.5">
              <LiverCareIcon size={72} className="rounded-2xl shadow-sm" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                LIVfit Staff Hub
              </p>
            </div>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Welcome
            </h1>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Back
            </h1>
          </div>

          <LoginForm onSuccessRedirect="/home" type="staff" allowSignup={false} />

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Staff accounts are invite-only. Contact your clinic administrator for access.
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
                    const toastId = toast.loading("Signing in as Platform Admin...");
                    try {
                      await login("super@livfit.app", "password");
                      toast.success("Platform Admin", { id: toastId });
                      window.location.href = "/home";
                    } catch {
                      toast.error("Access Denied", { id: toastId });
                    }
                  }}
                  className="rounded-full border border-[#1F2937]/30 bg-[#ECEFF2] py-2.5 text-xs font-bold text-[#1F2937] transition-opacity hover:opacity-85"
                >
                  Platform Admin
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const toastId = toast.loading("Signing in as Client Admin...");
                    try {
                      await login("admin@livfit.app", "password");
                      toast.success("Client Admin", { id: toastId });
                      window.location.href = "/home";
                    } catch {
                      toast.error("Access Denied", { id: toastId });
                    }
                  }}
                  className="rounded-full border border-[#1F2937]/25 bg-[#ECEFF2] py-2.5 text-xs font-bold text-[#1F2937] transition-opacity hover:opacity-85"
                >
                  Client Admin
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const toastId = toast.loading("Signing in as Doctor...");
                    try {
                      await login("alice@livercenter.org", "password");
                      toast.success("Doctor", { id: toastId });
                      window.location.href = "/home";
                    } catch {
                      toast.error("Access Denied", { id: toastId });
                    }
                  }}
                  className="rounded-full border border-[#1E3A5F]/30 bg-[#E8EEF5] py-2.5 text-xs font-bold text-[#1E3A5F] transition-opacity hover:opacity-85"
                >
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const toastId = toast.loading("Signing in as Nutritionist...");
                    try {
                      await login("sarah@livfit.app", "password");
                      toast.success("Nutritionist", { id: toastId });
                      window.location.href = "/home";
                    } catch {
                      toast.error("Access Denied", { id: toastId });
                    }
                  }}
                  className="rounded-full border border-[#4D5E26]/30 bg-[#EDF1E4] py-2.5 text-xs font-bold text-[#4D5E26] transition-opacity hover:opacity-85"
                >
                  Nutritionist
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
