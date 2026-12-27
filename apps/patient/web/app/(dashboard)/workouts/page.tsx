'use client';

import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, CardContent, YoutubePlayer } from '@livfit/ui';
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
import { CheckCircle2, Clock, Play, SkipForward, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type WorkoutMode = 'progress' | 'library';
type ProgressPeriod = 'weekly' | 'monthly';

const SAMPLE_VIDEOS: WorkoutVideo[] = [
  {
    id: 'w1',
    title: 'Gentle Morning Stretch',
    description: 'Low-impact mobility sequence safe from week 1 after surgery.',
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

const WEEKLY_DATA = [
  { label: 'Wk 1', mins: 70 },
  { label: 'Wk 2', mins: 95 },
  { label: 'Wk 3', mins: 80 },
  { label: 'Wk 4', mins: 100 },
];

const MONTHLY_DATA = [
  { label: 'Oct', mins: 260 },
  { label: 'Nov', mins: 310 },
  { label: 'Dec', mins: 345 },
];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function PatientWorkoutsPage() {
  const [mode, setMode] = useState<WorkoutMode>('progress');
  const [period, setPeriod] = useState<ProgressPeriod>('weekly');
  const [intensity, setIntensity] = useState<'all' | WorkoutIntensity>('all');
  const [recoveryWeek, setRecoveryWeek] = useState<number | null>(isSupabaseConfigured ? null : 6);
  const [filterByRecoveryWeek, setFilterByRecoveryWeek] = useState(true);
  const [weeklyTarget, setWeeklyTarget] = useState(5);
  const [weeklyDoneCount, setWeeklyDoneCount] = useState(isSupabaseConfigured ? 0 : 3);
  const [weeklyMins, setWeeklyMins] = useState(isSupabaseConfigured ? 0 : 100);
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
          {
            id: 'aw-2',
            patient_id: 'preview',
            video_id: 'w2',
            video_title_snapshot: 'Guided Dumbbell Curls',
            category_snapshot: 'upper_body',
            intensity_snapshot: 'medium',
            duration_secs: 645,
            video_url_snapshot: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
            assigned_by: null,
            created_at: '',
          },
        ]
  );
  const [activeVideo, setActiveVideo] = useState<{
    video_id: string;
    title: string;
    video_url: string;
    duration_secs: number;
    intensity?: string | null;
    category?: string | null;
  } | null>(null);
  const [todayLogs, setTodayLogs] = useState<WorkoutLogRecord[]>(isSupabaseConfigured ? [] : SAMPLE_LOGS);
  const [weeklyData, setWeeklyData] = useState(isSupabaseConfigured ? [] as { label: string; mins: number }[] : WEEKLY_DATA);
  const [monthlyData, setMonthlyData] = useState(isSupabaseConfigured ? [] as { label: string; mins: number }[] : MONTHLY_DATA);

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
        setWeeklyData(
          weekly.slice().reverse().map((w) => ({ label: w.week_start.slice(5), mins: Math.round(Number(w.total_duration_secs) / 60) }))
        );
        setMonthlyData(
          monthly.slice().reverse().map((m) => ({ label: m.month_start.slice(0, 7), mins: Math.round(Number(m.total_duration_secs) / 60) }))
        );
      } catch (err) {
        console.error('Failed to load workouts:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [todayKey]);

  const filtered = useMemo(
    () =>
      videos.filter((v) => {
        if (intensity !== 'all' && v.intensity !== intensity) return false;
        if (filterByRecoveryWeek && recoveryWeek !== null && v.suitable_from_week > recoveryWeek) return false;
        return true;
      }),
    [videos, intensity, filterByRecoveryWeek, recoveryWeek]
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
        console.error('Failed to log workout:', err);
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
        console.error('Failed to undo workout log:', err);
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
    if (typeof window !== 'undefined' && !window.confirm(`Remove "${log.video_title_snapshot}" from today's log?`)) {
      return;
    }
    void undoLog(log);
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

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Workouts</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your weekly workout goal or browse YouTube Unlisted recovery videos.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant={mode === 'progress' ? 'default' : 'outline'} size="sm" onClick={() => setMode('progress')}>
            Goal &amp; Log
          </Button>
          <Button variant={mode === 'library' ? 'default' : 'outline'} size="sm" onClick={() => setMode('library')}>
            Videos
          </Button>
        </div>
      </div>

      {/* Granulated Weekly Goal Progress Pill */}
      <div className="max-w-md space-y-1.5 rounded-xl border border-primary/20 bg-secondary/60 px-4 py-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-foreground">Weekly workout goal</span>
          <span className="font-bold tabular-nums text-primary">
            {weeklyDoneCount} of {weeklyTarget} workouts
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-background/80">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${goalPct}%` }} />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{weeklyMins} min completed this week</span>
          <span className="font-semibold tabular-nums text-primary">{goalPct}%</span>
        </div>
      </div>

      {mode === 'progress' ? (
        <div className="space-y-5">
          <Card className="border-border/60 shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">Today&apos;s workouts</h2>
                <p className="text-xs text-muted-foreground">
                  {assigned.length > 0
                    ? `${assignedDoneCount} of ${assigned.length} planned completed${extraLogs.length > 0 ? ` · ${extraLogs.length} extra` : ''}`
                    : `${todayLogs.filter((l) => l.status === 'done').length} completed today`}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setMode('library')}>
                Videos
              </Button>
            </div>
            <CardContent className="space-y-2.5 p-4 sm:p-5">
              {assigned.length === 0 && todayLogs.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  Nothing scheduled or logged yet today. Open the <strong>Videos</strong> tab to pick a recovery session.
                </div>
              ) : (
                <>
                  {assigned.map((aw) => {
                    const existing = todayLogs.find(
                      (l) =>
                        (aw.video_id && l.video_id === aw.video_id) ||
                        (!aw.video_id && l.video_title_snapshot === aw.video_title_snapshot)
                    );
                    const rowTone =
                      existing?.status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : existing?.status === 'skipped'
                          ? 'border-amber-200 bg-amber-50/60'
                          : 'border-border bg-background';
                    return (
                      <div
                        key={aw.id}
                        className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 ${rowTone}`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{aw.video_title_snapshot}</span>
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
                            <p className="text-xs leading-relaxed text-foreground/85">{aw.instructions}</p>
                          )}
                        </div>
                        {existing ? (
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={existing.status === 'done' ? 'secondary' : 'outline'}
                              className={
                                existing.status === 'done'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'border-amber-300 bg-amber-100 text-amber-900'
                              }
                            >
                              {existing.status === 'done' ? 'Done' : 'Skipped'}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => confirmRemoveLog(existing)}
                              aria-label={`Remove ${aw.video_title_snapshot}`}
                              title="Remove from today's log"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/5 text-slate-600 transition hover:bg-slate-900/10 hover:text-slate-900"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : aw.video_url_snapshot ? (
                          <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() =>
                              setActiveVideo({
                                video_id: aw.video_id ?? aw.id,
                                title: aw.video_title_snapshot,
                                video_url: aw.video_url_snapshot ?? '',
                                duration_secs: aw.duration_secs,
                                intensity: aw.intensity_snapshot,
                                category: aw.category_snapshot,
                              })
                            }
                          >
                            <Play className="h-3.5 w-3.5" />
                            Start
                          </Button>
                        ) : (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              onClick={() =>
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
                            >
                              Done
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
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
                                  'skipped'
                                )
                              }
                            >
                              Skip
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {extraLogs.length > 0 && (
                    <div className="space-y-2 border-t border-border pt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Extra today
                      </p>
                      {extraLogs.map((log) => (
                        <div
                          key={log.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                            log.status === 'done'
                              ? 'border-emerald-200 bg-emerald-50/60'
                              : 'border-amber-200 bg-amber-50/60'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-semibold text-foreground">{log.video_title_snapshot}</div>
                            <p className="text-xs text-muted-foreground">
                              Extra session · {formatDuration(log.duration_secs)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={log.status === 'done' ? 'secondary' : 'outline'}
                              className={
                                log.status === 'done'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'border-amber-300 bg-amber-100 text-amber-900'
                              }
                            >
                              {log.status === 'done' ? 'Done' : 'Skipped'}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => confirmRemoveLog(log)}
                              aria-label={`Remove ${log.video_title_snapshot}`}
                              title="Remove from today's log"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/5 text-slate-600 transition hover:bg-slate-900/10 hover:text-slate-900"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as 'all' | WorkoutIntensity)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All intensities</option>
              {WORKOUT_INTENSITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {recoveryWeek !== null && (
              <Button
                size="sm"
                variant={filterByRecoveryWeek ? 'secondary' : 'outline'}
                onClick={() => setFilterByRecoveryWeek((v) => !v)}
              >
                {filterByRecoveryWeek ? `Safe for Week ${recoveryWeek}` : 'Showing all weeks'}
              </Button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((video) => {
              const ytId = extractYouTubeVideoId(video.video_url) ?? '';
              const existing = todayLogs.find((l) => l.video_id === video.id);
              const thumbUrl = video.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '');
              return (
                <Card key={video.id} className="overflow-hidden border-border/60 shadow-sm">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveVideo({
                        video_id: video.id,
                        title: video.title,
                        video_url: video.video_url,
                        duration_secs: video.duration_secs,
                        intensity: video.intensity,
                        category: video.category,
                      })
                    }
                    className="group relative block aspect-video w-full overflow-hidden bg-slate-900"
                  >
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt={video.title}
                        className="h-full w-full object-cover opacity-90 transition-transform group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                        <Play className="ml-0.5 h-5 w-5" />
                      </div>
                    </div>
                  </button>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-foreground">{video.title}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">{video.description}</p>
                      </div>
                      {existing?.status === 'done' && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="capitalize">
                        {video.category.replace('_', ' ')}
                      </Badge>
                      <Badge variant="outline" className="capitalize">{video.intensity}</Badge>
                      <Badge variant="secondary" className="gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDuration(video.duration_secs)}
                      </Badge>
                      <Badge variant="outline">Week {video.suitable_from_week}+</Badge>
                    </div>
                    {existing ? (
                      <Button variant="outline" className="w-full gap-1.5" onClick={() => confirmRemoveLog(existing)}>
                        {existing.status === 'done' ? 'Completed — Remove' : 'Skipped — Remove'}
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          className="flex-1 gap-1.5"
                          onClick={() =>
                            setActiveVideo({
                              video_id: video.id,
                              title: video.title,
                              video_url: video.video_url,
                              duration_secs: video.duration_secs,
                              intensity: video.intensity,
                              category: video.category,
                            })
                          }
                        >
                          <Play className="h-4 w-4" />
                          Start
                        </Button>
                        <Button variant="outline" className="gap-1" onClick={() => logWorkout(video, 'skipped')}>
                          <SkipForward className="h-4 w-4" />
                          Skip
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* YouTube Workout Focus Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-2xl overflow-hidden border-border shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-foreground">{activeVideo.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {formatDuration(activeVideo.duration_secs)}
                  {activeVideo.intensity ? ` · ${activeVideo.intensity}` : ''}
                  {activeVideo.category ? ` · ${activeVideo.category.replace('_', ' ')}` : ''}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setActiveVideo(null)} aria-label="Close video modal">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <YoutubePlayer
              videoId={extractYouTubeVideoId(activeVideo.video_url) ?? ''}
              title={activeVideo.title}
              className="rounded-none"
            />
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-4">
              <Button
                variant="outline"
                onClick={() => {
                  const v = videos.find((it) => it.id === activeVideo.video_id) ?? {
                    id: activeVideo.video_id,
                    title: activeVideo.title,
                    description: null,
                    category: (activeVideo.category as WorkoutVideo['category']) ?? 'mobility',
                    intensity: (activeVideo.intensity as WorkoutVideo['intensity']) ?? 'easy',
                    duration_secs: activeVideo.duration_secs,
                    suitable_from_week: 0,
                    source_type: 'youtube' as const,
                    video_url: activeVideo.video_url,
                    thumbnail_url: null,
                    is_published: true,
                    created_by: null,
                    created_at: '',
                    updated_at: '',
                  };
                  void logWorkout(v, 'skipped');
                  setActiveVideo(null);
                }}
              >
                Skip
              </Button>
              <Button
                onClick={() => {
                  const v = videos.find((it) => it.id === activeVideo.video_id) ?? {
                    id: activeVideo.video_id,
                    title: activeVideo.title,
                    description: null,
                    category: (activeVideo.category as WorkoutVideo['category']) ?? 'mobility',
                    intensity: (activeVideo.intensity as WorkoutVideo['intensity']) ?? 'easy',
                    duration_secs: activeVideo.duration_secs,
                    suitable_from_week: 0,
                    source_type: 'youtube' as const,
                    video_url: activeVideo.video_url,
                    thumbnail_url: null,
                    is_published: true,
                    created_by: null,
                    created_at: '',
                    updated_at: '',
                  };
                  void logWorkout(v, 'done');
                  setActiveVideo(null);
                }}
              >
                Mark as done
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
