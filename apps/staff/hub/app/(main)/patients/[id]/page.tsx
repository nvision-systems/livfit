'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, DateInput, Input, Label } from '@livfit/ui';
import {
  assignedWorkoutsRepo,
  assignmentsRepo,
  calculateAge,
  calculateBmi,
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  dietPlansRepo,
  dietPlanTemplatesRepo,
  foodLibraryRepo,
  foodLogsRepo,
  formatDietPlanLabel,
  formatDisplayDate,
  formatDuration,
  getDietPlanProgress,
  isSupabaseConfigured,
  MEAL_TYPE_OPTIONS,
  mealPlanRepo,
  supabase,
  workoutLogsRepo,
  workoutPlanTemplatesRepo,
  workoutVideosRepo,
  type AssignedWorkout,
  type DietDailyTotals,
  type DietPlanTemplate,
  type DietPlanRecord,
  type FoodLibraryItem,
  type FoodLog,
  type MealPlanItem,
  type MealType,
  type UserOverview,
  type WorkoutLogRecord,
  type WorkoutPlanTemplate,
  type WorkoutVideo,
} from '@livfit/lib';
import { ArrowLeft, Phone, Plus, Printer, Save, Trash2, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type MainTab = 'summary' | 'diet' | 'workout';
type Period = 'daily' | 'weekly' | 'monthly';

const MEAL_ROWS = [
  { meal: 'Breakfast', foods: 'Idli × 3, Sambar (bowl) × 1', kcal: 310, protein: 12 },
  { meal: 'Morning snack', foods: 'Biscuits × 5, Buttermilk (glass) × 1', kcal: 265, protein: 5 },
  { meal: 'Lunch', foods: 'Curd rice (bowl) × 1', kcal: 320, protein: 9 },
  { meal: 'Evening snack', foods: 'Samosa × 1', kcal: 260, protein: 4 },
  { meal: 'Dinner', foods: 'Pasta (bowl) × 1, Sprouts (bowl) × 1', kcal: 480, protein: 21 },
];

const WORKOUT_ROWS = [
  { title: 'Full body recovery flow', intensity: 'Medium', duration: '25 min', status: 'Done' },
  { title: 'Guided dumbbell curls', intensity: 'Easy', duration: '10 min', status: 'Done' },
];

const DIET_WEEKLY_DATA = [
  { label: 'Mon', kcal: 1950 },
  { label: 'Tue', kcal: 2100 },
  { label: 'Wed', kcal: 1820 },
  { label: 'Thu', kcal: 2040 },
  { label: 'Fri', kcal: 1635 },
  { label: 'Sat', kcal: 1980 },
  { label: 'Sun', kcal: 2150 },
];

const DIET_MONTHLY_DATA = [
  { label: 'Wk 1', kcal: 1910 },
  { label: 'Wk 2', kcal: 2050 },
  { label: 'Wk 3', kcal: 1980 },
  { label: 'Wk 4', kcal: 1950 },
];

const WORKOUT_WEEKLY_DATA = [
  { label: 'Mon', mins: 25 },
  { label: 'Tue', mins: 0 },
  { label: 'Wed', mins: 30 },
  { label: 'Thu', mins: 15 },
  { label: 'Fri', mins: 0 },
  { label: 'Sat', mins: 20 },
  { label: 'Sun', mins: 10 },
];

const WORKOUT_MONTHLY_DATA = [
  { label: 'Wk 1', mins: 70 },
  { label: 'Wk 2', mins: 95 },
  { label: 'Wk 3', mins: 80 },
  { label: 'Wk 4', mins: 100 },
];

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const [tab, setTab] = useState<MainTab>('summary');
  const [period, setPeriod] = useState<Period>('daily');
  const [doctors, setDoctors] = useState<{ id: string; full_name: string; email: string }[]>([]);
  const [nutritionists, setNutritionists] = useState<{ id: string; full_name: string; email: string }[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedNutritionist, setSelectedNutritionist] = useState('');
  const [orgId, setOrgId] = useState<string | null>(null);
  const [patientPhone, setPatientPhone] = useState<string | null>(null);
  const [emergencyContact, setEmergencyContact] = useState<string | null>(null);
  const [patientVitals, setPatientVitals] = useState<{
    gender: string | null;
    date_of_birth: string | null;
    blood_group: string | null;
    height_cm: number | null;
    weight_kg: number | null;
  } | null>(null);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignMsg, setAssignMsg] = useState<string | null>(null);
  const [targets, setTargets] = useState(DEFAULT_DAILY_TARGET);
  const [targetSaving, setTargetSaving] = useState(false);
  const [targetMsg, setTargetMsg] = useState<string | null>(null);
  const [patientOverview, setPatientOverview] = useState<UserOverview | null>(null);
  const [todayDiet, setTodayDiet] = useState<DietDailyTotals | null>(null);
  const [todayLogs, setTodayLogs] = useState<FoodLog[]>([]);
  const [todayWorkouts, setTodayWorkouts] = useState<WorkoutLogRecord[]>([]);
  const [dietWeeklyChart, setDietWeeklyChart] = useState(isSupabaseConfigured ? [] as { label: string; kcal: number }[] : DIET_WEEKLY_DATA);
  const [dietMonthlyChart, setDietMonthlyChart] = useState(isSupabaseConfigured ? [] as { label: string; kcal: number }[] : DIET_MONTHLY_DATA);
  const [workoutWeeklyChart, setWorkoutWeeklyChart] = useState(isSupabaseConfigured ? [] as { label: string; mins: number }[] : WORKOUT_WEEKLY_DATA);
  const [workoutMonthlyChart, setWorkoutMonthlyChart] = useState(isSupabaseConfigured ? [] as { label: string; mins: number }[] : WORKOUT_MONTHLY_DATA);
  const [foodLibrary, setFoodLibrary] = useState<FoodLibraryItem[]>([]);
  const [mealPlan, setMealPlan] = useState<MealPlanItem[]>([]);
  const [activePlan, setActivePlan] = useState<DietPlanRecord | null>(null);
  const [templates, setTemplates] = useState<DietPlanTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanEnd, setNewPlanEnd] = useState('');
  const [planMealType, setPlanMealType] = useState<MealType>('breakfast');
  const [planFoodId, setPlanFoodId] = useState('');
  const [planQty, setPlanQty] = useState('1');
  const [planMsg, setPlanMsg] = useState<string | null>(null);
  const [weeklyWorkoutTarget, setWeeklyWorkoutTarget] = useState(5);
  const [workoutTargetMsg, setWorkoutTargetMsg] = useState<string | null>(null);
  const [workoutLibrary, setWorkoutLibrary] = useState<WorkoutVideo[]>([]);
  const [workoutTemplates, setWorkoutTemplates] = useState<WorkoutPlanTemplate[]>([]);
  const [selectedWorkoutTplId, setSelectedWorkoutTplId] = useState('');
  const [assignedWorkouts, setAssignedWorkouts] = useState<AssignedWorkout[]>([]);
  const [assignVideoId, setAssignVideoId] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || !params.id) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      try {
        const [
          { data: patient },
          { data: overview },
          docList,
          nutList,
          existing,
          currentTargets,
          logsToday,
          dietDaily,
          dietWeekly,
          dietMonthly,
          workoutsToday,
          workoutWeekly,
          workoutMonthly,
          foods,
          assignedPlan,
          currentDietPlan,
          tplList,
          videoList,
          wTplList,
          assignedWList,
        ] = await Promise.all([
          supabase.from('profiles').select('organization_id, phone, emergency_contact, gender, date_of_birth, blood_group, height_cm, weight_kg').eq('id', params.id).maybeSingle(),
          supabase.from('v_user_overview').select('*').eq('id', params.id).maybeSingle(),
          assignmentsRepo.listStaff('doctor'),
          assignmentsRepo.listStaff('nutritionist'),
          assignmentsRepo.listForPatient(params.id),
          dailyTargetsRepo.getForUser(params.id),
          foodLogsRepo.listByDate(params.id, today),
          foodLogsRepo.getDailyTotals(params.id, today, today),
          foodLogsRepo.getWeeklyTotals(params.id, 7),
          foodLogsRepo.getMonthlyTotals(params.id, 6),
          workoutLogsRepo.listByDate(params.id, today),
          workoutLogsRepo.getWeeklyTotals(params.id, 7),
          workoutLogsRepo.getMonthlyTotals(params.id, 6),
          foodLibraryRepo.list(),
          mealPlanRepo.listForPatient(params.id),
          dietPlansRepo.getActiveForPatient(params.id),
          dietPlanTemplatesRepo.list(),
          workoutVideosRepo.list(),
          workoutPlanTemplatesRepo.list().catch(() => []),
          assignedWorkoutsRepo.listForPatient(params.id),
        ]);
        if (!active) return;
        setFoodLibrary(foods);
        setPlanFoodId((cur) => cur || foods[0]?.id || '');
        setMealPlan(assignedPlan);
        setActivePlan(currentDietPlan);
        setTemplates(tplList);
        setSelectedTemplateId((cur) => cur || tplList[0]?.id || '');
        setWorkoutLibrary(videoList);
        setWorkoutTemplates(wTplList);
        setSelectedWorkoutTplId((cur) => cur || wTplList[0]?.id || '');
        setAssignVideoId((cur) => cur || videoList[0]?.id || '');
        setAssignedWorkouts(assignedWList);
        setPatientOverview((overview as UserOverview) ?? null);
        if ((overview as UserOverview | null)?.weekly_workout_target != null) {
          setWeeklyWorkoutTarget(Number((overview as UserOverview).weekly_workout_target));
        }
        setTodayLogs(logsToday);
        setTodayDiet(dietDaily[0] ?? null);
        setTodayWorkouts(workoutsToday);
        setDietWeeklyChart(
          dietWeekly
            .slice()
            .reverse()
            .map((w) => ({ label: w.week_start.slice(5), kcal: Math.round(Number(w.avg_calories_kcal)) }))
        );
        setDietMonthlyChart(
          dietMonthly
            .slice()
            .reverse()
            .map((m) => ({ label: m.month_start.slice(0, 7), kcal: Math.round(Number(m.avg_calories_kcal)) }))
        );
        setWorkoutWeeklyChart(
          workoutWeekly
            .slice()
            .reverse()
            .map((w) => ({ label: w.week_start.slice(5), mins: Math.round(Number(w.total_duration_secs) / 60) }))
        );
        setWorkoutMonthlyChart(
          workoutMonthly
            .slice()
            .reverse()
            .map((m) => ({ label: m.month_start.slice(0, 7), mins: Math.round(Number(m.total_duration_secs) / 60) }))
        );
        if (currentTargets) {
          setTargets({
            calories_kcal: Number(currentTargets.calories_kcal),
            protein_g: Number(currentTargets.protein_g),
            carbs_g: Number(currentTargets.carbs_g),
            fat_g: Number(currentTargets.fat_g),
            salt_g: Number(currentTargets.salt_g),
            fluid_ml: Number(currentTargets.fluid_ml),
          });
        }
        const patientOrgId = (patient?.organization_id as string | null) ?? null;
        setOrgId(patientOrgId);
        setPatientPhone((patient?.phone as string | null) ?? null);
        setEmergencyContact((patient?.emergency_contact as string | null) ?? null);
        setPatientVitals(
          patient
            ? {
                gender: (patient.gender as string | null) ?? null,
                date_of_birth: (patient.date_of_birth as string | null) ?? null,
                blood_group: (patient.blood_group as string | null) ?? null,
                height_cm: patient.height_cm != null ? Number(patient.height_cm) : null,
                weight_kg: patient.weight_kg != null ? Number(patient.weight_kg) : null,
              }
            : null
        );
        const scopedDocs = patientOrgId
          ? docList.filter((d) => d.organization_id === patientOrgId)
          : docList;
        const scopedNuts = patientOrgId
          ? nutList.filter((n) => n.organization_id === patientOrgId)
          : nutList;
        setDoctors(scopedDocs);
        setNutritionists(scopedNuts);
        const existingIds = new Set(existing.map((a) => a.staff_id));
        setSelectedDoctor(scopedDocs.find((d) => existingIds.has(d.id))?.id ?? '');
        setSelectedNutritionist(scopedNuts.find((n) => existingIds.has(n.id))?.id ?? '');
      } catch (err) {
        console.error('Failed to load patient details:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.id]);

  const saveAssignments = async () => {
    if (!orgId) {
      setAssignMsg('Assign this patient to an organization first.');
      return;
    }
    setAssignSaving(true);
    setAssignMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      await assignmentsRepo.replaceForPatient({
        patientId: params.id,
        organizationId: orgId,
        staffIds: [selectedDoctor, selectedNutritionist],
        assignedBy: me.user?.id ?? null,
      });
      setAssignMsg('Care team saved.');
    } catch (err) {
      setAssignMsg(err instanceof Error ? err.message : 'Unable to save assignments.');
    } finally {
      setAssignSaving(false);
    }
  };

  const saveTargets = async () => {
    setTargetSaving(true);
    setTargetMsg(null);
    try {
      if (isSupabaseConfigured) {
        await dailyTargetsRepo.upsertForUser(params.id, targets);
      }
      setTargetMsg('Nutrition targets saved.');
    } catch (err) {
      setTargetMsg(err instanceof Error ? err.message : 'Unable to save targets.');
    } finally {
      setTargetSaving(false);
    }
  };

  const addPlanItem = async () => {
    const food = foodLibrary.find((f) => f.id === planFoodId);
    const qty = parseFloat(planQty) || 1;
    if (!food || qty <= 0) return;
    setPlanMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      const created = await mealPlanRepo.addItem({
        patient_id: params.id,
        plan_id: activePlan?.id ?? null,
        meal_type: planMealType,
        food_id: food.id,
        food_name_snapshot: food.name,
        serving_unit_snapshot: food.serving_unit,
        quantity: qty,
        assigned_by: me.user?.id ?? null,
      });
      setMealPlan((prev) => [...prev, created]);
      setPlanMsg(`Assigned ${food.name} × ${qty} to ${planMealType.replace('_', ' ')}.`);
    } catch (err) {
      setPlanMsg(err instanceof Error ? err.message : 'Unable to assign meal item.');
    }
  };

  const startNewDietPlan = async () => {
    const trimmed = newPlanName.trim();
    if (!trimmed) return;
    setPlanMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      const created = await dietPlansRepo.startNewPlan({
        patient_id: params.id,
        name: trimmed,
        end_date: newPlanEnd || null,
        created_by: me.user?.id ?? null,
      });
      setActivePlan(created);
      setNewPlanName('');
      setNewPlanEnd('');
      setPlanMsg(`Started new diet plan: ${created.name}`);
    } catch (err) {
      setPlanMsg(err instanceof Error ? err.message : 'Unable to start diet plan.');
    }
  };

  const extendActivePlan = async (days: number) => {
    if (!activePlan) return;
    setPlanMsg(null);
    try {
      const updated = await dietPlansRepo.extendPlan(activePlan.id, activePlan.end_date, days);
      setActivePlan(updated);
      setPlanMsg(`Extended plan by ${days} days (ends ${formatDisplayDate(updated.end_date)}).`);
    } catch (err) {
      setPlanMsg(err instanceof Error ? err.message : 'Unable to extend plan.');
    }
  };

  const applyTemplateToPatient = async () => {
    const tpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tpl) return;
    setPlanMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      const { plan, items } = await dietPlanTemplatesRepo.applyToPatient({
        template: tpl,
        patientId: params.id,
        assignedBy: me.user?.id ?? null,
      });
      setActivePlan(plan);
      setMealPlan((prev) => [...prev, ...items]);
      setPlanMsg(`Applied template "${tpl.name}" (${items.length} items).`);
    } catch (err) {
      setPlanMsg(err instanceof Error ? err.message : 'Unable to apply template.');
    }
  };

  const saveWorkoutTarget = async () => {
    setWorkoutTargetMsg(null);
    const val = Math.max(1, Math.min(14, Math.round(weeklyWorkoutTarget || 5)));
    setWeeklyWorkoutTarget(val);
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('profiles')
          .update({ weekly_workout_target: val })
          .eq('id', params.id);
        if (error) throw error;
      }
      setPatientOverview((prev) => (prev ? { ...prev, weekly_workout_target: val } : prev));
      setWorkoutTargetMsg(`Saved: ${val} workouts/week`);
    } catch (err) {
      setWorkoutTargetMsg(err instanceof Error ? err.message : 'Unable to save target.');
    }
  };

  const assignWorkoutToPatient = async () => {
    const video = workoutLibrary.find((v) => v.id === assignVideoId);
    if (!video) return;
    setWorkoutTargetMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      const created = await assignedWorkoutsRepo.add({
        patient_id: params.id,
        video_id: video.id,
        video_title_snapshot: video.title,
        description: video.description ?? null,
        category_snapshot: video.category,
        intensity_snapshot: video.intensity,
        duration_secs: video.duration_secs,
        video_url_snapshot: video.video_url,
        assigned_by: me.user?.id ?? null,
      });
      setAssignedWorkouts((prev) => [created, ...prev]);
      setWorkoutTargetMsg(`Assigned "${video.title}".`);
    } catch (err) {
      setWorkoutTargetMsg(err instanceof Error ? err.message : 'Unable to assign workout.');
    }
  };

  const applyWorkoutTemplate = async () => {
    const tpl = workoutTemplates.find((t) => t.id === selectedWorkoutTplId);
    if (!tpl) return;
    setWorkoutTargetMsg(null);
    try {
      const { data: me } = await supabase.auth.getUser();
      const created = await workoutPlanTemplatesRepo.applyToPatient({
        template: tpl,
        patientId: params.id,
        assignedBy: me.user?.id ?? null,
      });
      setAssignedWorkouts((prev) => [...created, ...prev]);
      setWorkoutTargetMsg(`Applied "${tpl.name}" (${created.length} items).`);
    } catch (err) {
      setWorkoutTargetMsg(err instanceof Error ? err.message : 'Unable to apply workout template.');
    }
  };

  const removeAssignedWorkout = async (id: string) => {
    try {
      await assignedWorkoutsRepo.remove(id);
      setAssignedWorkouts((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      setWorkoutTargetMsg(err instanceof Error ? err.message : 'Unable to remove workout.');
    }
  };

  const removePlanItem = async (id: string) => {
    try {
      await mealPlanRepo.removeItem(id);
      setMealPlan((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setPlanMsg(err instanceof Error ? err.message : 'Unable to remove meal item.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href="/patients"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> All patients
          </Link>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
            <Printer className="h-4 w-4" /> Print summary
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {patientOverview?.full_name || `Patient Profile (${params.id})`}
          </h1>
          <Badge variant="outline" className="capitalize">
            {patientOverview?.role ?? 'Recipient'}
            {patientOverview?.weeks_since_surgery != null
              ? ` · Week ${patientOverview.weeks_since_surgery}`
              : ''}
          </Badge>
          {patientOverview?.latest_meld_score != null ? (
            <Badge variant="secondary">MELD-Na {patientOverview.latest_meld_score}</Badge>
          ) : !isSupabaseConfigured ? (
            <Badge variant="secondary">MELD-Na 14</Badge>
          ) : null}
        </div>
        {(patientPhone || emergencyContact) && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {patientPhone && (
              <a href={`tel:${patientPhone}`} className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary hover:underline">
                <Phone className="h-3.5 w-3.5" />
                {patientPhone}
              </a>
            )}
            {emergencyContact && (
              <a href={`tel:${emergencyContact}`} className="inline-flex items-center gap-1.5 font-medium text-rose-700 hover:underline">
                <Phone className="h-3.5 w-3.5" />
                Emergency: {emergencyContact}
              </a>
            )}
          </div>
        )}
        {patientVitals &&
          (patientVitals.gender ||
            patientVitals.date_of_birth ||
            patientVitals.blood_group ||
            patientVitals.height_cm ||
            patientVitals.weight_kg) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {patientVitals.gender && (
                <Badge variant="outline" className="capitalize font-normal">
                  {patientVitals.gender.replace(/_/g, ' ')}
                </Badge>
              )}
              {patientVitals.date_of_birth && (
                <Badge variant="outline" className="font-normal">
                  {calculateAge(patientVitals.date_of_birth) != null
                    ? `${calculateAge(patientVitals.date_of_birth)} yrs · `
                    : ''}
                  {formatDisplayDate(patientVitals.date_of_birth)}
                </Badge>
              )}
              {patientVitals.blood_group && (
                <Badge variant="outline" className="font-semibold">
                  {patientVitals.blood_group}
                </Badge>
              )}
              {patientVitals.height_cm != null && (
                <Badge variant="outline" className="font-normal">
                  {patientVitals.height_cm} cm
                </Badge>
              )}
              {patientVitals.weight_kg != null && (
                <Badge variant="outline" className="font-normal">
                  {patientVitals.weight_kg} kg
                </Badge>
              )}
              {calculateBmi(patientVitals.height_cm, patientVitals.weight_kg) != null && (
                <Badge variant="secondary">
                  BMI {calculateBmi(patientVitals.height_cm, patientVitals.weight_kg)}
                </Badge>
              )}
            </div>
          )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['summary', 'diet', 'workout'] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={tab === t ? 'default' : 'outline'}
              onClick={() => setTab(t)}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>

        {tab !== 'summary' && (
          <div className="flex gap-1.5">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? 'secondary' : 'ghost'}
                onClick={() => setPeriod(p)}
                className="capitalize"
              >
                {p}
              </Button>
            ))}
          </div>
        )}
      </div>

      {tab === 'summary' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Calories today',
                value: isSupabaseConfigured
                  ? `${Math.round(Number(todayDiet?.calories_kcal ?? 0))} / ${targets.calories_kcal}`
                  : '1635 / 2200',
              },
              {
                label: 'Protein today',
                value: isSupabaseConfigured
                  ? `${Math.round(Number(todayDiet?.protein_g ?? 0))} / ${targets.protein_g} g`
                  : '51 / 90 g',
              },
              {
                label: 'Workouts this week',
                value: isSupabaseConfigured
                  ? `${patientOverview?.workouts_this_week ?? 0} of ${patientOverview?.weekly_workout_target ?? 5}`
                  : '3 of 5',
              },
              {
                label: 'Days logged (30d)',
                value: isSupabaseConfigured
                  ? `${patientOverview?.days_diet_logged_30d ?? 0} of 30`
                  : '24 of 30',
              },
            ].map((kpi) => (
              <Card key={kpi.label} className="border-border/60 shadow-sm">
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                    {kpi.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-border/60 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border px-6 py-4">
              <Users className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold text-foreground">Care team assignments</h2>
            </div>
            <CardContent className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="assign-doctor">Assigned doctor</Label>
                  <select
                    id="assign-doctor"
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                  <Label htmlFor="assign-nutritionist">Assigned nutritionist</Label>
                  <select
                    id="assign-nutritionist"
                    value={selectedNutritionist}
                    onChange={(e) => setSelectedNutritionist(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {nutritionists.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.full_name || n.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{assignMsg ?? ' '}</p>
                <Button size="sm" onClick={saveAssignments} disabled={assignSaving} className="gap-1.5">
                  <Save className="h-4 w-4" />
                  {assignSaving ? 'Saving...' : 'Save care team'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">Latest activity</h2>
            </div>
            <div className="divide-y divide-border/70 text-sm">
              {[
                { event: 'Logged dinner (5 meal slots completed)', when: 'Yesterday' },
                { event: 'Completed upper body workout', when: '22 Dec' },
                { event: 'Sent a message', when: 'Today' },
              ].map((item) => (
                <div key={item.event} className="flex items-center justify-between px-6 py-3">
                  <span className="text-foreground">{item.event}</span>
                  <span className="text-xs text-muted-foreground">{item.when}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'diet' && (
        <div className="space-y-4">
          <Card className="border-border/60 shadow-sm">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                Assigned daily nutrition targets
              </h2>
              <p className="text-xs text-muted-foreground">
                Per-patient override of global defaults (`daily_targets`).
              </p>
            </div>
            <CardContent className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { key: 'calories_kcal', label: 'Calories' },
                  { key: 'protein_g', label: 'Protein (g)' },
                  { key: 'carbs_g', label: 'Carbs (g)' },
                  { key: 'fat_g', label: 'Fat (g)' },
                  { key: 'salt_g', label: 'Salt (g)' },
                  { key: 'fluid_ml', label: 'Fluid (ml)' },
                ].map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <Label htmlFor={`pt-${field.key}`}>{field.label}</Label>
                    <Input
                      id={`pt-${field.key}`}
                      type="number"
                      step="any"
                      value={targets[field.key as keyof typeof targets]}
                      onChange={(e) =>
                        setTargets((prev) => ({
                          ...prev,
                          [field.key]: Number(e.target.value || 0),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{targetMsg ?? ' '}</p>
                <Button size="sm" onClick={saveTargets} disabled={targetSaving} className="gap-1.5">
                  <Save className="h-4 w-4" />
                  {targetSaving ? 'Saving...' : 'Save targets'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                Assigned meal plan (optional)
              </h2>
              <p className="text-xs text-muted-foreground">
                Suggested items appear inside the patient&apos;s Food Entry screen with a 1-tap &ldquo;Log suggested&rdquo; button.
              </p>
            </div>
            <CardContent className="space-y-4 p-6">
              {isSupabaseConfigured && (
                <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Active plan
                      </span>
                      {activePlan ? (() => {
                        const prog = getDietPlanProgress(activePlan);
                        return (
                          <div className="min-w-[230px] max-w-sm space-y-1.5 rounded-xl border border-primary/20 bg-secondary/60 px-3 py-2">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-semibold text-foreground">{activePlan.name}</span>
                              <span className="shrink-0 font-bold tabular-nums text-primary">
                                {prog.totalDays !== null ? `Day ${prog.currentDay}/${prog.totalDays}` : `Day ${prog.currentDay}`}
                              </span>
                            </div>
                            {prog.percent !== null && (
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/80">
                                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${prog.percent}%` }} />
                              </div>
                            )}
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span>{prog.endDateLabel ? `Ends ${prog.endDateLabel}` : 'Ongoing plan'}</span>
                              {prog.percent !== null && <span className="tabular-nums font-medium">{prog.percent}%</span>}
                            </div>
                          </div>
                        );
                      })() : (
                        <Badge variant="outline">No named plan yet</Badge>
                      )}
                    </div>
                    {activePlan && (
                      <div className="flex gap-1.5">
                        {[7, 14, 30].map((d) => (
                          <Button key={d} size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => extendActivePlan(d)}>
                            +{d}d
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[1fr_160px_auto]">
                    <Input
                      placeholder="New plan name (e.g. Week 3–6 High Protein)"
                      value={newPlanName}
                      onChange={(e) => setNewPlanName(e.target.value)}
                    />
                    <DateInput
                      value={newPlanEnd}
                      onChange={setNewPlanEnd}
                      aria-label="Optional end date"
                    />
                    <Button size="sm" variant="secondary" onClick={startNewDietPlan} className="h-10">
                      Start new plan
                    </Button>
                  </div>
                  {templates.length > 0 && (
                    <div className="grid gap-2 border-t border-border/60 pt-3 sm:grid-cols-[1fr_auto]">
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => setSelectedTemplateId(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        {templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} · {tpl.duration_days ? `${tpl.duration_days}d` : 'Ongoing'} ({tpl.items.length} items)
                          </option>
                        ))}
                      </select>
                      <Button size="sm" variant="outline" onClick={applyTemplateToPatient} className="h-9 text-xs">
                        Apply template
                      </Button>
                    </div>
                  )}
                </div>
              )}
              {isSupabaseConfigured && foodLibrary.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-[160px_1fr_90px_auto] sm:items-end">
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-meal">Meal slot</Label>
                    <select
                      id="plan-meal"
                      value={planMealType}
                      onChange={(e) => setPlanMealType(e.target.value as MealType)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {MEAL_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-food">Food item</Label>
                    <select
                      id="plan-food"
                      value={planFoodId}
                      onChange={(e) => setPlanFoodId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {foodLibrary.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.calories_kcal} kcal/{f.serving_unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-qty">Qty</Label>
                    <Input
                      id="plan-qty"
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={planQty}
                      onChange={(e) => setPlanQty(e.target.value)}
                    />
                  </div>
                  <Button size="sm" onClick={addPlanItem} className="h-10 gap-1.5">
                    <Plus className="h-4 w-4" />
                    Assign
                  </Button>
                </div>
              )}
              {planMsg && <p className="text-xs text-muted-foreground">{planMsg}</p>}
              {mealPlan.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No meal plan items assigned yet. Patients can still log freely from the food library.
                </p>
              ) : (
                <div className="divide-y divide-border/70 rounded-xl border border-border/70">
                  {mealPlan.map((item) => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="capitalize">
                          {item.meal_type.replace('_', ' ')}
                        </Badge>
                        <span className="font-medium text-foreground">
                          {item.food_name_snapshot} × {item.quantity} {item.serving_unit_snapshot}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removePlanItem(item.id)}
                        aria-label={`Remove ${item.food_name_snapshot}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {period !== 'daily' && (
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-6">
                <p className="mb-4 text-sm font-semibold capitalize text-foreground">
                  {period} calorie trend (kcal)
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={period === 'weekly' ? dietWeeklyChart : dietMonthlyChart}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="kcal" fill="#0B4F33" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
          <Card className="border-border/60 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-3">Meal</th>
                    <th className="px-6 py-3">Foods</th>
                    <th className="px-6 py-3 text-right">Calories</th>
                    <th className="px-6 py-3 text-right">Protein</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {(isSupabaseConfigured
                    ? MEAL_TYPE_OPTIONS.map((slot) => {
                        const slotLogs = todayLogs.filter((l) => l.meal_type === slot.value);
                        return {
                          meal: slot.label,
                          foods:
                            slotLogs.length > 0
                              ? slotLogs.map((l) => `${l.food_name_snapshot} × ${l.quantity}`).join(', ')
                              : '—',
                          kcal: Math.round(
                            slotLogs.reduce((s, l) => s + Number(l.calories_kcal || 0), 0)
                          ),
                          protein: Math.round(
                            slotLogs.reduce((s, l) => s + Number(l.protein_g || 0), 0) * 10
                          ) / 10,
                        };
                      })
                    : MEAL_ROWS
                  ).map((row) => (
                    <tr key={row.meal}>
                      <td className="px-6 py-3 font-medium text-foreground">{row.meal}</td>
                      <td className="px-6 py-3 text-muted-foreground">{row.foods}</td>
                      <td className="px-6 py-3 text-right tabular-nums">{row.kcal} kcal</td>
                      <td className="px-6 py-3 text-right tabular-nums">{row.protein} g</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-4">
            {[
              {
                label: 'Carbs',
                value: isSupabaseConfigured ? `${Math.round(Number(todayDiet?.carbs_g ?? 0))} g` : '254 g',
              },
              {
                label: 'Fat',
                value: isSupabaseConfigured ? `${Math.round(Number(todayDiet?.fat_g ?? 0) * 10) / 10} g` : '46.9 g',
              },
              {
                label: 'Salt',
                value: isSupabaseConfigured ? `${Math.round(Number(todayDiet?.salt_g ?? 0) * 10) / 10} g` : '4.9 g',
              },
              {
                label: 'Fluid',
                value: isSupabaseConfigured ? `${Math.round(Number(todayDiet?.fluid_ml ?? 0))} ml` : '740 ml',
              },
            ].map((stat) => (
              <Card key={stat.label} className="border-border/60 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                    {stat.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'workout' && (
        <div className="space-y-4">
          <Card className="border-border/60 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">Weekly workout goal</h2>
                <p className="text-xs text-muted-foreground">
                  {patientOverview?.workouts_this_week ?? 0} of {weeklyWorkoutTarget} completed this week.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={14}
                  step={1}
                  value={weeklyWorkoutTarget}
                  onChange={(e) => setWeeklyWorkoutTarget(Number(e.target.value || 1))}
                  className="h-9 w-20 text-center"
                />
                <Button size="sm" onClick={saveWorkoutTarget} className="gap-1.5">
                  <Save className="h-4 w-4" />
                  Save goal
                </Button>
              </div>
            </div>
            {workoutTargetMsg && (
              <p className="border-t border-border/60 px-6 py-2 text-xs text-muted-foreground">
                {workoutTargetMsg}
              </p>
            )}
          </Card>

          <Card className="border-border/60 shadow-sm">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">Assigned workout routine</h2>
              <p className="text-xs text-muted-foreground">
                Assign specific YouTube Unlisted videos to appear inside the patient&apos;s Goal &amp; Log tab.
              </p>
            </div>
            <CardContent className="space-y-4 p-6">
              {isSupabaseConfigured && workoutTemplates.length > 0 && (
                <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/30 p-3 sm:flex-row sm:items-center">
                  <select
                    value={selectedWorkoutTplId}
                    onChange={(e) => setSelectedWorkoutTplId(e.target.value)}
                    className="flex h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {workoutTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.items.length} items · Week {t.suitable_from_week}+)
                      </option>
                    ))}
                  </select>
                  <Button size="sm" variant="secondary" onClick={applyWorkoutTemplate} className="h-9 gap-1.5">
                    <Plus className="h-4 w-4" /> Apply template
                  </Button>
                </div>
              )}
              {isSupabaseConfigured && workoutLibrary.length > 0 && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={assignVideoId}
                    onChange={(e) => setAssignVideoId(e.target.value)}
                    className="flex h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {workoutLibrary.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} · {v.category.replace('_', ' ')} ({formatDuration(v.duration_secs)})
                      </option>
                    ))}
                  </select>
                  <Button size="sm" onClick={assignWorkoutToPatient} className="h-10 gap-1.5">
                    <Plus className="h-4 w-4" /> Assign video
                  </Button>
                </div>
              )}
              {assignedWorkouts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No specific workout videos assigned yet. Patients can browse the full safe library.
                </p>
              ) : (
                <div className="divide-y divide-border/70 rounded-xl border border-border/70">
                  {assignedWorkouts.map((aw) => (
                    <div key={aw.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{aw.video_title_snapshot}</span>
                          {aw.category_snapshot && (
                            <Badge variant="outline" className="capitalize">
                              {aw.category_snapshot.replace('_', ' ')}
                            </Badge>
                          )}
                          {aw.sets_reps && <Badge variant="secondary">{aw.sets_reps}</Badge>}
                          <span className="text-xs text-muted-foreground">{formatDuration(aw.duration_secs)}</span>
                        </div>
                        {aw.description && (
                          <p className="text-xs text-muted-foreground">{aw.description}</p>
                        )}
                        {aw.instructions && (
                          <p className="text-xs text-foreground/80">{aw.instructions}</p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removeAssignedWorkout(aw.id)}
                        aria-label={`Remove ${aw.video_title_snapshot}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {period !== 'daily' && (
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-6">
                <p className="mb-4 text-sm font-semibold capitalize text-foreground">
                  {period} workout minutes
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={period === 'weekly' ? workoutWeeklyChart : workoutMonthlyChart}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="mins" fill="#0F5C5C" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
          <Card className="border-border/60 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-3">Video</th>
                  <th className="px-6 py-3">Intensity</th>
                  <th className="px-6 py-3">Duration</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {(isSupabaseConfigured
                  ? todayWorkouts.map((w) => ({
                      title: w.video_title_snapshot,
                      intensity: w.intensity_snapshot ?? 'easy',
                      duration: formatDuration(w.duration_secs),
                      status: w.status === 'done' ? 'Done' : 'Skipped',
                    }))
                  : WORKOUT_ROWS
                ).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-6 text-center text-muted-foreground">
                      No workouts logged today.
                    </td>
                  </tr>
                ) : (
                  (isSupabaseConfigured
                    ? todayWorkouts.map((w) => ({
                        title: w.video_title_snapshot,
                        intensity: w.intensity_snapshot ?? 'easy',
                        duration: formatDuration(w.duration_secs),
                        status: w.status === 'done' ? 'Done' : 'Skipped',
                      }))
                    : WORKOUT_ROWS
                  ).map((row) => (
                    <tr key={row.title}>
                      <td className="px-6 py-3 font-medium text-foreground">{row.title}</td>
                      <td className="px-6 py-3">
                        <Badge variant="outline" className="capitalize">{row.intensity}</Badge>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">{row.duration}</td>
                      <td className="px-6 py-3 text-right">
                        <Badge variant="secondary">{row.status}</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </Card>
        </div>
      )}
    </div>
  );
}
