import {
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  foodLogsRepo,
  formatDisplayDate,
  isSupabaseConfigured,
  supabase,
  type UserOverview,
} from '@livfit/lib';
import { useRouter } from 'expo-router';
import {
  Activity,
  Bell,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  MessageSquare,
  Plus,
  Utensils,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LiverCareIcon } from '../../components/ui/LiverCareIcon';
import { ProgressBar } from '../../components/ui/primitives';
import { NEUTRALS, ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';

export default function HomeDashboard() {
  const router = useRouter();
  const [role, setRole] = useState<'recipient' | 'donor'>(
    (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient'
  );
  const palette = ROLE_PALETTES[role];

  const [userName, setUserName] = useState(isSupabaseConfigured ? 'Patient' : 'Arun');
  const [weeksPostOp, setWeeksPostOp] = useState<number | null>(isSupabaseConfigured ? null : 6);
  const [meldScore, setMeldScore] = useState<number | null>(isSupabaseConfigured ? null : 14);
  const [targets, setTargets] = useState(DEFAULT_DAILY_TARGET);
  const [calVal, setCalVal] = useState(isSupabaseConfigured ? 0 : 1635);
  const [protVal, setProtVal] = useState(isSupabaseConfigured ? 0 : 51);
  const [saltVal, setSaltVal] = useState(isSupabaseConfigured ? 0 : 4.9);
  const [fluidVal, setFluidVal] = useState(isSupabaseConfigured ? 0 : 740);
  const [workoutsDone, setWorkoutsDone] = useState(isSupabaseConfigured ? 0 : 3);
  const [workoutsTarget, setWorkoutsTarget] = useState(5);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const [{ data: overview }, targetRow, dailyRows] = await Promise.all([
          supabase.from('v_user_overview').select('*').eq('id', me.user.id).maybeSingle(),
          dailyTargetsRepo.getForUser(me.user.id),
          foodLogsRepo.getDailyTotals(me.user.id, today, today),
        ]);
        if (!active) return;
        const ov = overview as UserOverview | null;
        if (ov) {
          setUserName(ov.full_name?.split(' ')[0] || 'Patient');
          setRole(ov.role === 'donor' ? 'donor' : 'recipient');
          setWeeksPostOp(ov.weeks_since_surgery);
          setMeldScore(ov.latest_meld_score);
          setWorkoutsDone(ov.workouts_this_week ?? 0);
          setWorkoutsTarget(ov.weekly_workout_target ?? 5);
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
          setCalVal(Math.round(Number(todayDiet.calories_kcal ?? 0)));
          setProtVal(Math.round(Number(todayDiet.protein_g ?? 0) * 10) / 10);
          setSaltVal(Math.round(Number(todayDiet.salt_g ?? 0) * 10) / 10);
          setFluidVal(Math.round(Number(todayDiet.fluid_ml ?? 0)));
        }
      } catch (err) {
        console.error('Failed to load mobile home:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const roleLabel =
    (role === 'donor' ? 'Donor' : 'Recipient') +
    (weeksPostOp != null ? ` · Week ${weeksPostOp}` : '');
  const calories = { value: calVal, target: targets.calories_kcal };
  const protein = { value: protVal, target: targets.protein_g };
  const salt = { value: saltVal, target: targets.salt_g };
  const fluid = { value: fluidVal, target: targets.fluid_ml };
  const workouts = { done: workoutsDone, target: workoutsTarget };
  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(999, Math.round((val / max) * 100)) : 0;
  const calPct = pct(calories.value, calories.target);
  const protPct = pct(protein.value, protein.target);
  const saltPct = pct(salt.value, salt.target);
  const fluidPct = pct(fluid.value, fluid.target);
  const todayIso = new Date();
  const todayStr = formatDisplayDate(
    `${todayIso.getFullYear()}-${String(todayIso.getMonth() + 1).padStart(2, '0')}-${String(todayIso.getDate()).padStart(2, '0')}`
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.primary }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Curved Role-Colored Hero Header */}
        <View style={[styles.hero, { backgroundColor: palette.primary }]}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <View style={styles.datePill}>
                <Text style={styles.dateText}>{todayStr}</Text>
              </View>
              <Text style={styles.greeting}>Hello, {userName}!</Text>
              <Text style={styles.heroSubtitle}>{roleLabel}</Text>
            </View>
            <View style={styles.heroActions}>
              <Pressable
                onPress={() => router.push('/notifications')}
                style={styles.bellButton}
                accessibilityLabel="Notifications"
              >
                <Bell size={20} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/profile')}
                style={styles.avatarCircle}
              >
                <LiverCareIcon size={26} color={palette.primary} />
              </Pressable>
            </View>
          </View>

          {/* Floating Status Summary Card */}
          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.summaryCard}
          >
            <View
              style={[
                styles.scoreRing,
                { borderColor: palette.primary, backgroundColor: palette.secondary },
              ]}
            >
              <Text style={[styles.scoreText, { color: palette.primary }]}>
                {meldScore ?? '—'}
              </Text>
            </View>
            <View style={styles.summaryBody}>
              <Text style={styles.summaryTitle}>
                {role === 'donor' ? 'Donor Recovery' : 'MELD-Na Score'}
              </Text>
              <Text style={[styles.summarySub, { color: palette.mutedForeground }]}>
                {weeksPostOp != null ? `Recovery week ${weeksPostOp}` : 'Tap to complete profile'} · On track
              </Text>
            </View>
            <View style={[styles.statusPill, { backgroundColor: palette.secondary }]}>
              <Text style={[styles.statusPillText, { color: palette.primary }]}>View</Text>
            </View>
          </Pressable>
        </View>

        {/* Quick Actions Strip */}
        <View style={styles.quickRow}>
          {[
            { label: 'Log Meal', icon: Plus, bg: palette.secondary, color: palette.primary, route: '/(tabs)/nutrition' as const },
            { label: 'Hydration', icon: Droplets, bg: NEUTRALS.fluidBg, color: NEUTRALS.fluid, route: '/(tabs)/nutrition' as const },
            { label: 'Workouts', icon: Dumbbell, bg: NEUTRALS.successBg, color: NEUTRALS.success, route: '/(tabs)/workout' as const },
            { label: 'Care Team', icon: MessageSquare, bg: '#F1F5F9', color: '#0F172A', route: '/(tabs)/chat' as const },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Pressable
                key={action.label}
                onPress={() => router.push(action.route)}
                style={styles.quickItem}
              >
                <View style={[styles.quickIcon, { backgroundColor: action.bg }]}>
                  <Icon size={18} color={action.color} />
                </View>
                <Text style={styles.quickLabel}>{action.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Health Metrics Grid */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Daily Metrics</Text>
            <Pressable onPress={() => router.push('/(tabs)/nutrition')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>See All</Text>
            </Pressable>
          </View>

          <View style={styles.grid}>
            <Pressable
              onPress={() => router.push('/(tabs)/nutrition')}
              style={styles.metricCard}
            >
              <View style={styles.metricTopRow}>
                <View style={[styles.iconChip, { backgroundColor: palette.secondary }]}>
                  <Flame size={18} color={palette.primary} />
                </View>
                <View style={[styles.pctBadge, { backgroundColor: palette.secondary }]}>
                  <Text style={[styles.pctText, { color: palette.primary }]}>{calPct}%</Text>
                </View>
              </View>
              <Text style={styles.metricValue}>
                {calories.value}
                <Text style={styles.metricUnit}> kcal</Text>
              </Text>
              <Text style={styles.metricLabel}>of {calories.target} kcal</Text>
              <ProgressBar value={calories.value} max={calories.target} color={palette.primary} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/nutrition')}
              style={styles.metricCard}
            >
              <View style={styles.metricTopRow}>
                <View style={[styles.iconChip, { backgroundColor: NEUTRALS.successBg }]}>
                  <Utensils size={18} color={NEUTRALS.success} />
                </View>
                <View style={[styles.pctBadge, { backgroundColor: NEUTRALS.successBg }]}>
                  <Text style={[styles.pctText, { color: NEUTRALS.success }]}>{protPct}%</Text>
                </View>
              </View>
              <Text style={styles.metricValue}>
                {protein.value}
                <Text style={styles.metricUnit}> g</Text>
              </Text>
              <Text style={styles.metricLabel}>Protein · {protein.target}g</Text>
              <ProgressBar
                value={protein.value}
                max={protein.target}
                color={NEUTRALS.success}
              />
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/nutrition')}
              style={styles.metricCard}
            >
              <View style={styles.metricTopRow}>
                <View style={[styles.iconChip, { backgroundColor: saltPct >= 100 ? NEUTRALS.dangerBg : NEUTRALS.warningBg }]}>
                  <Activity size={18} color={saltPct >= 100 ? NEUTRALS.danger : NEUTRALS.warning} />
                </View>
                <View style={[styles.pctBadge, { backgroundColor: saltPct >= 100 ? NEUTRALS.dangerBg : NEUTRALS.warningBg }]}>
                  <Text style={[styles.pctText, { color: saltPct >= 100 ? NEUTRALS.danger : NEUTRALS.warning }]}>{saltPct}%</Text>
                </View>
              </View>
              <Text style={styles.metricValue}>
                {salt.value}
                <Text style={styles.metricUnit}> g</Text>
              </Text>
              <Text style={styles.metricLabel}>Salt limit · {salt.target}g</Text>
              <ProgressBar
                value={salt.value}
                max={salt.target}
                color={saltPct >= 100 ? NEUTRALS.danger : NEUTRALS.warning}
              />
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/nutrition')}
              style={styles.metricCard}
            >
              <View style={styles.metricTopRow}>
                <View style={[styles.iconChip, { backgroundColor: NEUTRALS.fluidBg }]}>
                  <Droplets size={18} color={NEUTRALS.fluid} />
                </View>
                <View style={[styles.pctBadge, { backgroundColor: NEUTRALS.fluidBg }]}>
                  <Text style={[styles.pctText, { color: NEUTRALS.fluid }]}>{fluidPct}%</Text>
                </View>
              </View>
              <Text style={styles.metricValue}>
                {fluid.value}
                <Text style={styles.metricUnit}> ml</Text>
              </Text>
              <Text style={styles.metricLabel}>Fluid · {fluid.target}ml</Text>
              <ProgressBar
                value={fluid.value}
                max={fluid.target}
                color={NEUTRALS.fluid}
              />
            </Pressable>
          </View>
        </View>

        {/* Weekly Workouts Card */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Weekly Recovery</Text>
            <Pressable onPress={() => router.push('/(tabs)/workout')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>Workouts</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => router.push('/(tabs)/workout')}
            style={styles.workoutCard}
          >
            <View style={[styles.workoutIcon, { backgroundColor: palette.secondary }]}>
              <Dumbbell size={22} color={palette.primary} />
            </View>
            <View style={styles.workoutBody}>
              <Text style={styles.workoutTitle}>
                {workouts.done} of {workouts.target} sessions done
              </Text>
              <Text style={styles.metricLabel}>Guided YouTube Unlisted workouts</Text>
              <View style={{ marginTop: 8 }}>
                <ProgressBar
                  value={workouts.done}
                  max={workouts.target}
                  color={palette.primary}
                />
              </View>
            </View>
            <ChevronRight size={18} color={palette.mutedForeground} />
          </Pressable>
        </View>

        {/* Care Team Quick Link */}
        <View style={styles.section}>
          <Pressable
            onPress={() => router.push('/(tabs)/chat')}
            style={[
              styles.helpCard,
              { borderColor: palette.border, backgroundColor: '#FFFFFF' },
            ]}
          >
            <View style={[styles.iconChip, { backgroundColor: palette.secondary }]}>
              <MessageSquare size={18} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryTitle}>Ask your care team</Text>
              <Text style={styles.metricLabel}>Message your doctor or nutritionist</Text>
            </View>
            <ChevronRight size={18} color={palette.mutedForeground} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F7F5F2',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 20,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  datePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  dateText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  greeting: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.14)',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 18,
    gap: 8,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 4,
    boxShadow: '0px 2px 8px rgba(15, 23, 42, 0.04)',
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  metricTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pctBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pctText: {
    fontSize: 11,
    fontWeight: '700',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    boxShadow: '0px 6px 18px rgba(15, 23, 42, 0.08)',
  },
  scoreRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryBody: {
    flex: 1,
    gap: 2,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  summarySub: {
    fontSize: 12,
    fontWeight: '500',
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 22,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 8,
    boxShadow: '0px 2px 10px rgba(15, 23, 42, 0.04)',
  },
  iconChip: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  metricUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  workoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    boxShadow: '0px 2px 10px rgba(15, 23, 42, 0.04)',
  },
  workoutIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutBody: {
    flex: 1,
    gap: 2,
  },
  workoutTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    boxShadow: '0px 2px 10px rgba(15, 23, 42, 0.04)',
  },
});
