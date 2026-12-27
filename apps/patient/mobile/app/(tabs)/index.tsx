import {
  assignedWorkoutsRepo,
  checkinsRepo,
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  foodLogsRepo,
  formatDisplayDate,
  formatDuration,
  getLocalDietReminders,
  getLocalWorkoutReminders,
  isSupabaseConfigured,
  RED_FLAG_SYMPTOMS,
  supabase,
  SYMPTOM_OPTIONS,
  t,
  workoutLogsRepo,
  type I18nKey,
  type UserOverview,
} from '@livfit/lib';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  MessageSquare,
  Phone,
  ShieldCheck,
  Utensils,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { HomeProgressCard } from '../../components/HomeProgressCard';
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
  const [sosOpen, setSosOpen] = useState(false);
  const [emergencyContact, setEmergencyContact] = useState<string | null>(
    usePreview ? (isDonorPreview ? '+919840099988' : '+919876500000') : null
  );
  const [nextWorkout, setNextWorkout] = useState<{ title: string; durationSecs: number } | null>(
    usePreview ? { title: 'Morning Breathing', durationSecs: 600 } : null
  );
  const [todayWorkoutsDone, setTodayWorkoutsDone] = useState(usePreview ? 1 : 0);
  const [todayWorkoutsTotal, setTodayWorkoutsTotal] = useState(usePreview ? 2 : 0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasLocalReminder, setHasLocalReminder] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const refreshBellBadge = useCallback(async () => {
    if (usePreview) {
      setUnreadCount(1);
      setHasLocalReminder(false);
      return;
    }
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      const [{ count }, dietReminders, workoutReminders] = await Promise.all([
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', me.user.id)
          .eq('is_read', false),
        Promise.resolve(
          getLocalDietReminders({
            loggedMealTypes: [],
            saltG: saltVal,
            fluidMl: fluidVal,
            saltTargetG: targets.salt_g,
            fluidTargetMl: targets.fluid_ml,
          })
        ),
        Promise.resolve(
          getLocalWorkoutReminders({
            workoutsToday: todayWorkoutsDone,
            workoutsThisWeek: workoutsDone,
            weeklyWorkoutTarget: workoutsTarget,
          })
        ),
      ]);
      setUnreadCount(count ?? 0);
      setHasLocalReminder(dietReminders.length > 0 || workoutReminders.length > 0);
    } catch {
      // Non-blocking badge check
    }
  }, [usePreview, calVal, saltVal, fluidVal, targets, todayWorkoutsDone, workoutsDone, workoutsTarget]);

  useFocusEffect(
    useCallback(() => {
      void refreshBellBadge();
    }, [refreshBellBadge])
  );

  useEffect(() => {
    if (usePreview) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        setCurrentUserId(me.user.id);
        const [{ data: overview }, { data: profileRow }, targetRow, dailyRows, todayCheckin, assignedRows, todayWorkoutLogs] = await Promise.all([
          supabase
            .from('v_user_overview')
            .select('full_name, role, weeks_since_surgery, latest_meld_score, workouts_this_week, weekly_workout_target')
            .eq('id', me.user.id)
            .maybeSingle(),
          supabase.from('profiles').select('emergency_contact').eq('id', me.user.id).maybeSingle(),
          dailyTargetsRepo.getForUser(me.user.id),
          foodLogsRepo.getDailyTotals(me.user.id, today, today),
          checkinsRepo.getByDate(me.user.id, today).catch(() => null),
          assignedWorkoutsRepo.listForPatient(me.user.id).catch(() => []),
          workoutLogsRepo.listByDate(me.user.id, today).catch(() => []),
        ]);
        if (!active) return;
        const pending = assignedRows.find(
          (aw) =>
            !todayWorkoutLogs.some(
              (l) =>
                (aw.video_id && l.video_id === aw.video_id) ||
                (!aw.video_id && l.video_title_snapshot === aw.video_title_snapshot)
            )
        );
        setNextWorkout(
          pending
            ? { title: pending.video_title_snapshot, durationSecs: pending.duration_secs }
            : null
        );
        setTodayWorkoutsTotal(assignedRows.length);
        setTodayWorkoutsDone(
          assignedRows.length > 0
            ? assignedRows.filter((aw) =>
                todayWorkoutLogs.some(
                  (l) =>
                    ((aw.video_id && l.video_id === aw.video_id) ||
                      (!aw.video_id && l.video_title_snapshot === aw.video_title_snapshot)) &&
                    l.status === 'done'
                )
              ).length
            : todayWorkoutLogs.filter((l) => l.status === 'done').length
        );
        if (profileRow?.emergency_contact) {
          setEmergencyContact(String(profileRow.emergency_contact));
        }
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

  const protPct =
    targets.protein_g > 0 ? Math.min(100, Math.round((protVal / targets.protein_g) * 100)) : 0;
  const fluidPct =
    targets.fluid_ml > 0 ? Math.min(100, Math.round((fluidVal / targets.fluid_ml) * 100)) : 0;

  // 220-degree rounded gauge geometry (center 60,56, radius 44)
  const gCx = 60;
  const gCy = 56;
  const gR = 44;
  const gStartDeg = 160;
  const gSweepDeg = 220;
  const degToRad = (d: number) => (d * Math.PI) / 180;
  const polar = (deg: number) => ({
    x: gCx + gR * Math.cos(degToRad(deg)),
    y: gCy + gR * Math.sin(degToRad(deg)),
  });
  const gStart = polar(gStartDeg);
  const gEnd = polar(gStartDeg + gSweepDeg);
  const gaugePath = `M ${gStart.x.toFixed(2)} ${gStart.y.toFixed(2)} A ${gR} ${gR} 0 1 1 ${gEnd.x.toFixed(2)} ${gEnd.y.toFixed(2)}`;
  const gaugeArcLen = (gSweepDeg / 360) * 2 * Math.PI * gR;

  const todayWorkoutPct =
    todayWorkoutsTotal > 0
      ? Math.min(100, Math.round((todayWorkoutsDone / todayWorkoutsTotal) * 100))
      : todayWorkoutsDone > 0
        ? 100
        : 0;

  const metricCards = [
    {
      key: 'calories',
      label: t('metrics.calories', locale),
      value: `${calVal}`,
      unit: 'kcal',
      sub: `of ${targets.calories_kcal}`,
      pct: calPct,
      icon: Flame,
      color: palette.primary,
      bg: palette.secondary,
      fullWidth: false,
      route: '/(tabs)/nutrition' as const,
    },
    {
      key: 'protein',
      label: t('metrics.protein', locale),
      value: `${protVal}`,
      unit: 'g',
      sub: `of ${targets.protein_g}g`,
      pct: protPct,
      icon: Utensils,
      color: NEUTRALS.success,
      bg: NEUTRALS.successBg,
      fullWidth: false,
      route: '/(tabs)/nutrition' as const,
    },
    {
      key: 'salt',
      label: t('metrics.salt', locale),
      value: `${saltVal}`,
      unit: 'g',
      sub: `max ${targets.salt_g}g`,
      pct: saltPct,
      icon: Activity,
      color: saltPct >= 100 ? NEUTRALS.danger : NEUTRALS.warning,
      bg: saltPct >= 100 ? NEUTRALS.dangerBg : NEUTRALS.warningBg,
      fullWidth: false,
      route: '/(tabs)/nutrition' as const,
    },
    {
      key: 'fluid',
      label: t('metrics.fluid', locale),
      value: `${fluidVal}`,
      unit: 'ml',
      sub: `of ${targets.fluid_ml}ml`,
      pct: fluidPct,
      icon: Droplets,
      color: NEUTRALS.fluid,
      bg: NEUTRALS.fluidBg,
      fullWidth: false,
      route: '/(tabs)/nutrition' as const,
    },
    {
      key: 'workouts',
      label: 'Workouts Today',
      value: todayWorkoutsTotal > 0 ? `${todayWorkoutsDone}/${todayWorkoutsTotal}` : `${todayWorkoutsDone}`,
      unit: todayWorkoutsTotal > 0 ? 'done' : 'logged',
      sub: nextWorkout ? `Next: ${nextWorkout.title}` : `${workoutsDone}/${workoutsTarget} this week`,
      pct: todayWorkoutPct,
      icon: Dumbbell,
      color: palette.primary,
      bg: palette.secondary,
      fullWidth: true,
      route: '/(tabs)/workout' as const,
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
                onPress={() => {
                  setSosOpen(true);
                  if (isSupabaseConfigured && !bypassRole) {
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
                style={styles.sosBtn}
                accessibilityLabel="Emergency SOS"
              >
                <Text style={styles.sosBtnText}>SOS</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/notifications')}
                style={styles.circleIconBtn}
                accessibilityLabel="Notifications"
              >
                <Bell size={18} color="#0F172A" />
                {unreadCount > 0 ? (
                  <View style={styles.bellCountBadge}>
                    <Text style={styles.bellCountText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                  </View>
                ) : hasLocalReminder ? (
                  <View style={styles.bellDotBadge} />
                ) : null}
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

        {/* Health Metrics 2x2 Gauge Grid */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Health Metrics</Text>
          </View>

          <View style={styles.metricsGrid}>
            {metricCards.map((item) => {
              const clamped = Math.max(0, Math.min(100, item.pct));
              const dashOffset = gaugeArcLen * (1 - clamped / 100);
              const knob = polar(gStartDeg + (gSweepDeg * clamped) / 100);
              const isOver = item.pct >= 100 && item.key === 'salt';
              return (
                <Pressable
                  key={item.key}
                  onPress={() => router.push(item.route)}
                  style={[
                    styles.metricCard,
                    styles.gaugeCard,
                    item.fullWidth ? styles.fullWidthCard : styles.gridCard,
                  ]}
                >
                  <View style={styles.gaugeWrap}>
                    <Svg width={132} height={84} viewBox="0 0 120 78">
                      <Path
                        d={gaugePath}
                        stroke={item.bg}
                        strokeWidth={11}
                        strokeLinecap="round"
                        fill="none"
                      />
                      <Path
                        d={gaugePath}
                        stroke={item.color}
                        strokeWidth={11}
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={`${gaugeArcLen} ${gaugeArcLen}`}
                        strokeDashoffset={dashOffset}
                      />
                      {clamped > 0 && (
                        <Circle
                          cx={knob.x}
                          cy={knob.y}
                          r={6}
                          fill="#FFFFFF"
                          stroke={item.color}
                          strokeWidth={3.5}
                        />
                      )}
                    </Svg>
                    <View style={styles.gaugeCenter}>
                      <Text style={styles.gaugeValue}>{item.value}</Text>
                      <Text style={styles.gaugeUnit}>{item.unit}</Text>
                    </View>
                  </View>

                  <Text style={styles.gaugeLabel}>{item.label}</Text>
                  <View style={styles.gaugeFooter}>
                    <Text style={styles.metricSub}>{item.sub}</Text>
                    <View style={[styles.pctPill, { backgroundColor: item.bg }]}>
                      <Text style={[styles.pctPillText, { color: item.color }]}>
                        {isOver ? 'Over' : `${clamped}%`}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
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

        {/* Progress & Trends (moved from Diet & Workouts) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Progress &amp; Trends</Text>
          <HomeProgressCard accentColor={palette.primary} userId={currentUserId} />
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

          <Pressable
            onPress={() =>
              void Linking.openURL(`${process.env.EXPO_PUBLIC_SITE_URL || 'https://livfit.app'}/blog`)
            }
            style={styles.careCard}
          >
            <View style={[styles.metricIconWrap, { backgroundColor: '#F1F5F9' }]}>
              <BookOpen size={18} color="#334155" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sessionTitle}>Recovery Guides &amp; Blog</Text>
              <Text style={styles.activitySub}>Read tips from your care team</Text>
            </View>
            <ChevronRight size={18} color="#94A3B8" />
          </Pressable>
        </View>
      </ScrollView>

      {/* Emergency SOS Modal */}
      <Modal
        visible={sosOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSosOpen(false)}
      >
        <View style={styles.sosBackdrop}>
          <View style={styles.sosSheet}>
            <View style={styles.sosHeader}>
              <View style={styles.sosTitleRow}>
                <View style={styles.sosIconCircle}>
                  <AlertTriangle size={18} color={NEUTRALS.danger} />
                </View>
                <Text style={styles.sosTitle}>Emergency Help (SOS)</Text>
              </View>
              <Pressable onPress={() => setSosOpen(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <Text style={styles.sosSubtitle}>
              Seek immediate care for high fever, severe belly pain, yellowing skin/eyes,
              confusion, sudden swelling, or vomiting blood.
            </Text>

            <Pressable
              onPress={() => void Linking.openURL('tel:112')}
              style={styles.sosPrimaryBtn}
            >
              <Phone size={18} color="#FFFFFF" />
              <Text style={styles.sosPrimaryText}>Call Emergency (112)</Text>
            </Pressable>

            {emergencyContact ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${emergencyContact}`)}
                style={styles.sosSecondaryBtn}
              >
                <Phone size={17} color="#0F172A" />
                <Text style={styles.sosSecondaryText}>
                  Call Emergency Contact ({emergencyContact})
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  setSosOpen(false);
                  router.push('/(tabs)/profile');
                }}
                style={styles.sosSecondaryBtn}
              >
                <Phone size={17} color="#64748B" />
                <Text style={styles.sosSecondaryText}>Add Emergency Contact in Profile</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                setSosOpen(false);
                router.push('/(tabs)/chat');
              }}
              style={[styles.sosSecondaryBtn, { borderColor: palette.border, backgroundColor: palette.secondary }]}
            >
              <MessageSquare size={17} color={palette.primary} />
              <Text style={[styles.sosSecondaryText, { color: palette.primary }]}>
                Message Care Team
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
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
  bellCountBadge: {
    position: 'absolute',
    top: -3,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#BE123C',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },
  bellDotBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#BE123C',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  sosBtn: {
    backgroundColor: '#BE123C',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  sosBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sosBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  sosSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 12,
  },
  sosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sosTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sosIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sosSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: '#475569',
  },
  sosPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#BE123C',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  sosPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  sosSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAFC',
  },
  sosSecondaryText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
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
    marginTop: 14,
    paddingHorizontal: 14,
    gap: 10,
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
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  fullWidthCard: {
    width: '100%',
    minHeight: 152,
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
  },
  gridCard: {
    width: '48%',
    flexGrow: 1,
    minHeight: 164,
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
  },
  gaugeCard: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  gaugeWrap: {
    width: 132,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  gaugeCenter: {
    position: 'absolute',
    bottom: 10,
    alignItems: 'center',
  },
  gaugeValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  gaugeUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: -3,
  },
  gaugeLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  gaugeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  pctPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pctPillText: {
    fontSize: 10,
    fontWeight: '800',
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
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 14,
    gap: 12,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 14,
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
