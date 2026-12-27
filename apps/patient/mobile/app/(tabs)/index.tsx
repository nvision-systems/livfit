import {
  checkinsRepo,
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  foodLogsRepo,
  formatDisplayDate,
  isSupabaseConfigured,
  RED_FLAG_SYMPTOMS,
  supabase,
  SYMPTOM_OPTIONS,
  t,
  type I18nKey,
  type UserOverview,
} from '@livfit/lib';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  MessageSquare,
  ShieldCheck,
  Utensils,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { NEUTRALS, ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';
import { useMobileLocale } from '../../lib/locale';

export default function HomeDashboard() {
  const router = useRouter();
  const [locale] = useMobileLocale();
  const bypassRole = getDevBypassRole();
  const usePreview = !isSupabaseConfigured || bypassRole !== null;
  const isDonorPreview = bypassRole === 'donor';

  const [role, setRole] = useState<'recipient' | 'donor'>(bypassRole ?? 'recipient');
  const palette = ROLE_PALETTES[role];

  const [userName, setUserName] = useState(
    usePreview ? (isDonorPreview ? 'Meena' : 'Arun') : 'Patient'
  );
  const [weeksPostOp, setWeeksPostOp] = useState<number | null>(
    usePreview ? (isDonorPreview ? 3 : 6) : null
  );
  const [meldScore, setMeldScore] = useState<number | null>(
    usePreview ? (isDonorPreview ? null : 14) : null
  );
  const [targets, setTargets] = useState(DEFAULT_DAILY_TARGET);
  const [calVal, setCalVal] = useState(usePreview ? (isDonorPreview ? 1840 : 1635) : 0);
  const [protVal, setProtVal] = useState(usePreview ? (isDonorPreview ? 68 : 51) : 0);
  const [saltVal, setSaltVal] = useState(usePreview ? (isDonorPreview ? 2.8 : 4.9) : 0);
  const [fluidVal, setFluidVal] = useState(usePreview ? (isDonorPreview ? 1500 : 1140) : 0);
  const [workoutsDone, setWorkoutsDone] = useState(usePreview ? (isDonorPreview ? 4 : 3) : 0);
  const [workoutsTarget, setWorkoutsTarget] = useState(5);
  const [activeMetricIdx, setActiveMetricIdx] = useState(0);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [checkinSaved, setCheckinSaved] = useState(false);
  const [checkinSaving, setCheckinSaving] = useState(false);

  useEffect(() => {
    if (usePreview) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const [{ data: overview }, targetRow, dailyRows, todayCheckin] = await Promise.all([
          supabase.from('v_user_overview').select('*').eq('id', me.user.id).maybeSingle(),
          dailyTargetsRepo.getForUser(me.user.id),
          foodLogsRepo.getDailyTotals(me.user.id, today, today),
          checkinsRepo.getByDate(me.user.id, today).catch(() => null),
        ]);
        if (!active) return;
        if (todayCheckin) {
          setSymptoms(todayCheckin.symptoms ?? []);
          setCheckinSaved(true);
        }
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

  const toggleSymptom = (val: string) => {
    setCheckinSaved(false);
    setSymptoms((prev) => (prev.includes(val) ? prev.filter((s) => s !== val) : [...prev, val]));
  };

  const handleSaveCheckin = async () => {
    const hasRedFlag = symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s));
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
        symptoms,
        has_red_flag: hasRedFlag,
      });
      setCheckinSaved(true);
    } catch (err) {
      console.error('Failed to save mobile check-in:', err);
    } finally {
      setCheckinSaving(false);
    }
  };

  const heroGradient: readonly [string, string, string] =
    role === 'donor'
      ? ['#5B21B6', '#8B5CF6', '#F8FAFC']
      : ['#0B4F33', '#1E7A52', '#F8FAFC'];

  const roleText = role === 'donor' ? 'Donor' : 'Recipient';
  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(100, Math.round((val / max) * 100)) : 0;

  const calPct = pct(calVal, targets.calories_kcal);
  const saltPct = pct(saltVal, targets.salt_g);
  const workoutPct =
    workoutsTarget > 0 ? Math.min(100, Math.round((workoutsDone / workoutsTarget) * 100)) : 0;
  const remainingWorkouts = Math.max(0, workoutsTarget - workoutsDone);

  const ringR = 23;
  const ringC = 2 * Math.PI * ringR;

  const todayDate = new Date();
  const todayStr = formatDisplayDate(
    `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`
  );

  const metricCards = [
    {
      key: 'calories',
      label: t('metrics.calories', locale),
      value: `${calVal}`,
      unit: 'kcal',
      sub: `of ${targets.calories_kcal}`,
      icon: Flame,
      color: palette.primary,
      bg: palette.secondary,
    },
    {
      key: 'protein',
      label: t('metrics.protein', locale),
      value: `${protVal}`,
      unit: 'g',
      sub: `of ${targets.protein_g}g`,
      icon: Utensils,
      color: NEUTRALS.success,
      bg: NEUTRALS.successBg,
    },
    {
      key: 'salt',
      label: t('metrics.salt', locale),
      value: `${saltVal}`,
      unit: 'g',
      sub: `max ${targets.salt_g}g`,
      icon: Activity,
      color: saltPct >= 100 ? NEUTRALS.danger : NEUTRALS.warning,
      bg: saltPct >= 100 ? NEUTRALS.dangerBg : NEUTRALS.warningBg,
    },
    {
      key: 'fluid',
      label: t('metrics.fluid', locale),
      value: `${fluidVal}`,
      unit: 'ml',
      sub: `of ${targets.fluid_ml}ml`,
      icon: Droplets,
      color: NEUTRALS.fluid,
      bg: NEUTRALS.fluidBg,
    },
  ];

  const handleMetricsScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / 160);
    setActiveMetricIdx(Math.min(metricCards.length - 1, Math.max(0, idx)));
  };

  const scoreBoxValue = role === 'donor' ? `${calPct}%` : meldScore != null ? `${meldScore}` : '—';
  const statusHeadline =
    role === 'donor'
      ? calPct >= 70
        ? 'Great Progress'
        : 'Keep Logging'
      : meldScore != null
        ? meldScore < 15
          ? 'Stable Health'
          : meldScore <= 24
            ? 'Monitor Closely'
            : 'High Priority'
        : 'Complete Check-in';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: heroGradient[0] }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Airy Gradient Hero Header (reference style) */}
        <LinearGradient
          colors={heroGradient}
          locations={[0, 0.58, 1]}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <View style={styles.dateRow}>
                <Text style={styles.dateText}>{todayStr}</Text>
                {weeksPostOp != null && (
                  <View style={styles.weekChip}>
                    <Text style={styles.weekChipText}>Wk {weeksPostOp}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.greeting}>Hello, {userName}!</Text>
            </View>

            <View style={styles.heroRight}>
              <Pressable
                onPress={() => router.push('/notifications')}
                style={styles.circleIconBtn}
                accessibilityLabel="Notifications"
              >
                <Bell size={18} color="#0F172A" />
              </Pressable>

              <Pressable
                onPress={() => router.push('/(tabs)/profile')}
                style={styles.avatarWrap}
                accessibilityLabel="Profile"
              >
                <View style={[styles.avatarInner, { backgroundColor: palette.secondary }]}>
                  <Text style={[styles.avatarLetter, { color: palette.primary }]}>
                    {(userName || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.onlineDot} />
              </Pressable>
            </View>
          </View>

          {/* Floating Score Summary Card */}
          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.summaryCard}
          >
            <View
              style={[
                styles.scoreSquare,
                { backgroundColor: palette.secondary, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.scoreSquareText, { color: palette.primary }]}>
                {scoreBoxValue}
              </Text>
            </View>

            <View style={styles.summaryBody}>
              <Text style={styles.summaryTitle}>{statusHeadline}</Text>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Heart size={12} color="#E11D48" fill="#E11D48" />
                  <Text style={styles.metaText}>
                    {role === 'donor' ? 'Energy' : 'MELD-Na'}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <ShieldCheck size={12} color={palette.primary} />
                  <Text style={styles.metaText}>{roleText}</Text>
                </View>
              </View>
            </View>

            <ChevronRight size={18} color="#94A3B8" />
          </Pressable>
        </LinearGradient>

        {/* Health Metrics Horizontal Carousel */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Health Metrics</Text>
            <Pressable onPress={() => router.push('/(tabs)/nutrition')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>See All</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            snapToInterval={164}
            decelerationRate="fast"
            onScroll={handleMetricsScroll}
            scrollEventThrottle={16}
          >
            {metricCards.map((item) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => router.push('/(tabs)/nutrition')}
                  style={styles.metricCard}
                >
                  <View style={[styles.metricIconWrap, { backgroundColor: item.bg }]}>
                    <Icon size={20} color={item.color} strokeWidth={2.2} />
                  </View>
                  <View style={styles.metricValueRow}>
                    <Text style={styles.metricValue}>{item.value}</Text>
                    <Text style={styles.metricUnit}>{item.unit}</Text>
                  </View>
                  <Text style={styles.metricLabel}>{item.label}</Text>
                  <Text style={styles.metricSub}>{item.sub}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Carousel Pagination Dots */}
          <View style={styles.dotsRow}>
            {metricCards.map((item, idx) => {
              const active = idx === activeMetricIdx;
              return (
                <View
                  key={item.key}
                  style={[
                    styles.dot,
                    active
                      ? { width: 20, backgroundColor: palette.primary }
                      : { width: 6, backgroundColor: '#CBD5E1' },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Activity Card (matches reference right-aligned ring) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Activity</Text>
            <Pressable onPress={() => router.push('/(tabs)/workout')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>See All</Text>
            </Pressable>
          </View>

          <View style={styles.activityCard}>
            <Pressable
              onPress={() => router.push('/(tabs)/workout')}
              style={styles.activityTop}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.activityTitle}>
                  {remainingWorkouts === 0
                    ? 'Weekly Goal Reached'
                    : workoutsDone > 0
                      ? 'Active Recovery'
                      : 'Start Today'}
                </Text>
                <Text style={styles.activitySub}>
                  {remainingWorkouts === 0
                    ? 'Great consistency this week!'
                    : `You need ${remainingWorkouts} more session${remainingWorkouts === 1 ? '' : 's'} this week`}
                </Text>
              </View>

              <View style={styles.ringWrap}>
                <Svg width={56} height={56}>
                  <Circle
                    cx={28}
                    cy={28}
                    r={ringR}
                    stroke="#E2E8F0"
                    strokeWidth={4.5}
                    fill="none"
                  />
                  <Circle
                    cx={28}
                    cy={28}
                    r={ringR}
                    stroke={palette.primary}
                    strokeWidth={4.5}
                    fill="none"
                    strokeDasharray={`${ringC}`}
                    strokeDashoffset={ringC - (ringC * workoutPct) / 100}
                    strokeLinecap="round"
                    transform="rotate(-90 28 28)"
                  />
                </Svg>
                <Text style={[styles.ringLabel, { color: palette.primary }]}>
                  {workoutsDone}/{workoutsTarget}
                </Text>
              </View>
            </Pressable>

            <View style={styles.cardDivider} />

            <Pressable
              onPress={() => router.push('/(tabs)/workout')}
              style={styles.sessionRow}
            >
              <View style={[styles.sessionIcon, { backgroundColor: palette.secondary }]}>
                <Dumbbell size={18} color={palette.primary} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.sessionTitle}>Guided Recovery Routine</Text>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Clock size={12} color="#64748B" />
                    <Text style={styles.metaText}>YouTube Unlisted</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Flame size={12} color="#D97706" />
                    <Text style={styles.metaText}>Safe for week {weeksPostOp ?? '—'}</Text>
                  </View>
                </View>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </Pressable>
          </View>
        </View>

        {/* Daily Check-In (Symptom Red-Flags) */}
        <View style={styles.section}>
          <View style={styles.activityCard}>
            <View style={styles.activityTop}>
              <View
                style={[
                  styles.sessionIcon,
                  {
                    backgroundColor: symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s))
                      ? NEUTRALS.dangerBg
                      : palette.secondary,
                  },
                ]}
              >
                {symptoms.some((s) => RED_FLAG_SYMPTOMS.has(s)) ? (
                  <AlertTriangle size={18} color={NEUTRALS.danger} />
                ) : (
                  <CheckCircle2 size={18} color={palette.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sessionTitle}>{t('checkin.title', locale)}</Text>
                <Text style={styles.activitySub}>
                  {checkinSaved ? t('checkin.saved', locale) : 'Tap any symptoms today'}
                </Text>
              </View>
            </View>

            <View style={styles.symptomWrap}>
              {SYMPTOM_OPTIONS.map((opt) => {
                const active = symptoms.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => toggleSymptom(opt.value)}
                    style={[
                      styles.symptomChip,
                      active
                        ? {
                            backgroundColor: opt.redFlag ? NEUTRALS.danger : palette.primary,
                            borderColor: opt.redFlag ? NEUTRALS.danger : palette.primary,
                          }
                        : { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.symptomText,
                        { color: active ? '#FFFFFF' : '#334155' },
                      ]}
                    >
                      {t(`symptoms.${opt.value}` as I18nKey, locale)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => void handleSaveCheckin()}
              disabled={checkinSaving}
              style={[
                styles.checkinBtn,
                { backgroundColor: palette.primary, opacity: checkinSaving ? 0.7 : 1 },
              ]}
            >
              <Text style={styles.checkinBtnText}>
                {checkinSaving ? '...' : checkinSaved ? t('checkin.saved', locale) : t('checkin.save', locale)}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Care Team Quick Card */}
        <View style={styles.section}>
          <Pressable
            onPress={() => router.push('/(tabs)/chat')}
            style={styles.careCard}
          >
            <View style={[styles.metricIconWrap, { backgroundColor: palette.secondary }]}>
              <MessageSquare size={18} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sessionTitle}>Ask your care team</Text>
              <Text style={styles.activitySub}>Message your doctor or nutritionist</Text>
            </View>
            <ChevronRight size={18} color="#94A3B8" />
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
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 18,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dateText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
  },
  weekChip: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  weekChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  greeting: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.12)',
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    padding: 2,
    boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.12)',
  },
  avatarInner: {
    flex: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 18,
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    boxShadow: '0px 8px 24px rgba(15, 23, 42, 0.08)',
  },
  scoreSquare: {
    width: 58,
    height: 58,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreSquareText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  summaryBody: {
    flex: 1,
    gap: 5,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  section: {
    marginTop: 18,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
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
  carouselContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  metricCard: {
    width: 152,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    boxShadow: '0px 4px 14px rgba(15, 23, 42, 0.04)',
  },
  metricIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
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
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  metricSub: {
    fontSize: 11,
    color: '#94A3B8',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  activityCard: {
    marginHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 16,
    gap: 14,
    boxShadow: '0px 4px 14px rgba(15, 23, 42, 0.04)',
  },
  activityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  activitySub: {
    fontSize: 12,
    color: '#64748B',
  },
  ringWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    position: 'absolute',
    fontSize: 13,
    fontWeight: '800',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sessionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  careCard: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 16,
    boxShadow: '0px 4px 14px rgba(15, 23, 42, 0.04)',
  },
  symptomWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  symptomChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  symptomText: {
    fontSize: 12,
    fontWeight: '600',
  },
  checkinBtn: {
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
