'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Card, CardContent } from '@livfit/ui';
import {
  formatStaffDisplayName,
  isSupabaseConfigured,
  ROLE_LABELS,
  ROLE_MESSAGE_COLORS,
  supabase,
} from '@livfit/lib';
import { ArrowLeft, Mail, Phone, Users } from 'lucide-react';

interface StaffDetail {
  id: string;
  full_name: string;
  salutation: string | null;
  degree: string | null;
  position: string | null;
  email: string;
  phone: string | null;
  role: string;
}

export default function TeamMemberDetailPage() {
  const params = useParams<{ id: string }>();
  const [member, setMember] = useState<StaffDetail | null>(null);
  const [assignedCount, setAssignedCount] = useState<number>(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !params.id) return;
    let active = true;
    (async () => {
      try {
        const [{ data: profile }, { count }] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, full_name, salutation, degree, position, email, phone, role')
            .eq('id', params.id)
            .maybeSingle(),
          supabase
            .from('patient_assignments')
            .select('id', { count: 'exact', head: true })
            .eq('staff_id', params.id),
        ]);
        if (!active) return;
        setMember((profile as StaffDetail | null) ?? null);
        setAssignedCount(count ?? 0);
      } catch (err) {
        console.error('Failed to load team member:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  const colors =
    ROLE_MESSAGE_COLORS[member?.role ?? 'doctor'] ?? ROLE_MESSAGE_COLORS.client_admin;

  return (
    <div className="space-y-6 pb-10">
      <Link
        href="/team"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Team &amp; Invites
      </Link>

      {loading ? (
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Loading team member...
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-border/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4">
                <div
                  style={{ backgroundColor: colors.badgeBg }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
                >
                  {(member?.full_name || member?.email || 'S').charAt(0).toUpperCase()}
                </div>
                <div className="space-y-0.5">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    {member
                      ? formatStaffDisplayName(member.full_name, member.salutation)
                      : `Team Member (${params.id})`}
                  </h1>
                  {member && (member.degree || member.position) && (
                    <p className="text-sm font-medium text-muted-foreground">
                      {[member.degree, member.position].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                    {member?.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" /> {member.email}
                      </span>
                    )}
                    {member?.phone && (
                      <a
                        href={`tel:${member.phone}`}
                        className="inline-flex items-center gap-1 hover:text-primary hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" /> {member.phone}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {member && (
                  <Badge
                    variant="outline"
                    style={{
                      backgroundColor: colors.bg,
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  >
                    {ROLE_LABELS[member.role] ?? member.role}
                  </Badge>
                )}
                <Badge variant="secondary" className="gap-1">
                  <Users className="h-3 w-3" /> {assignedCount} assigned
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="border-dashed border-border shadow-none">
            <CardContent className="p-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                Staff activity &amp; analytics coming soon
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use Team &amp; Invites to edit credentials or manage assigned patients.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
