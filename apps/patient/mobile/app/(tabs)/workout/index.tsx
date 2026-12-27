import { useEffect, useMemo, useState } from 'react';
import {
  assignedWorkoutsRepo,
  extractYouTubeVideoId,
  formatDuration,
  isSupabaseConfigured,
  supabase,
  WORKOUT_INTENSITY_OPTIONS,
  workoutLogsRepo,
  workoutVideosRepo,
  type AssignedWorkout,
  type WorkoutIntensity,
  type WorkoutLogRecord,
  type WorkoutVideo,
} from '@livfit/lib';
import { CheckCircle2, Clock, ExternalLink, Filter, Play, SkipForward, X } from 'lucide-react-native';
import { Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Badge, Button, Card, ProgressBar, SegmentedControl } from '../../../components/ui/primitives';
import { NEUTRALS, ROLE_PALETTES } from '../../../constants/palette';
import { getDevBypassRole } from '../../../lib/devAuth';

type WorkoutMode = 'progress' | 'library';
type ProgressPeriod = 'weekly' | 'monthly';

const SAMPLE_VIDEOS: WorkoutVideo[] = [
  {
    id: 'w1',
    title: 'Gentle Morning Stretch',
    description: 'Light mobility sequence safe from week 1 after surgery.',
    category: 'mobility',
    intensity: 'easy',
    duration_secs: 480,
    suitable_from_week: 1,
    source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=EngW7tLk6R8',
    thumbnail_url: null,
    is_published: true,
    created_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'w2',
    title: 'Guided Dumbbell Curls',
    description: 'Enhance arm strength and controlled breathing with light dumbbells.',
    category: 'upper_body',
    intensity: 'medium',
    duration_secs: 645,
    suitable_from_week: 4,
    source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
    thumbnail_url: null,
    is_published: true,
    created_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'w3',
    title: 'Full Body Recovery Flow',
    description: 'Low-impact full-body conditioning for week 6+ recovery.',
    category: 'full_body',
    intensity: 'medium',
    duration_secs: 1500,
    suitable_from_week: 6,
    source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=EngW7tLk6R8',
    thumbnail_url: null,
    is_published: true,
    created_by: null,
    created_at: '',
    updated_at: '',
  },
];

const SAMPLE_LOGS: WorkoutLogRecord[] = [
  {
    id: 'wl-1',
    user_id: 'preview',
    video_id: 'w1',
    video_title_snapshot: 'Gentle Morning Stretch',
    category_snapshot: 'mobility',
    intensity_snapshot: 'easy',
    duration_secs: 480,
    status: 'done',
    log_date: new Date().toISOString().slice(0, 10),
    completed_at: new Date().toISOString(),
  },
];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function WorkoutsTabScreen() {
  const role = (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient';
  const palette = ROLE_PALETTES[role];

  const [mode, setMode] = useState<WorkoutMode>('progress');
  const [period, setPeriod] = useState<ProgressPeriod>('weekly');
  const [intensityFilter, setIntensityFilter] = useState<'all' | WorkoutIntensity>('all');
  const [recoveryWeek, setRecoveryWeek] = useState<number | null>(isSupabaseConfigured ? null : 6);
  const [filterByRecoveryWeek, setFilterByRecoveryWeek] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<WorkoutVideo | null>(null);
  const [videos, setVideos] = useState<WorkoutVideo[]>(isSupabaseConfigured ? [] : SAMPLE_VIDEOS);
  const [assigned, setAssigned] = useState<AssignedWorkout[]>(
    isSupabaseConfigured
      ? []
      : [
          {
            id: 'aw-1',
            patient_id: 'preview',
            video_id: 'w1',
            video_title_snapshot: 'Gentle Morning Stretch',
            category_snapshot: 'mobility',
            intensity_snapshot: 'easy',
            duration_secs: 480,
            video_url_snapshot: 'https://www.youtube.com/watch?v=EngW7tLk6R8',
            assigned_by: null,
            created_at: '',
          },
        ]
  );
  const [todayLogs, setTodayLogs] = useState<WorkoutLogRecord[]>(isSupabaseConfigured ? [] : SAMPLE_LOGS);
  const [weeklyTarget, setWeeklyTarget] = useState(5);
  const [weeklyDoneCount, setWeeklyDoneCount] = useState(isSupabaseConfigured ? 0 : 3);
  const [weeklyMins, setWeeklyMins] = useState(isSupabaseConfigured ? 0 : 100);
  const [weeklyBars, setWeeklyBars] = useState<{ value: number; label: string }[]>(
    isSupabaseConfigured
      ? []
      : [
          { value: 70, label: 'W1' },
          { value: 95, label: 'W2' },
          { value: 80, label: 'W3' },
          { value: 100, label: 'W4' },
        ]
  );
  const [monthlyBars, setMonthlyBars] = useState<{ value: number; label: string }[]>(
    isSupabaseConfigured
      ? []
      : [
          { value: 260, label: 'Oct' },
          { value: 310, label: 'Nov' },
          { value: 345, label: 'Dec' },
        ]
  );

  const todayKey = toLocalDateKey(new Date());

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const videoList = await workoutVideosRepo.list();
        if (!active) return;
        setVideos(videoList);
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const [{ data: ov }, logsToday, weekly, monthly, assignedList] = await Promise.all([
          supabase
            .from('v_user_overview')
            .select('weeks_since_surgery, weekly_workout_target, workouts_this_week')
            .eq('id', me.user.id)
            .maybeSingle(),
          workoutLogsRepo.listByDate(me.user.id, todayKey),
          workoutLogsRepo.getWeeklyTotals(me.user.id, 6),
          workoutLogsRepo.getMonthlyTotals(me.user.id, 6),
          assignedWorkoutsRepo.listForPatient(me.user.id),
        ]);
        if (!active) return;
        setAssigned(assignedList);
        if (ov) {
          setRecoveryWeek((ov.weeks_since_surgery as number) ?? null);
          setWeeklyTarget(Number(ov.weekly_workout_target ?? 5));
          setWeeklyDoneCount(Number(ov.workouts_this_week ?? 0));
        }
        setTodayLogs(logsToday);
        setWeeklyMins(Math.round(Number(weekly[0]?.total_duration_secs ?? 0) / 60));
        setWeeklyBars(
          weekly.slice().reverse().map((w) => ({ value: Math.round(Number(w.total_duration_secs) / 60), label: w.week_start.slice(5) }))
        );
        setMonthlyBars(
          monthly.slice().reverse().map((m) => ({ value: Math.round(Number(m.total_duration_secs) / 60), label: m.month_start.slice(2, 7) }))
        );
      } catch (err) {
        console.error('Failed to load mobile workouts:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [todayKey]);

  const filtered = useMemo(
    () =>
      videos.filter((v) => {
        if (intensityFilter !== 'all' && v.intensity !== intensityFilter) return false;
        if (filterByRecoveryWeek && recoveryWeek !== null && v.suitable_from_week > recoveryWeek) return false;
        return true;
      }),
    [videos, intensityFilter, filterByRecoveryWeek, recoveryWeek]
  );

  const logWorkout = async (video: WorkoutVideo, status: 'done' | 'skipped') => {
    if (todayLogs.some((l) => l.video_id === video.id)) return;
    if (isSupabaseConfigured) {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) return;
        const created = await workoutLogsRepo.logCompletion({
          user_id: me.user.id,
          video_id: video.id,
          video_title_snapshot: video.title,
          duration_secs: video.duration_secs,
          status,
          log_date: todayKey,
        });
        setTodayLogs((prev) => [created, ...prev]);
      } catch (err) {
        console.error('Failed to log mobile workout:', err);
        return;
      }
    } else {
      setTodayLogs((prev) => [
        {
          id: `wl-${Date.now()}`,
          user_id: 'preview',
          video_id: video.id,
          video_title_snapshot: video.title,
          category_snapshot: video.category,
          intensity_snapshot: video.intensity,
          duration_secs: video.duration_secs,
          status,
          log_date: todayKey,
          completed_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    if (status === 'done') {
      setWeeklyDoneCount((c) => c + 1);
      setWeeklyMins((m) => m + Math.round(video.duration_secs / 60));
    }
  };

  const undoLog = async (log: WorkoutLogRecord) => {
    if (isSupabaseConfigured) {
      try {
        await workoutLogsRepo.remove(log.id);
      } catch (err) {
        console.error('Failed to undo mobile workout:', err);
        return;
      }
    }
    setTodayLogs((prev) => prev.filter((item) => item.id !== log.id));
    if (log.status === 'done') {
      setWeeklyDoneCount((c) => Math.max(0, c - 1));
      setWeeklyMins((m) => Math.max(0, m - Math.round(log.duration_secs / 60)));
    }
  };

  const confirmRemoveLog = (log: WorkoutLogRecord) => {
    Alert.alert(
      'Remove workout log?',
      `Remove "${log.video_title_snapshot}" from today's log?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void undoLog(log) },
      ]
    );
  };

  const assignedDoneCount = assigned.filter((a) =>
    todayLogs.some(
      (l) =>
        ((a.video_id && l.video_id === a.video_id) ||
          (!a.video_id && l.video_title_snapshot === a.video_title_snapshot)) &&
        l.status === 'done'
    )
  ).length;
  const extraLogs = todayLogs.filter(
    (l) =>
      !assigned.some(
        (a) =>
          (a.video_id && l.video_id === a.video_id) ||
          (!a.video_id && l.video_title_snapshot === a.video_title_snapshot)
      )
  );
  const goalPct = weeklyTarget > 0 ? Math.min(100, Math.round((weeklyDoneCount / weeklyTarget) * 100)) : 0;
  const intensityVariant = (intensity: WorkoutIntensity) =>
    intensity === 'easy' ? 'success' : intensity === 'medium' ? 'warning' : 'danger';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <SegmentedControl<WorkoutMode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'progress', label: 'Goal & Log' },
          { value: 'library', label: 'Videos' },
        ]}
      />

      {/* Granulated Weekly Goal Progress Pill */}
      <View style={[styles.goalPill, { borderColor: palette.border, backgroundColor: palette.secondary }]}>
        <View style={styles.between}>
          <Text style={styles.goalTitle}>Weekly workout goal</Text>
          <Text style={[styles.goalCount, { color: palette.primary }]}>
            {weeklyDoneCount} of {weeklyTarget}
          </Text>
        </View>
        <ProgressBar value={weeklyDoneCount} max={weeklyTarget} color={palette.primary} />
        <View style={styles.between}>
          <Text style={styles.metaText}>{weeklyMins} min completed this week</Text>
          <Text style={[styles.goalPct, { color: palette.primary }]}>{goalPct}%</Text>
        </View>
      </View>

      {mode === 'progress' ? (
        <View style={styles.listGap}>
          <Card style={styles.cardGap}>
            <View style={styles.between}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.cardTitle}>Today&apos;s workouts</Text>
                <Text style={styles.metaText}>
                  {assigned.length > 0
                    ? `${assignedDoneCount} of ${assigned.length} planned completed${extraLogs.length > 0 ? ` · ${extraLogs.length} extra` : ''}`
                    : `${todayLogs.filter((l) => l.status === 'done').length} completed today`}
                </Text>
              </View>
              <Button size="sm" variant="outline" label="Videos" onPress={() => setMode('library')} />
            </View>

            {assigned.length === 0 && todayLogs.length === 0 ? (
              <Text style={styles.metaText}>
                Nothing scheduled or logged yet today. Tap Videos to pick a recovery session.
              </Text>
            ) : (
              <>
                {assigned.map((aw) => {
                  const existing = todayLogs.find(
                    (l) =>
                      (aw.video_id && l.video_id === aw.video_id) ||
                      (!aw.video_id && l.video_title_snapshot === aw.video_title_snapshot)
                  );
                  return (
                    <View
                      key={aw.id}
                      style={[
                        styles.unifiedRow,
                        existing?.status === 'done' && styles.unifiedRowDone,
                        existing?.status === 'skipped' && styles.unifiedRowSkipped,
                      ]}
                    >
                      <View style={{ flex: 1, paddingRight: 8, gap: 2 }}>
                        <Text style={styles.entryName}>{aw.video_title_snapshot}</Text>
                        <Text style={styles.metaText}>
                          {[
                            aw.category_snapshot ? aw.category_snapshot.replace('_', ' ') : null,
                            aw.sets_reps || null,
                            formatDuration(aw.duration_secs),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                        {aw.description ? (
                          <Text style={styles.metaText}>{aw.description}</Text>
                        ) : null}
                        {aw.instructions ? (
                          <Text style={[styles.metaText, { color: '#334155', marginTop: 2 }]}>
                            {aw.instructions}
                          </Text>
                        ) : null}
                      </View>
                      {existing ? (
                        <View style={styles.statusActions}>
                          <Badge
                            variant={existing.status === 'done' ? 'success' : 'warning'}
                            label={existing.status === 'done' ? 'Done' : 'Skipped'}
                          />
                          <Pressable
                            onPress={() => confirmRemoveLog(existing)}
                            hitSlop={8}
                            accessibilityLabel={`Remove ${aw.video_title_snapshot}`}
                            style={styles.removeIconBtn}
                          >
                            <X size={13} color="#64748B" />
                          </Pressable>
                        </View>
                      ) : aw.video_url_snapshot ? (
                        <Button
                          size="sm"
                          label="Start"
                          onPress={() =>
                            setActiveVideo({
                              id: aw.video_id ?? aw.id,
                              title: aw.video_title_snapshot,
                              description: aw.description ?? null,
                              category: aw.category_snapshot ?? 'mobility',
                              intensity: aw.intensity_snapshot ?? 'easy',
                              duration_secs: aw.duration_secs,
                              suitable_from_week: 0,
                              source_type: 'youtube',
                              video_url: aw.video_url_snapshot ?? '',
                              thumbnail_url: null,
                              is_published: true,
                              created_by: null,
                              created_at: '',
                              updated_at: '',
                            })
                          }
                        />
                      ) : (
                        <Button
                          size="sm"
                          label="Done"
                          onPress={() =>
                            void logWorkout(
                              {
                                id: aw.video_id ?? '',
                                title: aw.video_title_snapshot,
                                description: aw.description ?? null,
                                category: aw.category_snapshot ?? 'mobility',
                                intensity: aw.intensity_snapshot ?? 'easy',
                                duration_secs: aw.duration_secs,
                                suitable_from_week: 0,
                                source_type: 'youtube',
                                video_url: '',
                                thumbnail_url: null,
                                is_published: true,
                                created_by: null,
                                created_at: '',
                                updated_at: '',
                              },
                              'done'
                            )
                          }
                        />
                      )}
                    </View>
                  );
                })}

                {extraLogs.length > 0 && (
                  <View style={styles.extraSection}>
                    <Text style={styles.extraHeader}>Extra today</Text>
                    {extraLogs.map((log) => (
                      <View
                        key={log.id}
                        style={[
                          styles.unifiedRow,
                          log.status === 'done' && styles.unifiedRowDone,
                          log.status === 'skipped' && styles.unifiedRowSkipped,
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 8, gap: 2 }}>
                          <Text style={styles.entryName}>{log.video_title_snapshot}</Text>
                          <Text style={styles.metaText}>
                            Extra session · {formatDuration(log.duration_secs)}
                          </Text>
                        </View>
                        <View style={styles.statusActions}>
                          <Badge
                            variant={log.status === 'done' ? 'success' : 'warning'}
                            label={log.status === 'done' ? 'Done' : 'Skipped'}
                          />
                          <Pressable
                            onPress={() => confirmRemoveLog(log)}
                            hitSlop={8}
                            accessibilityLabel={`Remove ${log.video_title_snapshot}`}
                            style={styles.removeIconBtn}
                          >
                            <X size={13} color="#64748B" />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </Card>
        </View>
      ) : (
        <View style={styles.listGap}>
          <View style={styles.between}>
            <Text style={styles.cardTitle}>
              {filtered.length} {filtered.length === 1 ? 'video' : 'videos'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {recoveryWeek !== null && (
                <Pressable
                  onPress={() => setFilterByRecoveryWeek((v) => !v)}
                  style={[styles.filterBtn, filterByRecoveryWeek && { backgroundColor: palette.secondary, borderColor: palette.border }]}
                >
                  <Text style={[styles.filterText, filterByRecoveryWeek && { color: palette.primary }]}>
                    {filterByRecoveryWeek ? `Week ${recoveryWeek}` : 'All weeks'}
                  </Text>
                </Pressable>
              )}
              <Pressable onPress={() => setFilterOpen(true)} style={styles.filterBtn}>
                <Filter size={13} color={NEUTRALS.foreground} />
                <Text style={styles.filterText}>Filter</Text>
              </Pressable>
            </View>
          </View>

          {filtered.map((video) => {
            const existing = todayLogs.find((l) => l.video_id === video.id);
            const ytId = extractYouTubeVideoId(video.video_url) ?? '';
            const thumbUrl = video.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '');
            return (
              <Card key={video.id} style={[styles.cardGap, { overflow: 'hidden', padding: 0 }]}>
                <Pressable onPress={() => setActiveVideo(video)} style={styles.thumbWrap}>
                  {thumbUrl ? (
                    <Image source={{ uri: thumbUrl }} style={styles.thumbImg} resizeMode="cover" />
                  ) : null}
                  <View style={styles.thumbOverlay}>
                    <View style={[styles.playCircle, { backgroundColor: palette.primary }]}>
                      <Play size={18} color="#FFFFFF" />
                    </View>
                  </View>
                  <View style={styles.durationPill}>
                    <Text style={styles.durationText}>{formatDuration(video.duration_secs)}</Text>
                  </View>
                </Pressable>

                <View style={{ padding: 14, gap: 10 }}>
                  <View style={styles.between}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.entryName}>{video.title}</Text>
                      {video.description && <Text style={styles.metaText}>{video.description}</Text>}
                    </View>
                    {existing?.status === 'done' && <CheckCircle2 size={20} color={NEUTRALS.success} />}
                  </View>

                  <View style={styles.rowWrap}>
                    <Badge variant="outline" label={video.category.replace('_', ' ')} />
                    <Badge variant={intensityVariant(video.intensity)} label={video.intensity} />
                    <Badge variant="secondary" label={formatDuration(video.duration_secs)} />
                    <Badge variant="outline" label={`Week ${video.suitable_from_week}+`} />
                  </View>

                  {existing ? (
                    <Button
                      variant="outline"
                      label={existing.status === 'done' ? 'Completed — Remove' : 'Skipped — Remove'}
                      onPress={() => confirmRemoveLog(existing)}
                    />
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button style={{ flex: 1, flexDirection: 'row', gap: 6 }} onPress={() => setActiveVideo(video)}>
                        <Play size={14} color="#FFFFFF" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>Start</Text>
                      </Button>
                      <Button
                        variant="outline"
                        style={{ flexDirection: 'row', gap: 5 }}
                        onPress={() => logWorkout(video, 'skipped')}
                      >
                        <SkipForward size={14} color={NEUTRALS.foreground} />
                        <Text style={{ fontSize: 13, fontWeight: '600', color: NEUTRALS.foreground }}>Skip</Text>
                      </Button>
                    </View>
                  )}
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Filter Modal */}
      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.between}>
              <Text style={styles.modalTitle}>Filter videos</Text>
              <Pressable onPress={() => setFilterOpen(false)}>
                <X size={20} color={NEUTRALS.foreground} />
              </Pressable>
            </View>
            <Text style={styles.metaText}>Intensity</Text>
            <View style={styles.rowWrap}>
              {(['all', ...WORKOUT_INTENSITY_OPTIONS.map((o) => o.value)] as const).map((val) => (
                <Pressable
                  key={val}
                  onPress={() => setIntensityFilter(val)}
                  style={[styles.chip, intensityFilter === val && { backgroundColor: palette.primary }]}
                >
                  <Text style={[styles.chipText, intensityFilter === val && { color: '#FFFFFF' }]}>
                    {val === 'all' ? 'All' : val}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Button label="Apply" onPress={() => setFilterOpen(false)} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* YouTube Workout Modal */}
      <Modal visible={Boolean(activeVideo)} transparent animationType="slide" onRequestClose={() => setActiveVideo(null)}>
        <View style={styles.modalBackdrop}>
          {activeVideo && (
            <View style={styles.modalSheet}>
              <View style={styles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>{activeVideo.title}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Clock size={12} color="#64748B" />
                    <Text style={styles.metaText}>
                      {formatDuration(activeVideo.duration_secs)} · {activeVideo.intensity}
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setActiveVideo(null)}>
                  <X size={20} color={NEUTRALS.foreground} />
                </Pressable>
              </View>

              <Button
                variant="outline"
                style={{ flexDirection: 'row', gap: 6 }}
                onPress={() => Linking.openURL(activeVideo.video_url)}
              >
                <ExternalLink size={15} color={NEUTRALS.foreground} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: NEUTRALS.foreground }}>
                  Open YouTube Unlisted video
                </Text>
              </Button>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  style={{ flex: 1 }}
                  label="Mark as done"
                  onPress={() => {
                    void logWorkout(activeVideo, 'done');
                    setActiveVideo(null);
                  }}
                />
                <Button
                  variant="outline"
                  label="Skip"
                  onPress={() => {
                    void logWorkout(activeVideo, 'skipped');
                    setActiveVideo(null);
                  }}
                />
              </View>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F5F2' },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 14 },
  goalPill: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, gap: 6 },
  goalTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  goalCount: { fontSize: 12, fontWeight: '800' },
  goalPct: { fontSize: 11, fontWeight: '700' },
  listGap: { gap: 12 },
  cardGap: { gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  entryName: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  metaText: { fontSize: 11, color: '#64748B' },
  logRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10 },
  unifiedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  unifiedRowDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  unifiedRowSkipped: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  statusActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  removeIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
  },
  extraSection: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 8,
  },
  extraHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  loggedAction: { alignItems: 'flex-end', gap: 4 },
  resetBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  resetText: { fontSize: 11, fontWeight: '600', color: '#64748B', textDecorationLine: 'underline' },
  undoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#F1F5F9' },
  undoText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  filterText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F9' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  thumbWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#0F172A', position: 'relative' },
  thumbImg: { width: '100%', height: '100%' },
  thumbOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  playCircle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  durationText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
