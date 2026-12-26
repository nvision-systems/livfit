'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, CardContent, DateInput, Label } from '@livfit/ui';
import {
  isSupabaseConfigured,
  ROLE_MESSAGE_COLORS,
  supabase,
} from '@livfit/lib';
import { Check, HeartHandshake, Leaf } from 'lucide-react';

type PatientRole = 'recipient' | 'donor';

export default function OnboardingSetupPage() {
  const router = useRouter();
  const [role, setRole] = useState<PatientRole>('recipient');
  const [surgeryDate, setSurgeryDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('role, surgery_date')
          .eq('id', me.user.id)
          .maybeSingle();
        if (!active || !profile) return;
        if (profile.role === 'donor' || profile.role === 'recipient') {
          setRole(profile.role);
        }
        if (profile.surgery_date) {
          setSurgeryDate(profile.surgery_date as string);
        }
      } catch (err) {
        console.error('Failed to load onboarding state:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleContinue = async () => {
    const trimmedDate = surgeryDate.trim();
    if (trimmedDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setError('Please pick a valid surgery date.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { error: updateErr } = await supabase
            .from('profiles')
            .update({
              role,
              surgery_date: trimmedDate || null,
              onboarding_completed: true,
            })
            .eq('id', userData.user.id);
          if (updateErr) {
            setError(updateErr.message);
            return;
          }
        }
      }
      router.replace('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      data-role={role}
      className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-xl flex-col justify-center py-8"
    >
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Tell us about you
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Confirm your role and optional surgery date so we can tailor your nutrition targets, workouts, and theme.
        </p>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-6 p-6">
          {/* Role Selector Cards */}
          <div className="space-y-3">
            <Label>Your role</Label>
            <div className="grid gap-3">
              {(
                [
                  {
                    id: 'recipient' as const,
                    title: 'Recipient',
                    subtitle: 'Preparing for or recovering after liver transplant',
                    icon: Leaf,
                  },
                  {
                    id: 'donor' as const,
                    title: 'Donor',
                    subtitle: 'Supporting a transplant through living liver donation',
                    icon: HeartHandshake,
                  },
                ]
              ).map((option) => {
                const selected = role === option.id;
                const colors = ROLE_MESSAGE_COLORS[option.id];
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setRole(option.id)}
                    style={
                      selected
                        ? { borderColor: colors.badgeBg, backgroundColor: colors.bg }
                        : undefined
                    }
                    className={`flex w-full items-center gap-4 rounded-xl border-2 p-4 text-left transition-colors ${
                      selected ? '' : 'border-border bg-card hover:bg-muted/40'
                    }`}
                  >
                    <div
                      style={{
                        backgroundColor: selected ? colors.badgeBg : undefined,
                        color: selected ? '#FFFFFF' : colors.text,
                      }}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        selected ? '' : 'bg-muted'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-foreground">{option.title}</p>
                      <p className="text-xs text-muted-foreground">{option.subtitle}</p>
                    </div>
                    {selected && (
                      <Check className="h-5 w-5 shrink-0" style={{ color: colors.badgeBg }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Surgery Date */}
          <div className="space-y-1.5">
            <Label htmlFor="onboarding-surgery-date">Surgery date (optional)</Label>
            <DateInput
              id="onboarding-surgery-date"
              value={surgeryDate}
              onChange={setSurgeryDate}
            />
            <p className="text-xs text-muted-foreground">
              Used to calculate your recovery week and filter safe workout videos.
            </p>
          </div>

          {error && <p className="text-xs font-medium text-destructive">{error}</p>}

          <Button
            type="button"
            disabled={saving}
            onClick={handleContinue}
            className="w-full"
          >
            {saving ? 'Saving...' : 'Continue to Home'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
