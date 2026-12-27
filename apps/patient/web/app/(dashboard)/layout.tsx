"use client";

import { DEFAULT_LOCALE, isLocale, LOCALE_STORAGE_KEY, t, type Locale } from "@livfit/lib";
import { LiverCareIcon, Sidebar } from "@livfit/ui";
import { Bell, Dumbbell, Home, LogOut, MessageSquare, User, Utensils } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const MOBILE_TABS = [
  { href: "/home", key: "nav.home" as const, icon: Home },
  { href: "/nutrition", key: "nav.diet" as const, icon: Utensils },
  { href: "/workouts", key: "nav.workouts" as const, icon: Dumbbell },
  { href: "/messages", key: "nav.messages" as const, icon: MessageSquare },
  { href: "/profile", key: "nav.profile" as const, icon: User },
] as const;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<string>("recipient");
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      try {
        const { isSupabaseConfigured, supabase } = await import("@livfit/lib");
        if (!isSupabaseConfigured) return;
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { count } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", me.user.id)
          .eq("is_read", false);
        if (active) setUnreadCount(count ?? 0);
      } catch {
        // Non-blocking badge check
      }
    };
    void loadUnread();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const syncLocale = () => {
      try {
        const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
        const next = isLocale(stored) ? stored : DEFAULT_LOCALE;
        setLocale(next);
        document.documentElement.lang = next;
        document.documentElement.dataset.lang = next;
      } catch {
        // Ignore storage errors
      }
    };
    syncLocale();
    window.addEventListener("livfit-locale-change", syncLocale);
    return () => window.removeEventListener("livfit-locale-change", syncLocale);
  }, []);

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
    <div data-role={role} data-lang={locale} className="flex min-h-screen flex-col bg-background md:flex-row">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex">
        <Sidebar role={role} onLogout={handleLogout} />
      </div>

      {/* Mobile Sticky Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-white/95 px-4 py-2.5 backdrop-blur md:hidden">
        <Link href="/home" className="flex items-center gap-2.5">
          <LiverCareIcon size={32} className="rounded-lg" />
          <div>
            <span className="block font-logo text-base leading-none tracking-wider text-slate-900">
              LIVFIT
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-primary">
              {role === "donor" ? "Donor" : "Recipient"}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1">
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-rose-700 px-1 text-[10px] font-extrabold leading-none text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-full text-rose-600 transition-colors hover:bg-rose-50"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col overflow-x-clip">
        <div className="flex-1 overflow-y-auto px-4 py-4 pb-24 md:p-6 md:pb-8 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
                  active ? "text-primary" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-secondary text-primary" : ""
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{t(tab.key, locale)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
