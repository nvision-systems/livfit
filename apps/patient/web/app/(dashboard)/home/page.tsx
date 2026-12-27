'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, Label } from '@livfit/ui';
import { HomeProgressCard } from '../../../components/HomeProgressCard';
import {
  checkinsRepo,
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  foodLogsRepo,
  isSupabaseConfigured,
  RED_FLAG_SYMPTOMS,
  supabase,
  SYMPTOM_OPTIONS,
  type UserOverview,
} from '@livfit/lib';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  MessageSquare,
  Phone,
  Utensils,
  X,
} from 'lucide-react';

export default function PatientHomePage() {
  const [name, setName] = useState(isSupabaseConfigured ? 'Patient' : 'Arun');
  const [roleLabel, setRoleLabel] = useState('Recipient');
  const [weeksPostOp, setWeeksPostOp] = useState<number | null>(isSupabaseConfigured ? null : 6);
  const [targets, setTargets] = useState(DEFAULT_DAILY_TARGET);
  const [calories, setCalories] = useState(isSupabaseConfigured ? 0 : 1635);
  const [protein, setProtein] = useState(isSupabaseConfigured ? 0 : 51);
  const [salt, setSalt] = useState(isSupabaseConfigured ? 0 : 4.9);
  const [fluid, setFluid] = useState(isSupabaseConfigured ? 0 : 740);
  const [workoutsDone, setWorkoutsDone] = useState(isSupabaseConfigured ? 0 : 3);
  const [workoutsTarget, setWorkoutsTarget] = useState(5);
  const [meldScore, setMeldScore] = useState<number | null>(isSupabaseConfigured ? null : 14);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [checkinWeight, setCheckinWeight] = useState('');
  const [checkinTemp, setCheckinTemp] = useState('');
  const [checkinSaved, setCheckinSaved] = useState(false);
  const [checkinSaving, setCheckinSaving] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [emergencyContact, setEmergencyContact] = useState<string | null>(
    isSupabaseConfigured ? null : '+919876500000'
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        setCurrentUserId(me.user.id);
        const [{ data: overview }, { data: profileRow }, targetRow, dailyRows, todayCheckin] = await Promise.all([
          supabase
            .from('v_user_overview')
            .select('full_name, role, weeks_since_surgery, latest_meld_score, workouts_this_week, weekly_workout_target')
            .eq('id', me.user.id)
            .maybeSingle(),
          supabase.from('profiles').select('emergency_contact').eq('id', me.user.id).maybeSingle(),
          dailyTargetsRepo.getForUser(me.user.id),
          foodLogsRepo.getDailyTotals(me.user.id, today, today),
          checkinsRepo.getByDate(me.user.id, today).catch(() => null),
        ]);
        if (!active) return;
        if (profileRow?.emergency_contact) {
          setEmergencyContact(String(profileRow.emergency_contact));
        }
        if (todayCheckin) {
          setSymptoms(todayCheckin.symptoms ?? []);
          setCheckinWeight(todayCheckin.weight_kg != null ? String(todayCheckin.weight_kg) : '');
          setCheckinTemp(todayCheckin.temperature_c != null ? String(todayCheckin.temperature_c) : '');
          setCheckinSaved(true);
        }
        const ov = overview as UserOverview | null;
        if (ov) {
          setName(ov.full_name?.split(' ')[0] || 'Patient');
          setRoleLabel(ov.role === 'donor' ? 'Donor' : 'Recipient');
          setWeeksPostOp(ov.weeks_since_surgery);
          setWorkoutsDone(ov.workouts_this_week ?? 0);
          setWorkoutsTarget(ov.weekly_workout_target ?? 5);
          setMeldScore(ov.latest_meld_score);
        }
        if (targetRow) {
          setTargets({
            calories_kcal: Number(targetRow.calories_kcal),
            protein_g: Number(targetRow.protein_g),
            carbs_g: Number(targetRow.carbs_g),
            fat_g: Number(targetRow.fat_g),
            salt_g: Number(targetRow.salt_g),
            fluid_ml: Number(targetRow.fluid_ml),
          });
        }
        const todayDiet = dailyRows[0];
        if (todayDiet) {
          setCalories(Math.round(Number(todayDiet.calories_kcal ?? 0)));
          setProtein(Math.round(Number(todayDiet.protein_g ?? 0) * 10) / 10);
          setSalt(Math.round(Number(todayDiet.salt_g ?? 0) * 10) / 10);
          setFluid(Math.round(Number(todayDiet.fluid_ml ?? 0)));
        }
      } catch (err) {
        console.error('Failed to load patient home:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const toggleSymptom = (val: string) => {
    setCheckinSaved(false);
    setSymptoms((prev) => (prev.includes(val) ? prev.filter((s) => s !== val) : [...prev, val]));
  };

  const handleSaveCheckin = async () => {
    const wNum = parseFloat(checkinWeight);
    const tNum = parseFloat(checkinTemp);
    const hasRedFlag =
      symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s)) || (Number.isFinite(tNum) && tNum >= 38.0);
    if (!isSupabaseConfigured) {
      setCheckinSaved(true);
      return;
    }
    setCheckinSaving(true);
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      await checkinsRepo.upsert({
        user_id: me.user.id,
        checkin_date: todayIso,
        weight_kg: Number.isFinite(wNum) && wNum > 0 ? wNum : null,
        temperature_c: Number.isFinite(tNum) && tNum >= 34 && tNum <= 43 ? tNum : null,
        symptoms,
        has_red_flag: hasRedFlag,
      });
      setCheckinSaved(true);
    } catch (err) {
      console.error('Failed to save daily check-in:', err);
    } finally {
      setCheckinSaving(false);
    }
  };

  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(100, Math.max(0, Math.round((val / max) * 100))) : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Hello, {name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {roleLabel}
            {weeksPostOp != null ? ` · Post-op Week ${weeksPostOp}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {meldScore != null && (
            <Badge variant="outline">
              MELD-Na {meldScore}
            </Badge>
          )}
          <Button
            size="sm"
            onClick={() => {
              setSosOpen(true);
              if (isSupabaseConfigured) {
                void supabase.auth.getUser().then(({ data: me }) => {
                  if (!me.user) return;
                  void supabase
                    .from('profiles')
                    .select('emergency_contact')
                    .eq('id', me.user.id)
                    .maybeSingle()
                    .then(({ data }) => {
                      setEmergencyContact(data?.emergency_contact ? String(data.emergency_contact) : null);
                    });
                });
              }
            }}
            className="rounded-full bg-rose-700 px-3.5 text-xs font-extrabold tracking-wider text-white hover:bg-rose-800"
          >
            SOS
          </Button>
        </div>
      </div>

      {/* Today's Nutrition Card */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Today&apos;s Nutrition
                </h2>
                <p className="text-xs text-muted-foreground">
                  {calories} / {targets.calories_kcal} kcal
                </p>
              </div>
            </div>
            <Link
              href="/nutrition"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              Log meal <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${pct(calories, targets.calories_kcal)}%` }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                label: 'Protein',
                value: `${protein} g`,
                sub: `of ${targets.protein_g} g`,
                percent: pct(protein, targets.protein_g),
                bar: 'bg-emerald-600',
              },
              {
                label: 'Salt limit',
                value: `${salt} g`,
                sub: `max ${targets.salt_g} g`,
                percent: pct(salt, targets.salt_g),
                bar: 'bg-amber-600',
              },
              {
                label: 'Fluid',
                value: `${fluid} ml`,
                sub: `of ${targets.fluid_ml} ml`,
                percent: pct(fluid, targets.fluid_ml),
                bar: 'bg-sky-600',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="space-y-2 rounded-xl border border-border/60 bg-muted/40 p-4"
              >
                <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                <p className="text-xl font-bold text-foreground tabular-nums">{item.value}</p>
                <p className="text-xs text-muted-foreground">{item.sub}</p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${item.bar}`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Workouts & Quick Actions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Dumbbell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Workouts this week
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {workoutsDone} of {workoutsTarget} sessions completed
                  </p>
                </div>
              </div>
              <Badge variant="secondary">
                {workoutsDone}/{workoutsTarget}
              </Badge>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${pct(workoutsDone, workoutsTarget)}%` }}
              />
            </div>

            <Link href="/workouts" className="block">
              <Button variant="secondary" className="w-full">
                Browse YouTube workouts
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardContent className="grid h-full grid-cols-3 gap-2 p-4 sm:gap-3 sm:p-6">
            {[
              { href: '/nutrition', label: 'Log food', sub: '5 meal slots', icon: Utensils },
              { href: '/profile', label: 'MELD-Na', sub: 'Update labs', icon: Activity },
              { href: '/messages', label: 'Ask staff', sub: 'Get help', icon: MessageSquare },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-xl border border-border bg-background p-3 transition-colors hover:bg-muted/50 sm:gap-3 sm:p-4"
              >
                <action.icon className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">{action.label}</p>
                  <p className="text-xs text-muted-foreground">{action.sub}</p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Daily Check-in (Symptom Red-Flags) */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s))
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-secondary text-primary'
                }`}
              >
                {symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s)) ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Daily check-in</h2>
                <p className="text-xs text-muted-foreground">
                  Tap any symptoms today so your care team can act early.
                </p>
              </div>
            </div>
            {checkinSaved && <Badge variant="secondary">Saved today</Badge>}
          </div>

          <div className="flex flex-wrap gap-2">
            {SYMPTOM_OPTIONS.map((opt) => {
              const active = symptoms.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleSymptom(opt.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? opt.redFlag
                        ? 'border-rose-700 bg-rose-700 text-white'
                        : 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-muted/50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1">
              <Label htmlFor="checkin-weight" className="text-xs">Weight today (kg)</Label>
              <Input
                id="checkin-weight"
                type="number"
                step="0.1"
                placeholder="Optional"
                value={checkinWeight}
                onChange={(e) => {
                  setCheckinWeight(e.target.value);
                  setCheckinSaved(false);
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="checkin-temp" className="text-xs">Temp (°C)</Label>
              <Input
                id="checkin-temp"
                type="number"
                step="0.1"
                placeholder="e.g. 36.8"
                value={checkinTemp}
                onChange={(e) => {
                  setCheckinTemp(e.target.value);
                  setCheckinSaved(false);
                }}
              />
            </div>
            <Button disabled={checkinSaving} onClick={() => void handleSaveCheckin()}>
              {checkinSaving ? 'Saving...' : 'Save check-in'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Progress & Trends (moved from Diet & Workouts) */}
      <HomeProgressCard userId={currentUserId} />

      {/* Recovery Guides & Blog Link */}
      <Link
        href="/blog"
        className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-white px-5 py-4 shadow-sm transition hover:border-primary/30"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Recovery Guides &amp; Blog</p>
            <p className="text-xs text-muted-foreground">Read tips from your care team</p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>

      {/* Hydration Notice */}
      <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm text-sky-900">
        <Droplets className="h-5 w-5 shrink-0 text-sky-700" />
        <p>
          You have <strong>{Math.max(0, targets.fluid_ml - fluid)} ml</strong> of fluid
          remaining today and{' '}
          <strong>{Math.max(0, targets.salt_g - salt).toFixed(1)} g</strong> left under
          your salt limit.
        </p>
      </div>

      {/* Emergency SOS Modal */}
      {sosOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => setSosOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Emergency Help (SOS)</h2>
              </div>
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-slate-600">
              Seek immediate care for high fever, severe belly pain, yellowing skin/eyes,
              confusion, sudden swelling, or vomiting blood.
            </p>

            <div className="space-y-2.5">
              <a
                href="tel:112"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white hover:bg-rose-800"
              >
                <Phone className="h-4 w-4" /> Call Emergency (112)
              </a>

              {emergencyContact ? (
                <a
                  href={`tel:${emergencyContact}`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100"
                >
                  <Phone className="h-4 w-4" /> Call Emergency Contact ({emergencyContact})
                </a>
              ) : (
                <Link
                  href="/profile"
                  onClick={() => setSosOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Phone className="h-4 w-4" /> Add Emergency Contact in Profile
                </Link>
              )}

              <Link
                href="/messages"
                onClick={() => setSosOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-secondary px-4 py-2.5 text-sm font-semibold text-primary hover:opacity-90"
              >
                <MessageSquare className="h-4 w-4" /> Message Care Team
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
