'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, Label } from '@livfit/ui';
import { isSupabaseConfigured, supabase, type Organization } from '@livfit/lib';
import { Building2, Plus } from 'lucide-react';

const INITIAL_ORGS: Organization[] = [
  {
    id: 'org-1',
    name: 'Apex Liver Center',
    slug: 'apex-liver-center',
    is_active: true,
    created_at: '2026-11-01',
    updated_at: '2026-11-01',
  },
];

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>(isSupabaseConfigured ? [] : INITIAL_ORGS);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      const { data, error: dbError } = await supabase
        .from('organizations')
        .select('id, name, slug, is_active, created_at, updated_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (!active) return;
      if (dbError) setError(dbError.message);
      else setOrgs((data ?? []) as Organization[]);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    setCreating(true);
    setError(null);
    try {
      if (!isSupabaseConfigured) {
        setOrgs((prev) => [
          {
            id: `org-${Date.now()}`,
            name: trimmed,
            slug,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setName('');
        return;
      }

      const { data, error: dbError } = await supabase
        .from('organizations')
        .insert({ name: trimmed, slug, is_active: true })
        .select()
        .single();
      if (dbError) {
        setError(dbError.message);
        return;
      }
      setOrgs((prev) => [data as Organization, ...prev]);
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create organization.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Organizations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Platform Admin view — create and manage hospital/clinic client tenants.
        </p>
      </div>

      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-6 py-4">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Add client organization</h2>
        </div>
        <CardContent className="p-6">
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="org-name">Clinic / Hospital name</Label>
              <Input
                id="org-name"
                placeholder="e.g. City Transplant Institute"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={creating} className="gap-2">
              <Plus className="h-4 w-4" />
              {creating ? 'Creating...' : 'Create organization'}
            </Button>
          </form>
          {error && (
            <p className="mt-3 text-xs text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">Client tenants</h2>
          <Badge variant="secondary">{orgs.length} total</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Slug</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {orgs.map((org) => (
                <tr key={org.id} className="hover:bg-muted/30">
                  <td className="px-6 py-3 font-medium text-foreground">{org.name}</td>
                  <td className="px-6 py-3 font-mono text-xs text-muted-foreground">{org.slug}</td>
                  <td className="px-6 py-3 text-right">
                    <Badge variant={org.is_active ? 'secondary' : 'outline'}>
                      {org.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
