'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent } from '@livfit/ui';
import {
  auditRepo,
  checkinsRepo,
  formatDisplayDate,
  isSupabaseConfigured,
  overviewRepo,
  ROLE_MESSAGE_COLORS,
  supabase,
  supportRepo,
  type AuditLog,
  type DailyCheckin,
  type UserOverview,
} from '@livfit/lib';
import { AlertCircle, ArrowRight, HeartHandshake, MessageSquare, Users } from 'lucide-react';

const DEMO_USERS: UserOverview[] = [
  { id: 'u1', full_name: 'Arun K', email: 'arun@example.com', role: 'recipient', surgery_date: '2026-11-12', weeks_since_surgery: 6, latest_meld_score: 14, weekly_workout_target: 5, workouts_this_week: 3, days_diet_logged_30d: 24, diet_logged_pct_30d: 82 },
  { id: 'u2', full_name: 'Meena S', email: 'meena@example.com', role: 'donor', surgery_date: '2026-12-03', weeks_since_surgery: 3, latest_meld_score: null, weekly_workout_target: 3, workouts_this_week: 2, days_diet_logged_30d: 19, diet_logged_pct_30d: 64 },
  { id: 'u3', full_name: 'Ravi P', email: 'ravi@example.com', role: 'recipient', surgery_date: '2026-12-10', weeks_since_surgery: 2, latest_meld_score: 18, weekly_workout_target: 3, workouts_this_week: 0, days_diet_logged_30d: 12, diet_logged_pct_30d: 40 },
  { id: 'u4', full_name: 'Divya R', email: 'divya@example.com', role: 'donor', surgery_date: '2026-10-15', weeks_since_surgery: 10, latest_meld_score: null, weekly_workout_target: 5, workouts_this_week: 4, days_diet_logged_30d: 27, diet_logged_pct_30d: 91 },
  { id: 'u5', full_name: 'Suresh M', email: 'suresh@example.com', role: 'recipient', surgery_date: '2026-09-18', weeks_since_surgery: 14, latest_meld_score: 11, weekly_workout_target: 5, workouts_this_week: 3, days_diet_logged_30d: 22, diet_logged_pct_30d: 73 },
];

export default function OverviewPage() {
  const [users, setUsers] = useState<UserOverview[]>(isSupabaseConfigured ? [] : DEMO_USERS);
  const [openHelpCount, setOpenHelpCount] = useState(2);
  const [staffCounts, setStaffCounts] = useState({ doctors: 1, nutritionists: 1 });
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [redFlags, setRedFlags] = useState<DailyCheckin[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const [u, threads, audit, docsRes, nutsRes, recentFlags] = await Promise.all([
          overviewRepo.listUsers(),
          supportRepo.listThreads({ onlyHelpRequests: true, status: 'open' }),
          auditRepo.list(15),
          supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'doctor'),
          supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'nutritionist'),
          checkinsRepo.listRecentRedFlags(7).catch(() => []),
        ]);
        if (active) {
          setUsers(u);
          setOpenHelpCount(threads.length);
          setLogs(audit);
          setStaffCounts({ doctors: docsRes.count ?? 0, nutritionists: nutsRes.count ?? 0 });
          setRedFlags(recentFlags);
        }
      } catch (err) {
        console.error('Overview load failed:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const donors = users.filter((u) => u.role === 'donor').length;
  const recipients = users.filter((u) => u.role === 'recipient').length;
  const redFlagByUser = new Map<string, DailyCheckin>();
  for (const rf of redFlags) {
    if (!redFlagByUser.has(rf.user_id)) redFlagByUser.set(rf.user_id, rf);
  }
  const needsAttention = users.filter(
    (u) => redFlagByUser.has(u.id) || u.workouts_this_week === 0 || u.diet_logged_pct_30d < 50
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor donor & recipient recovery, logging adherence, and open help requests.
          </p>
        </div>
        <Link href="/messages">
          <Button variant="outline" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            Inbox ({openHelpCount})
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total users', value: users.length, icon: Users, tone: 'text-blue-600 bg-blue-50' },
          { label: 'Donors', value: donors, icon: HeartHandshake, tone: 'text-[#5B21B6] bg-[#EDE9FE]' },
          { label: 'Recipients', value: recipients, icon: Users, tone: 'text-[#0B4F33] bg-[#D1FAE5]' },
          { label: 'Open help requests', value: openHelpCount, icon: AlertCircle, tone: 'text-amber-600 bg-amber-50' },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-border/60 shadow-sm">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-2 text-3xl font-bold text-foreground tabular-nums">{kpi.value}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${kpi.tone}`}>
                <kpi.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">Needs attention</h2>
          <Badge variant="secondary">{needsAttention.length} flagged</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Reason</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {needsAttention.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-muted-foreground">
                    Everyone is on track this week.
                  </td>
                </tr>
              ) : (
                needsAttention.map((user) => {
                  const flag = redFlagByUser.get(user.id);
                  const rc = ROLE_MESSAGE_COLORS[user.role] ?? ROLE_MESSAGE_COLORS.recipient;
                  return (
                    <tr key={user.id} className="hover:bg-muted/30">
                      <td className="px-6 py-3 font-medium text-foreground">{user.full_name}</td>
                      <td className="px-6 py-3">
                        <Badge
                          variant="outline"
                          style={{ backgroundColor: rc.bg, borderColor: rc.border, color: rc.text }}
                          className="capitalize"
                        >
                          {user.role}
                        </Badge>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">
                        {flag ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className="border-rose-300 bg-rose-50 text-rose-800">
                              Symptom alert
                            </Badge>
                            <span className="text-xs">
                              {flag.symptoms.map((s) => s.replace(/_/g, ' ')).join(', ') || 'High temperature'}
                              {' · '}
                              {formatDisplayDate(flag.checkin_date)}
                            </span>
                          </div>
                        ) : user.workouts_this_week === 0 ? (
                          'No workouts completed this week'
                        ) : (
                          `Low diet logging (${user.diet_logged_pct_30d}%)`
                        )}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <Link href={`/patients/${user.id}`}>
                          <Button variant="ghost" size="sm" className="gap-1">
                            View <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Organization Snapshot */}
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { label: 'Doctors', value: staffCounts.doctors },
          { label: 'Nutritionists', value: staffCounts.nutritionists },
        ].map((stat) => (
          <Card key={stat.label} className="border-border/60 shadow-sm">
            <CardContent className="p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {stat.label}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity Log */}
      <Card className="border-border/60 shadow-sm">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">Activity log</h2>
          <p className="text-xs text-muted-foreground">Recent record updates (`audit_logs`).</p>
        </div>
        <div className="divide-y divide-border/70 text-sm">
          {logs.length === 0 ? (
            <div className="px-6 py-6 text-center text-xs text-muted-foreground">
              {isSupabaseConfigured
                ? 'No activity recorded yet.'
                : 'Preview mode — connect Supabase to view live audit_logs.'}
            </div>
          ) : (
            logs.map((row) => (
              <div key={row.id} className="flex items-center justify-between px-6 py-3">
                <span className="text-foreground">
                  {row.action} · {row.entity_type}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDisplayDate(row.created_at)} ·{' '}
                  {new Date(row.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
