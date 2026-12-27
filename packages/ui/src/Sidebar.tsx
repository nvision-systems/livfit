"use client";

import { cn } from "../lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LiverCareIcon } from "./icons/LiverCareIcon";

type Role =
  | "recipient"
  | "donor"
  | "doctor"
  | "nutritionist"
  | "client_admin"
  | "platform_admin";

interface SidebarItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: Role[];
}

const patientNav: SidebarItem[] = [
  { title: "Home", href: "/home", icon: LayoutDashboard },
  { title: "Diet", href: "/nutrition", icon: Utensils },
  { title: "Workouts", href: "/workouts", icon: Dumbbell },
  { title: "Messages", href: "/messages", icon: MessageSquare },
];

const staffNav: SidebarItem[] = [
  { title: "Home", href: "/home", icon: LayoutDashboard },
  { title: "Organizations", href: "/organizations", icon: ShieldAlert, roles: ["platform_admin"] },
  { title: "Patients", href: "/patients", icon: Users, roles: ["platform_admin", "client_admin", "doctor", "nutritionist"] },
  { title: "Messages", href: "/messages", icon: MessageSquare, roles: ["platform_admin", "client_admin", "doctor", "nutritionist"] },
  { title: "Food Library", href: "/food-library", icon: Utensils, roles: ["platform_admin", "client_admin", "nutritionist"] },
  { title: "Workout Videos", href: "/workout-videos", icon: Dumbbell, roles: ["platform_admin", "client_admin", "doctor"] },
  { title: "Blog", href: "/blog", icon: FileText, roles: ["platform_admin", "client_admin", "doctor", "nutritionist"] },
  { title: "Team & Invites", href: "/team", icon: ShieldCheck, roles: ["platform_admin", "client_admin"] },
];

const ROLE_LABELS: Record<Role, string> = {
  recipient: "Recipient",
  donor: "Donor",
  doctor: "Doctor",
  nutritionist: "Nutritionist",
  client_admin: "Client Admin",
  platform_admin: "Platform Admin",
};

export interface SidebarProps {
  role?: string;
  onLogout?: () => void;
  className?: string;
}

export function Sidebar({ role = "recipient", onLogout, className }: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const currentRole = (role.toLowerCase() in ROLE_LABELS ? role.toLowerCase() : "recipient") as Role;
  const isPatient = currentRole === "recipient" || currentRole === "donor";
  const items = isPatient ? patientNav : staffNav;

  return (
    <div
      data-role={currentRole}
      className={cn(
        "h-screen sticky top-0 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 transition-all duration-300 ease-in-out",
        collapsed ? "w-[80px]" : "w-[280px]",
        className
      )}
    >
      {/* Brand Logo + Role Label */}
      <div className="p-6 flex items-center justify-between">
        {!collapsed ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-secondary rounded-xl flex items-center justify-center shrink-0">
              <LiverCareIcon size={28} className="text-primary" />
            </div>
            <div className="min-w-0">
              <span className="block font-logo text-xl leading-none tracking-wider text-slate-900">
                LIVFIT
              </span>
              <span className="mt-1 inline-block text-[11px] font-bold uppercase tracking-wider text-primary">
                {ROLE_LABELS[currentRole]}
              </span>
            </div>
          </div>
        ) : (
          <div className="w-10 h-10 bg-secondary rounded-xl flex items-center justify-center mx-auto">
            <LiverCareIcon size={26} className="text-primary" />
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 space-y-2 mt-4 overflow-y-auto custom-scrollbar">
        {items
          .filter((item) => !item.roles || item.roles.includes(currentRole))
          .map((item) => {
            const isActive =
              pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-all group",
                  isActive
                    ? "bg-secondary text-primary shadow-sm"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <item.icon
                  className={cn(
                    "h-5 w-5 flex-shrink-0 transition-transform group-hover:scale-110",
                    isActive ? "text-primary" : "text-slate-400 group-hover:text-slate-600"
                  )}
                />
                {!collapsed && <span className="font-bold text-sm">{item.title}</span>}
                {isActive && !collapsed && (
                  <div className="ml-auto w-1.5 h-1.5 bg-primary rounded-full" />
                )}
              </Link>
            );
          })}
      </nav>

      {/* Footer Actions */}
      <div className="p-4 border-t border-slate-100 space-y-2">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-3 w-full px-3 py-3 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all"
        >
          {collapsed ? (
            <ChevronRight className="h-5 w-5 mx-auto" />
          ) : (
            <>
              <ChevronLeft className="h-5 w-5" />
              <span className="text-sm font-bold">Collapse Sidebar</span>
            </>
          )}
        </button>

        <Link href={isPatient ? "/profile" : "/settings"}>
          <div className="flex items-center gap-3 px-3 py-3 rounded-xl text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-all">
            <Settings className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span className="text-sm font-bold">Settings</span>}
          </div>
        </Link>

        <button
          onClick={onLogout}
          className="flex items-center gap-3 w-full px-3 py-3 rounded-xl text-red-500 hover:bg-red-50 transition-all"
        >
          <LogOut className="h-5 w-5 flex-shrink-0" />
          {!collapsed && <span className="text-sm font-bold">Sign Out</span>}
        </button>
      </div>
    </div>
  );
}
