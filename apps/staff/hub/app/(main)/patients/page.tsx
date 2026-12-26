'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, Label } from '@livfit/ui';
import {
  assignmentsRepo,
  formatDisplayDate,
  isSupabaseConfigured,
  overviewRepo,
  ROLE_MESSAGE_COLORS,
  supabase,
  type UserOverview,
} from '@livfit/lib';
import { ArrowRight, Download, Search, UserPlus, Users, X } from 'lucide-react';

interface StaffMember {
  id: string;
  full_name: string;
  email: string;
  role: string;
  organization_id: string | null;
}

const DEMO_STAFF: StaffMember[] = [
  { id: 'd1', full_name: 'Dr. Alice', email: 'alice@livercenter.org', role: 'doctor', organization_id: 'org-1' },
  { id: 'n1', full_name: 'Sarah', email: 'sarah@livfit.app', role: 'nutritionist', organization_id: 'org-1' },
];

const DEMO_ASSIGNMENTS: Record<string, string[]> = {
  u1: ['d1', 'n1'],
  u2: ['d1'],
  u4: ['n1'],
};

const DEMO_USERS: UserOverview[] = [
  { id: 'u1', full_name: 'Arun K', email: 'arun@example.com', role: 'recipient', surgery_date: '2026-11-12', weeks_since_surgery: 6, latest_meld_score: 14, weekly_workout_target: 5, workouts_this_week: 3, days_diet_logged_30d: 24, diet_logged_pct_30d: 82 },
  { id: 'u2', full_name: 'Meena S', email: 'meena@example.com', role: 'donor', surgery_date: '2026-12-03', weeks_since_surgery: 3, latest_meld_score: null, weekly_workout_target: 3, workouts_this_week: 2, days_diet_logged_30d: 19, diet_logged_pct_30d: 64 },
  { id: 'u3', full_name: 'Ravi P', email: 'ravi@example.com', role: 'recipient', surgery_date: '2026-12-10', weeks_since_surgery: 2, latest_meld_score: 18, weekly_workout_target: 3, workouts_this_week: 0, days_diet_logged_30d: 12, diet_logged_pct_30d: 40 },
  { id: 'u4', full_name: 'Divya R', email: 'divya@example.com', role: 'donor', surgery_date: '2026-10-15', weeks_since_surgery: 10, latest_meld_score: null, weekly_workout_target: 5, workouts_this_week: 4, days_diet_logged_30d: 27, diet_logged_pct_30d: 91 },
  { id: 'u5', full_name: 'Suresh M', email: 'suresh@example.com', role: 'recipient', surgery_date: '2026-09-18', weeks_since_surgery: 14, latest_meld_score: 11, weekly_workout_target: 5, workouts_this_week: 3, days_diet_logged_30d: 22, diet_logged_pct_30d: 73 },
];

export default function UsersDirectoryPage() {
  const [roleFilter, setRoleFilter] = useState<'all' | 'donor' | 'recipient' | 'unassigned'>('all');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserOverview[]>(isSupabaseConfigured ? [] : DEMO_USERS);
  const [assignmentMap, setAssignmentMap] = useState<Record<string, string[]>>(() =>
    isSupabaseConfigured ? {} : DEMO_ASSIGNMENTS
  );
  const [staffList, setStaffList] = useState<StaffMember[]>(() =>
    isSupabaseConfigured ? [] : DEMO_STAFF
  );
  const [isAdmin, setIsAdmin] = useState(!isSupabaseConfigured);
  const [callerOrgId, setCallerOrgId] = useState<string | null>(null);
  const [assigningPatient, setAssigningPatient] = useState<UserOverview | null>(null);
  const [assigningOrgId, setAssigningOrgId] = useState<string | null>(null);
  const [pickDoctor, setPickDoctor] = useState('');
  const [pickNutritionist, setPickNutritionist] = useState('');
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const [{ data: me }, data, { data: assignments }] = await Promise.all([
          supabase.auth.getUser(),
          overviewRepo.listUsers(),
          supabase.from('patient_assignments').select('patient_id, staff_id').limit(500),
        ]);
        if (!active) return;
        setUsers(data);

        const nextMap: Record<string, string[]> = {};
        for (const row of assignments ?? []) {
          const pid = row.patient_id as string;
          const sid = row.staff_id as string;
          if (!nextMap[pid]) nextMap[pid] = [];
          nextMap[pid].push(sid);
        }
        setAssignmentMap(nextMap);

        if (me.user?.id) {
          const [{ data: myProfile }, docs, nuts] = await Promise.all([
            supabase
              .from('profiles')
              .select('role, organization_id')
              .eq('id', me.user.id)
              .maybeSingle(),
            assignmentsRepo.listStaff('doctor'),
            assignmentsRepo.listStaff('nutritionist'),
          ]);
          if (!active) return;
          const myRole = String(myProfile?.role ?? '').toLowerCase();
          setIsAdmin(myRole === 'platform_admin' || myRole === 'client_admin');
          setCallerOrgId((myProfile?.organization_id as string | null) ?? null);
          setStaffList([...docs, ...nuts]);
        }
      } catch (err) {
        console.error('Failed to load users:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const staffById = useMemo(() => {
    const map = new Map<string, StaffMember>();
    for (const s of staffList) map.set(s.id, s);
    return map;
  }, [staffList]);

  const doctors = useMemo(
    () =>
      staffList.filter(
        (s) => s.role === 'doctor' && (!assigningOrgId || s.organization_id === assigningOrgId)
      ),
    [staffList, assigningOrgId]
  );
  const nutritionists = useMemo(
    () =>
      staffList.filter(
        (s) => s.role === 'nutritionist' && (!assigningOrgId || s.organization_id === assigningOrgId)
      ),
    [staffList, assigningOrgId]
  );

  const getAssignedStaff = (patientId: string) =>
    (assignmentMap[patientId] ?? [])
      .map((sid) => staffById.get(sid))
      .filter((s): s is StaffMember => Boolean(s));

  const isAssigned = (patientId: string) => (assignmentMap[patientId]?.length ?? 0) > 0;

  const openAssignModal = async (user: UserOverview) => {
    const current = assignmentMap[user.id] ?? [];
    setAssignError(null);
    setAssigningPatient(user);

    let orgId: string | null = callerOrgId;
    if (isSupabaseConfigured) {
      const { data: patientProfile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .maybeSingle();
      orgId = (patientProfile?.organization_id as string | null) ?? callerOrgId;
    } else {
      orgId = 'org-1';
    }
    setAssigningOrgId(orgId);

    const orgDoctors = staffList.filter(
      (s) => s.role === 'doctor' && (!orgId || s.organization_id === orgId)
    );
    const orgNuts = staffList.filter(
      (s) => s.role === 'nutritionist' && (!orgId || s.organization_id === orgId)
    );
    setPickDoctor(orgDoctors.find((d) => current.includes(d.id))?.id ?? '');
    setPickNutritionist(orgNuts.find((n) => current.includes(n.id))?.id ?? '');
    if (isSupabaseConfigured && !orgId) {
      setAssignError('Assign this patient to an organization first.');
    }
  };

  const handleSaveAssign = async () => {
    if (!assigningPatient) return;
    const staffIds = [pickDoctor, pickNutritionist].filter(Boolean);
    setAssignError(null);

    if (!isSupabaseConfigured) {
      setAssignmentMap((prev) => ({ ...prev, [assigningPatient.id]: staffIds }));
      setAssigningPatient(null);
      return;
    }

    if (!assigningOrgId) {
      setAssignError('Assign this patient to an organization first.');
      return;
    }

    setAssignSaving(true);
    try {
      const { data: me } = await supabase.auth.getUser();
      await assignmentsRepo.replaceForPatient({
        patientId: assigningPatient.id,
        organizationId: assigningOrgId,
        staffIds,
        assignedBy: me.user?.id ?? null,
      });
      setAssignmentMap((prev) => ({ ...prev, [assigningPatient.id]: staffIds }));
      setAssigningPatient(null);
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Unable to save assignment.');
    } finally {
      setAssignSaving(false);
    }
  };

  const counts = useMemo(() => {
    const donors = users.filter((u) => u.role === 'donor').length;
    const recipients = users.filter((u) => u.role === 'recipient').length;
    const unassigned = users.filter((u) => !isAssigned(u.id)).length;
    return { total: users.length, donors, recipients, unassigned };
  }, [users, assignmentMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'unassigned') {
        if (isAssigned(u.id)) return false;
      } else if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }
      if (q && !u.full_name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [users, roleFilter, search, assignmentMap]);

  const exportCsv = () => {
    const header = ['Name', 'Email', 'Role', 'Surgery Date', 'Recovery Week', 'MELD-Na', 'Diet Logged 30d (%)', 'Days Logged (30d)', 'Workouts This Week', 'Weekly Target', 'Care Team'];
    const rows = filtered.map((u) => [
      `"${(u.full_name || '').replace(/"/g, '""')}"`,
      u.email,
      u.role,
      u.surgery_date ? formatDisplayDate(u.surgery_date) : '',
      u.weeks_since_surgery ?? '',
      u.latest_meld_score ?? '',
      u.diet_logged_pct_30d,
      u.days_diet_logged_30d,
      u.workouts_this_week,
      u.weekly_workout_target,
      `"${getAssignedStaff(u.id).map((s) => s.full_name || s.email).join(', ') || 'Unassigned'}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `livfit-patients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const meldBadgeClass = (score: number) =>
    score >= 25
      ? 'border-rose-300 bg-rose-50 text-rose-700'
      : score >= 15
      ? 'border-amber-300 bg-amber-50 text-amber-800'
      : 'border-emerald-300 bg-emerald-50 text-emerald-700';

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Patients</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track recovery week, MELD-Na, care team status, diet adherence, and weekly workouts.
          </p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total patients', value: counts.total, color: undefined },
          { label: 'Recipients', value: counts.recipients, color: ROLE_MESSAGE_COLORS.recipient.badgeBg },
          { label: 'Donors', value: counts.donors, color: ROLE_MESSAGE_COLORS.donor.badgeBg },
          { label: 'Needs care team', value: counts.unassigned, color: counts.unassigned > 0 ? '#B45309' : undefined },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-border/60 shadow-sm">
            <CardContent className="px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {kpi.label}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground" style={kpi.color ? { color: kpi.color } : undefined}>{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {([
            { id: 'all' as const, label: `All (${counts.total})`, activeBg: undefined, activeText: undefined, border: undefined },
            { id: 'recipient' as const, label: `Recipients (${counts.recipients})`, activeBg: ROLE_MESSAGE_COLORS.recipient.badgeBg, activeText: ROLE_MESSAGE_COLORS.recipient.text, border: ROLE_MESSAGE_COLORS.recipient.border },
            { id: 'donor' as const, label: `Donors (${counts.donors})`, activeBg: ROLE_MESSAGE_COLORS.donor.badgeBg, activeText: ROLE_MESSAGE_COLORS.donor.text, border: ROLE_MESSAGE_COLORS.donor.border },
            { id: 'unassigned' as const, label: `Needs team (${counts.unassigned})`, activeBg: '#B45309', activeText: '#B45309', border: '#B45309' },
          ]).map((tab) => {
            const isActive = roleFilter === tab.id;
            return (
              <Button
                key={tab.id}
                size="sm"
                variant={isActive ? 'default' : 'outline'}
                onClick={() => setRoleFilter(tab.id)}
                style={
                  tab.activeBg
                    ? isActive
                      ? { backgroundColor: tab.activeBg, borderColor: tab.activeBg, color: '#FFFFFF' }
                      : { borderColor: tab.border, color: tab.activeText }
                    : undefined
                }
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="pl-9"
          />
        </div>
      </div>

      <Card className="overflow-hidden border-border/60 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-4 py-3">Care team</th>
                  <th className="px-4 py-3">Recovery</th>
                  <th className="px-4 py-3 text-center">MELD-Na</th>
                  <th className="px-4 py-3">Diet (30d)</th>
                  <th className="px-4 py-3">Workouts (wk)</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">No patients match your filter.</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((user) => {
                    const isDonor = user.role === 'donor';
                    const dietPct = Math.min(100, Math.max(0, Math.round(user.diet_logged_pct_30d)));
                    const workoutPct =
                      user.weekly_workout_target > 0
                        ? Math.min(100, Math.round((user.workouts_this_week / user.weekly_workout_target) * 100))
                        : 0;
                    const assignedStaff = getAssignedStaff(user.id);
                    const assigned = isAssigned(user.id);

                    return (
                      <tr key={user.id} className="transition-colors hover:bg-muted/30">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
                              style={{
                                backgroundColor: (ROLE_MESSAGE_COLORS[user.role] ?? ROLE_MESSAGE_COLORS.recipient).badgeBg,
                              }}
                            >
                              {(user.full_name || user.email).charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/patients/${user.id}`}
                                className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
                              >
                                {user.full_name || 'Unnamed'}
                              </Link>
                              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {assignedStaff.length > 0 ? (
                              assignedStaff.map((s) => {
                                const c = ROLE_MESSAGE_COLORS[s.role] ?? ROLE_MESSAGE_COLORS.doctor;
                                return (
                                  <Badge
                                    key={s.id}
                                    variant="outline"
                                    style={{ backgroundColor: c.bg, borderColor: c.border, color: c.text }}
                                    className="text-[11px] font-medium"
                                  >
                                    {s.full_name || s.email}
                                  </Badge>
                                );
                              })
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-amber-300 bg-amber-50 text-[11px] text-amber-800"
                              >
                                {assigned ? 'Assigned' : 'Needs team'}
                              </Badge>
                            )}
                            {isAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => void openAssignModal(user)}
                                className="h-6 gap-1 px-1.5 text-[11px] text-primary hover:text-primary"
                              >
                                <UserPlus className="h-3 w-3" />
                                {assigned ? 'Edit' : 'Assign'}
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-foreground">
                            {user.weeks_since_surgery ? `Week ${user.weeks_since_surgery}` : '—'}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {user.surgery_date ? formatDisplayDate(user.surgery_date) : 'No surgery date'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {user.latest_meld_score != null ? (
                            <Badge variant="outline" className={`tabular-nums font-bold ${meldBadgeClass(user.latest_meld_score)}`}>
                              {user.latest_meld_score}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="w-28 space-y-1">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="font-semibold text-foreground">{dietPct}%</span>
                              <span className="text-muted-foreground">{user.days_diet_logged_30d}/30d</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                              <div
                                className={`h-full rounded-full ${dietPct < 50 ? 'bg-amber-500' : 'bg-[#0B4F33]'}`}
                                style={{ width: `${dietPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="w-28 space-y-1">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="font-semibold text-foreground">
                                {user.workouts_this_week}/{user.weekly_workout_target}
                              </span>
                              <span className="text-muted-foreground">{workoutPct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                              <div
                                className={`h-full rounded-full ${user.workouts_this_week === 0 ? 'bg-amber-500' : 'bg-[#5B21B6]'}`}
                                style={{ width: `${workoutPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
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
        </CardContent>
      </Card>

      {assigningPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setAssigningPatient(null)}
        >
          <Card
            className="w-full max-w-md border-border shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">Assign care team</h2>
                <p className="text-xs text-muted-foreground">
                  {assigningPatient.full_name || assigningPatient.email}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setAssigningPatient(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardContent className="space-y-4 p-5">
              <div className="space-y-1.5">
                <Label htmlFor="assign-doctor">Doctor</Label>
                <select
                  id="assign-doctor"
                  value={pickDoctor}
                  onChange={(e) => setPickDoctor(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name || d.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="assign-nutritionist">Nutritionist</Label>
                <select
                  id="assign-nutritionist"
                  value={pickNutritionist}
                  onChange={(e) => setPickNutritionist(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {nutritionists.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.full_name || n.email}
                    </option>
                  ))}
                </select>
              </div>

              {assignError && <p className="text-xs font-medium text-destructive">{assignError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setAssigningPatient(null)}>
                  Cancel
                </Button>
                <Button size="sm" disabled={assignSaving} onClick={handleSaveAssign}>
                  {assignSaving ? 'Saving...' : 'Save team'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
