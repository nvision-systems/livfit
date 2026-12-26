"use client";

import { Sidebar } from "@livfit/ui";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<string>("recipient");

  useEffect(() => {
    const checkSession = async () => {
      try {
        const { userRepository, isSupabaseConfigured } = await import("@livfit/lib");
        const profile = await userRepository.getCurrentProfile();
        if (profile?.role) {
          const normalized = profile.role.toLowerCase();
          setRole(normalized === "donor" ? "donor" : "recipient");
          if (
            isSupabaseConfigured &&
            (profile as { onboarding_completed?: boolean }).onboarding_completed === false &&
            pathname !== "/onboarding/setup"
          ) {
            router.replace("/onboarding/setup");
          }
        } else if (isSupabaseConfigured) {
          router.replace("/login");
        }
      } catch {
        // Keep recipient preview role when unconfigured in local dev
      }
    };
    checkSession();
  }, [router, pathname]);

  const handleLogout = async () => {
    try {
      const { isSupabaseConfigured, supabase } = await import("@livfit/lib");
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } finally {
      router.replace("/login");
    }
  };

  return (
    <div data-role={role} className="flex min-h-screen bg-background">
      <Sidebar role={role} onLogout={handleLogout} />
      <main className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </div>
      </main>
    </div>
  );
}
