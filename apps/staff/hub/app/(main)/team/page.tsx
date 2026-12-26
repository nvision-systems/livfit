'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, Label } from '@livfit/ui';
import {
  formatStaffDisplayName,
  isSupabaseConfigured,
  isValidEmail,
  isValidPhone,
  normalizePhone,
  ROLE_LABELS,
  ROLE_MESSAGE_COLORS,
  SALUTATION_OPTIONS,
  supabase,
} from '@livfit/lib';
import { Mail, Pencil, Phone, Trash2, UserPlus, Users, X } from 'lucide-react';

type InviteRole = 'doctor' | 'nutritionist' | 'client_admin';
type RoleFilter = 'all' | 'doctor' | 'nutritionist' | 'client_admin';

interface StaffMember {
  id: string;
  full_name: string;
  salutation: string | null;
  degree: string | null;
  position: string | null;
  email: string;
  phone: string | null;
  role: InviteRole;
  status: 'invited' | 'active';
}

const INITIAL_TEAM: StaffMember[] = [
  { id: 's1', full_name: 'Alice', salutation: 'Dr.', degree: 'MD, DM (Hepatology)', position: 'Senior Hepatologist', email: 'alice@livercenter.org', phone: '+919876543210', role: 'doctor', status: 'active' },
  { id: 's2', full_name: 'Sarah', salutation: 'Ms.', degree: 'MSc Clinical Nutrition', position: 'Lead Dietitian', email: 'sarah@livfit.app', phone: '+919876500001', role: 'nutritionist', status: 'active' },
  { id: 's3', full_name: 'Clinic Admin', salutation: null, degree: null, position: 'Operations Lead', email: 'admin@livfit.app', phone: null, role: 'client_admin', status: 'active' },
];

const INITIAL_COUNTS: Record<string, number> = {
  s1: 4,
  s2: 5,
};

export default function TeamAndInvitesPage() {
  const [team, setTeam] = useState<StaffMember[]>(isSupabaseConfigured ? [] : INITIAL_TEAM);
  const [assignedCounts, setAssignedCounts] = useState<Record<string, number>>(
    isSupabaseConfigured ? {} : INITIAL_COUNTS
  );
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteRole>('doctor');
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(!isSupabaseConfigured);
  const [isAdmin, setIsAdmin] = useState(!isSupabaseConfigured);
  const [roleChecked, setRoleChecked] = useState(!isSupabaseConfigured);

  // Edit modal state
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [editSalutation, setEditSalutation] = useState('');
  const [editName, setEditName] = useState('');
  const [editDegree, setEditDegree] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<InviteRole>('doctor');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Granular unassign modal state
  const [managingStaff, setManagingStaff] = useState<StaffMember | null>(null);
  const [assignedPatients, setAssignedPatients] = useState<{ id: string; patient_id: string; full_name: string; email: string; role: string }[]>([]);
  const [loadingAssigned, setLoadingAssigned] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      const [{ data: me }, { data, error }, { data: assignments }] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from('profiles')
          .select('id, full_name, salutation, degree, position, email, phone, role')
          .in('role', ['doctor', 'nutritionist', 'client_admin'])
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('patient_assignments').select('staff_id').limit(500),
      ]);
      if (!active) return;

      if (me.user?.id) {
        const { data: myProfile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', me.user.id)
          .maybeSingle();
        if (active) {
          const r = String(myProfile?.role ?? '').toLowerCase();
          setIsPlatformAdmin(r === 'platform_admin');
          setIsAdmin(r === 'platform_admin' || r === 'client_admin');
          setRoleChecked(true);
        }
      } else if (active) {
        setRoleChecked(true);
      }

      const countsMap: Record<string, number> = {};
      for (const row of assignments ?? []) {
        const sid = row.staff_id as string;
        countsMap[sid] = (countsMap[sid] ?? 0) + 1;
      }
      setAssignedCounts(countsMap);

      if (error || !data) return;
      setTeam(
        data.map((row) => ({
          id: row.id as string,
          full_name: (row.full_name as string) || (row.email as string),
          salutation: (row.salutation as string | null) ?? null,
          degree: (row.degree as string | null) ?? null,
          position: (row.position as string | null) ?? null,
          email: row.email as string,
          phone: (row.phone as string | null) ?? null,
          role: row.role as InviteRole,
          status: 'active',
        }))
      );
    })();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const doctors = team.filter((m) => m.role === 'doctor').length;
    const nutritionists = team.filter((m) => m.role === 'nutritionist').length;
    const admins = team.filter((m) => m.role === 'client_admin').length;
    return { total: team.length, doctors, nutritionists, admins };
  }, [team]);

  const filteredTeam = useMemo(
    () => (roleFilter === 'all' ? team : team.filter((m) => m.role === roleFilter)),
    [team, roleFilter]
  );

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !inviteName.trim()) {
      setMessage({ type: 'err', text: 'Full name and email are required.' });
      return;
    }
    if (!isValidEmail(email)) {
      setMessage({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }

    setInviting(true);
    setMessage(null);
    try {
      let newId = `inv-${Date.now()}`;
      if (isSupabaseConfigured) {
        const res = await fetch('/api/invites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: inviteName.trim(),
            email,
            role: inviteRole,
          }),
        });
        const data = (await res.json()) as { id?: string; error?: string };
        if (!res.ok) {
          setMessage({ type: 'err', text: data.error ?? 'Failed to send invite.' });
          return;
        }
        if (data.id) newId = data.id;
      }

      setTeam((prev) => [
        {
          id: newId,
          full_name: inviteName.trim(),
          salutation: null,
          degree: null,
          position: null,
          email,
          phone: null,
          role: inviteRole,
          status: 'invited',
        },
        ...prev,
      ]);
      setInviteName('');
      setInviteEmail('');
      setMessage({
        type: 'ok',
        text: isSupabaseConfigured
          ? `Invite email sent to ${email}.`
          : `Preview mode: added pending invite for ${email}. Add SUPABASE_SERVICE_ROLE_KEY to send real emails.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send invite.',
      });
    } finally {
      setInviting(false);
    }
  };

  const openEdit = (member: StaffMember) => {
    setEditing(member);
    setEditSalutation(member.salutation ?? '');
    setEditName(member.full_name);
    setEditDegree(member.degree ?? '');
    setEditPosition(member.position ?? '');
    setEditPhone(member.phone ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError('Full name is required.');
      return;
    }
    const normalizedPhone = editPhone.trim() ? normalizePhone(editPhone) : '';
    if (normalizedPhone && !isValidPhone(normalizedPhone)) {
      setEditError('Enter a valid phone number (7–15 digits).');
      return;
    }

    const patch = {
      salutation: editSalutation.trim() || null,
      full_name: trimmedName,
      degree: editDegree.trim() || null,
      position: editPosition.trim() || null,
      phone: normalizedPhone || null,
      role: editRole,
    };

    setEditSaving(true);
    setEditError(null);
    try {
      if (isSupabaseConfigured && editing.status === 'active') {
        const { error } = await supabase
          .from('profiles')
          .update(patch)
          .eq('id', editing.id);
        if (error) {
          setEditError(error.message);
          return;
        }
      }
      setTeam((prev) =>
        prev.map((m) => (m.id === editing.id ? { ...m, ...patch } : m))
      );
      setEditing(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update staff member.');
    } finally {
      setEditSaving(false);
    }
  };

  const openManageAssignments = async (member: StaffMember) => {
    setManagingStaff(member);
    setAssignedPatients([]);
    if (!isSupabaseConfigured) {
      setAssignedPatients([
        { id: 'demo-1', patient_id: 'u1', full_name: 'Arun K', email: 'arun@example.com', role: 'recipient' },
        { id: 'demo-2', patient_id: 'u2', full_name: 'Meena S', email: 'meena@example.com', role: 'donor' },
      ]);
      return;
    }
    setLoadingAssigned(true);
    try {
      const { data: rows, error } = await supabase
        .from('patient_assignments')
        .select('id, patient_id')
        .eq('staff_id', member.id)
        .limit(200);
      if (error) throw error;
      const patientIds = (rows ?? []).map((r) => r.patient_id as string);
      if (patientIds.length === 0) return;
      const { data: patients } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .in('id', patientIds);
      const profileMap = new Map((patients ?? []).map((p) => [p.id as string, p]));
      setAssignedPatients(
        (rows ?? []).map((r) => {
          const p = profileMap.get(r.patient_id as string);
          return {
            id: r.id as string,
            patient_id: r.patient_id as string,
            full_name: (p?.full_name as string) || (p?.email as string) || 'Patient',
            email: (p?.email as string) || '',
            role: (p?.role as string) || 'recipient',
          };
        })
      );
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load assigned patients.',
      });
    } finally {
      setLoadingAssigned(false);
    }
  };

  const handleUnassignOne = async (assignmentId: string, staffId: string) => {
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('patient_assignments')
          .delete()
          .eq('id', assignmentId);
        if (error) {
          setMessage({ type: 'err', text: error.message });
          return;
        }
      } catch (err) {
        setMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to unassign patient.',
        });
        return;
      }
    }
    setAssignedPatients((prev) => prev.filter((item) => item.id !== assignmentId));
    setAssignedCounts((prev) => ({
      ...prev,
      [staffId]: Math.max(0, (prev[staffId] ?? 0) - 1),
    }));
  };

  if (roleChecked && !isAdmin) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <Card className="border-border/60 shadow-sm">
          <CardContent className="space-y-2 p-8">
            <h1 className="text-lg font-bold text-foreground">Admin access required</h1>
            <p className="text-sm text-muted-foreground">
              Only Platform Admins and Client Admins can access Team &amp; Invites.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Team &amp; Invites</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Invite-only onboarding and team management. Client Admins invite and manage doctors and nutritionists; Platform Admins also manage Client Admins.
        </p>
      </div>

      {/* Invite Form */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-6 py-4">
          <UserPlus className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Send a new invite</h2>
        </div>

        <CardContent className="space-y-4 p-6">
          <form
            onSubmit={handleSendInvite}
            className="grid gap-3 md:grid-cols-[1fr_1fr_180px_auto] md:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="invite-name">Full name</Label>
              <Input
                id="invite-name"
                placeholder="Dr. Priya N"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="priya@clinic.org"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as InviteRole)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="doctor">Doctor</option>
                <option value="nutritionist">Nutritionist</option>
                {isPlatformAdmin && <option value="client_admin">Client Admin</option>}
              </select>
            </div>

            <Button type="submit" disabled={inviting} className="gap-2">
              <Mail className="h-4 w-4" />
              {inviting ? 'Sending...' : 'Send invite'}
            </Button>
          </form>

          {message && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                message.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
              }`}
            >
              {message.text}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'all' as const, label: `All (${counts.total})`, color: null },
          { id: 'doctor' as const, label: `Doctors (${counts.doctors})`, color: ROLE_MESSAGE_COLORS.doctor },
          { id: 'nutritionist' as const, label: `Nutritionists (${counts.nutritionists})`, color: ROLE_MESSAGE_COLORS.nutritionist },
          { id: 'client_admin' as const, label: `Admins (${counts.admins})`, color: ROLE_MESSAGE_COLORS.client_admin },
        ]).map((tab) => {
          const isActive = roleFilter === tab.id;
          return (
            <Button
              key={tab.id}
              size="sm"
              variant={isActive ? 'default' : 'outline'}
              onClick={() => setRoleFilter(tab.id)}
              style={
                tab.color
                  ? isActive
                    ? { backgroundColor: tab.color.badgeBg, borderColor: tab.color.badgeBg, color: '#FFFFFF' }
                    : { borderColor: tab.color.border, color: tab.color.text }
                  : undefined
              }
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* Team Table */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Team &amp; pending invites</h2>
          </div>
          <Badge variant="secondary">{filteredTeam.length} shown</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-center">Patients</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredTeam.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-muted-foreground">
                    No team members match this filter.
                  </td>
                </tr>
              ) : (
                filteredTeam.map((member) => {
                  const colors = ROLE_MESSAGE_COLORS[member.role] ?? ROLE_MESSAGE_COLORS.client_admin;
                  const patientCount = assignedCounts[member.id] ?? 0;
                  const canEdit = isPlatformAdmin || member.role !== 'client_admin';
                  return (
                    <tr key={member.id} className="hover:bg-muted/30">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            style={{ backgroundColor: colors.badgeBg }}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          >
                            {(member.full_name || member.email).charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/team/${member.id}`}
                              className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
                            >
                              {formatStaffDisplayName(member.full_name, member.salutation)}
                            </Link>
                            {(member.degree || member.position) && (
                              <p className="truncate text-[11px] font-medium text-muted-foreground">
                                {[member.degree, member.position].filter(Boolean).join(' · ')}
                              </p>
                            )}
                            <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          style={{ backgroundColor: colors.bg, borderColor: colors.border, color: colors.text }}
                        >
                          {ROLE_LABELS[member.role] ?? member.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {member.phone ? (
                          <a href={`tel:${member.phone}`} className="inline-flex items-center gap-1 hover:text-primary hover:underline">
                            <Phone className="h-3 w-3" />
                            {member.phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums">
                        {member.role === 'client_admin' ? (
                          <span className="text-xs text-muted-foreground">All org</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void openManageAssignments(member)}
                            className="inline-flex items-center justify-center rounded-full transition-opacity hover:opacity-80"
                            title="View & manage assigned patients"
                          >
                            <Badge variant={patientCount > 0 ? 'secondary' : 'outline'}>
                              {patientCount}
                            </Badge>
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={member.status === 'active' ? 'secondary' : 'outline'}>
                          {member.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(member)}
                              aria-label={`Edit ${member.full_name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canEdit && member.role !== 'client_admin' && patientCount > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void openManageAssignments(member)}
                              className="h-8 text-xs text-amber-700 hover:text-amber-800"
                            >
                              Unassign
                            </Button>
                          )}
                          {member.status === 'invited' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() =>
                                setTeam((prev) => prev.filter((item) => item.id !== member.id))
                              }
                              aria-label={`Remove invite for ${member.email}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Granular Assigned Patients Modal */}
      {managingStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setManagingStaff(null)}
        >
          <Card
            className="w-full max-w-md border-border shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">Assigned patients</h2>
                <p className="text-xs text-muted-foreground">
                  {managingStaff.full_name} · {ROLE_LABELS[managingStaff.role] ?? managingStaff.role}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setManagingStaff(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardContent className="max-h-96 space-y-2 overflow-y-auto p-4">
              {loadingAssigned ? (
                <p className="py-6 text-center text-xs text-muted-foreground">Loading...</p>
              ) : assignedPatients.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No patients currently assigned.
                </p>
              ) : (
                assignedPatients.map((p) => {
                  const pColor = ROLE_MESSAGE_COLORS[p.role] ?? ROLE_MESSAGE_COLORS.recipient;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          style={{ backgroundColor: pColor.badgeBg }}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        >
                          {(p.full_name || 'P').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{p.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 text-xs text-destructive hover:text-destructive"
                        onClick={() => void handleUnassignOne(p.id, managingStaff.id)}
                      >
                        Unassign
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setEditing(null)}
        >
          <Card
            className="w-full max-w-md border-border shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">Edit staff member</h2>
                <p className="text-xs text-muted-foreground">{editing.email}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setEditing(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardContent className="space-y-4 p-5">
              <div className="grid grid-cols-[110px_1fr] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-sal">Salutation</Label>
                  <select
                    id="edit-staff-sal"
                    value={editSalutation}
                    onChange={(e) => setEditSalutation(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">None</option>
                    {SALUTATION_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-name">Full name</Label>
                  <Input
                    id="edit-staff-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-degree">Degree / Credentials</Label>
                  <Input
                    id="edit-staff-degree"
                    placeholder="e.g. MD, DM"
                    value={editDegree}
                    onChange={(e) => setEditDegree(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-position">Position / Title</Label>
                  <Input
                    id="edit-staff-position"
                    placeholder="e.g. Senior Hepatologist"
                    value={editPosition}
                    onChange={(e) => setEditPosition(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-staff-phone">Phone (E.164)</Label>
                <Input
                  id="edit-staff-phone"
                  type="tel"
                  placeholder="e.g. +919876543210"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-staff-role">Role</Label>
                <select
                  id="edit-staff-role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as InviteRole)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="doctor">Doctor</option>
                  <option value="nutritionist">Nutritionist</option>
                  {isPlatformAdmin && <option value="client_admin">Client Admin</option>}
                </select>
              </div>

              {editError && <p className="text-xs font-medium text-destructive">{editError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button size="sm" disabled={editSaving} onClick={() => void handleSaveEdit()}>
                  {editSaving ? 'Saving...' : 'Save changes'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
