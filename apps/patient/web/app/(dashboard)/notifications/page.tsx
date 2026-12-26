'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, cn } from '@livfit/ui';
import {
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  foodLogsRepo,
  formatDisplayDate,
  getLocalDietReminders,
  getLocalWorkoutReminders,
  isSupabaseConfigured,
  notificationRepo,
  supabase,
  workoutLogsRepo,
  type LocalDietReminder,
  type AppNotification,
} from '@livfit/lib';
import { AlertTriangle, Bell, CheckCircle2, Clock, Droplets, MessageSquare, Utensils, X } from 'lucide-react';

const PREVIEW_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n1',
    user_id: 'preview',
    title: 'Lunch reminder',
    body: 'Time to log your lunch and check your remaining salt & fluid limits.',
    type: 'diet',
    is_read: false,
    created_at: new Date(Date.now() - 15 * 60_000).toISOString(),
  },
  {
    id: 'n2',
    user_id: 'preview',
    title: 'Approaching salt limit',
    body: 'You are at 4.1 / 5.0 g of sodium today. Choose low-salt options for dinner.',
    type: 'alert',
    is_read: false,
    created_at: new Date(Date.now() - 90 * 60_000).toISOString(),
  },
  {
    id: 'n3',
    user_id: 'preview',
    title: 'Care team replied',
    body: 'Your nutritionist updated your meal plan suggestions.',
    type: 'message',
    is_read: true,
    created_at: new Date(Date.now() - 5 * 3600_000).toISOString(),
  },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<AppNotification[]>(
    isSupabaseConfigured ? [] : PREVIEW_NOTIFICATIONS
  );
  const [localReminders, setLocalReminders] = useState<LocalDietReminder[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    const now = new Date();
    const key = `livfit_dismissed_reminders_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const dismissLocalReminder = (id: string) => {
    setDismissedIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      if (typeof window !== 'undefined') {
        const now = new Date();
        const key = `livfit_dismissed_reminders_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  };

  const loadData = useCallback(async () => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (!isSupabaseConfigured) {
      setLocalReminders([
        ...getLocalDietReminders({
          loggedMealTypes: ['breakfast', 'morning_snack', 'lunch'],
          saltG: 2.3,
          fluidMl: 530,
          saltTargetG: DEFAULT_DAILY_TARGET.salt_g,
          fluidTargetMl: DEFAULT_DAILY_TARGET.fluid_ml,
          now,
        }),
        ...getLocalWorkoutReminders({
          workoutsToday: 0,
          workoutsThisWeek: 3,
          weeklyWorkoutTarget: 5,
          now,
        }),
      ]);
      setLoading(false);
      return;
    }
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) {
        setLoading(false);
        return;
      }
      const [data, logsToday, targetRow, workoutLogsToday, ovRes] = await Promise.all([
        notificationRepo.list(me.user.id),
        foodLogsRepo.listByDate(me.user.id, todayKey),
        dailyTargetsRepo.getForUser(me.user.id),
        workoutLogsRepo.listByDate(me.user.id, todayKey),
        supabase
          .from('v_user_overview')
          .select('workouts_this_week, weekly_workout_target')
          .eq('id', me.user.id)
          .maybeSingle(),
      ]);
      setNotifications(data);
      const saltG = logsToday.reduce((sum, l) => sum + Number(l.salt_g || 0), 0);
      const fluidMl = logsToday.reduce((sum, l) => sum + Number(l.fluid_ml || 0), 0);
      setLocalReminders([
        ...getLocalDietReminders({
          loggedMealTypes: logsToday.map((l) => l.meal_type),
          saltG,
          fluidMl,
          saltTargetG: Number(targetRow?.salt_g ?? DEFAULT_DAILY_TARGET.salt_g),
          fluidTargetMl: Number(targetRow?.fluid_ml ?? DEFAULT_DAILY_TARGET.fluid_ml),
          now,
        }),
        ...getLocalWorkoutReminders({
          workoutsToday: workoutLogsToday.filter((w) => w.status === 'done').length,
          workoutsThisWeek: Number(ovRes.data?.workouts_this_week ?? 0),
          weeklyWorkoutTarget: Number(ovRes.data?.weekly_workout_target ?? 5),
          now,
        }),
      ]);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel('patient-notifications')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          void loadData();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadData]);

  const markAsRead = async (id: string) => {
    if (isSupabaseConfigured) {
      try {
        await notificationRepo.markRead(id);
      } catch (error) {
        console.error('Failed to mark notification read:', error);
        return;
      }
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllRead = async () => {
    if (isSupabaseConfigured) {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (me.user) await notificationRepo.markAllRead(me.user.id);
      } catch (error) {
        console.error('Failed to mark all read:', error);
        return;
      }
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const getIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'workout':
        return <CheckCircle2 className="h-5 w-5 text-emerald-600" />;
      case 'diet':
        return <Utensils className="h-5 w-5 text-primary" />;
      case 'fluid':
        return <Droplets className="h-5 w-5 text-sky-600" />;
      case 'alert':
      case 'system':
        return <AlertTriangle className="h-5 w-5 text-amber-600" />;
      case 'message':
        return <MessageSquare className="h-5 w-5 text-primary" />;
      default:
        return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const visibleReminders = localReminders.filter((r) => !dismissedIds.includes(r.id));
  const nowMs = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const startOfTodayMs = new Date().setHours(0, 0, 0, 0);
  const activeNotifications = notifications.filter(
    (n) => nowMs - new Date(n.created_at).getTime() <= thirtyDaysMs
  );
  const todayNotifications = activeNotifications.filter(
    (n) => new Date(n.created_at).getTime() >= startOfTodayMs
  );
  const earlierNotifications = activeNotifications.filter(
    (n) => new Date(n.created_at).getTime() < startOfTodayMs
  );
  const unreadCount = activeNotifications.filter((n) => !n.is_read).length;

  const renderNotificationCard = (n: AppNotification) => (
    <Card
      key={n.id}
      className={cn(
        'border-border/60 shadow-sm transition-colors',
        !n.is_read && 'border-primary/40 bg-secondary/40'
      )}
    >
      <CardContent className="flex items-start gap-4 p-5">
        <div className="mt-0.5 shrink-0">{getIcon(n.type)}</div>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={cn('text-sm font-bold', n.is_read ? 'text-muted-foreground' : 'text-foreground')}>
              {n.title}
            </h3>
            <span className="text-xs text-muted-foreground">
              {formatDisplayDate(n.created_at)} ·{' '}
              {new Date(n.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">{n.body}</p>
          {!n.is_read && (
            <div className="pt-1">
              <Button variant="link" className="h-auto p-0 text-xs" onClick={() => markAsRead(n.id)}>
                Mark as read
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Notifications</h1>
            {unreadCount > 0 && <Badge>{unreadCount} unread</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Meal reminders, salt &amp; fluid alerts, workout updates, and care team replies.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Loading notifications...
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleReminders.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Today&apos;s local reminders (device clock)
              </div>
              {visibleReminders.map((r) => (
                <Card
                  key={r.id}
                  className={cn(
                    'border-border/60 shadow-sm',
                    r.type === 'alert' ? 'border-amber-200 bg-amber-50/70' : 'border-primary/30 bg-secondary/40'
                  )}
                >
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 shrink-0">{getIcon(r.type)}</div>
                      <div>
                        <h3 className="text-sm font-bold text-foreground">{r.title}</h3>
                        <p className="text-xs text-muted-foreground">{r.body}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Link href={r.type === 'workout' ? '/workouts' : '/nutrition'}>
                        <Button size="sm" variant="outline" className="text-xs">
                          {r.type === 'workout' ? 'Open Workouts' : 'Open Diet'}
                        </Button>
                      </Link>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => dismissLocalReminder(r.id)}
                        aria-label="Dismiss reminder for today"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {todayNotifications.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Today
              </p>
              {todayNotifications.map(renderNotificationCard)}
            </div>
          )}

          {earlierNotifications.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Earlier (last 30 days)
              </p>
              {earlierNotifications.map(renderNotificationCard)}
            </div>
          )}

          {visibleReminders.length === 0 && activeNotifications.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-muted/20 py-16 text-center">
              <Bell className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">All caught up! No new notifications.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
