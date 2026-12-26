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
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock,
  Droplets,
  MessageSquare,
  Utensils,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button } from '../components/ui/primitives';
import { NEUTRALS, ROLE_PALETTES } from '../constants/palette';
import { getDevBypassRole } from '../lib/devAuth';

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

export default function MobileNotificationsScreen() {
  const router = useRouter();
  const role = (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient';
  const palette = ROLE_PALETTES[role];

  const [notifications, setNotifications] = useState<AppNotification[]>(
    isSupabaseConfigured ? [] : PREVIEW_NOTIFICATIONS
  );
  const [localReminders, setLocalReminders] = useState<LocalDietReminder[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const dismissLocalReminder = (id: string) => {
    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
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
    } catch (err) {
      console.error('Failed to load mobile notifications:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel('mobile-notifications')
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
      } catch (err) {
        console.error('Failed to mark read:', err);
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
      } catch (err) {
        console.error('Failed to mark all read:', err);
        return;
      }
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const renderIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'workout':
        return <CheckCircle2 size={18} color={NEUTRALS.success} />;
      case 'diet':
        return <Utensils size={18} color={palette.primary} />;
      case 'fluid':
        return <Droplets size={18} color={NEUTRALS.fluid} />;
      case 'alert':
      case 'system':
        return <AlertTriangle size={18} color={NEUTRALS.warning} />;
      case 'message':
        return <MessageSquare size={18} color={palette.primary} />;
      default:
        return <Bell size={18} color={palette.mutedForeground} />;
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

  const renderNotifCard = (n: AppNotification) => (
    <Pressable
      key={n.id}
      onPress={() => {
        if (!n.is_read) void markAsRead(n.id);
      }}
      style={[
        styles.card,
        !n.is_read && { borderColor: palette.primary, backgroundColor: palette.secondary },
      ]}
    >
      <View style={styles.iconWrap}>{renderIcon(n.type)}</View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.between}>
          <Text style={[styles.cardTitle, n.is_read && { color: '#64748B' }]}>
            {n.title}
          </Text>
          <Text style={styles.timeText}>
            {formatDisplayDate(n.created_at)} ·{' '}
            {new Date(n.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
        <Text style={styles.bodyText}>{n.body}</Text>
        {!n.is_read && (
          <Text style={[styles.markText, { color: palette.primary }]}>
            Tap to mark as read
          </Text>
        )}
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={NEUTRALS.foreground} />
        </Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 && <Badge variant="default" label={`${unreadCount}`} />}
        </View>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" label="Read all" onPress={markAllRead} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <Text style={styles.emptyText}>Loading notifications...</Text>
        ) : (
          <>
            {visibleReminders.length > 0 && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={12} color="#64748B" />
                  <Text style={styles.sectionLabel}>TODAY&apos;S LOCAL REMINDERS</Text>
                </View>
                {visibleReminders.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => router.push(r.type === 'workout' ? '/(tabs)/workout' : '/(tabs)/nutrition')}
                    style={[
                      styles.card,
                      r.type === 'alert'
                        ? { borderColor: '#FCD34D', backgroundColor: '#FFFBEB' }
                        : { borderColor: palette.border, backgroundColor: palette.secondary },
                    ]}
                  >
                    <View style={styles.iconWrap}>{renderIcon(r.type)}</View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.between}>
                        <Text style={styles.cardTitle}>{r.title}</Text>
                        <Pressable
                          onPress={() => dismissLocalReminder(r.id)}
                          hitSlop={8}
                        >
                          <X size={14} color={palette.mutedForeground} />
                        </Pressable>
                      </View>
                      <Text style={styles.bodyText}>{r.body}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}

            {todayNotifications.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>TODAY</Text>
                {todayNotifications.map(renderNotifCard)}
              </View>
            )}

            {earlierNotifications.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>EARLIER (LAST 30 DAYS)</Text>
                {earlierNotifications.map(renderNotifCard)}
              </View>
            )}

            {visibleReminders.length === 0 && activeNotifications.length === 0 && (
              <View style={styles.emptyBox}>
                <Bell size={36} color="#CBD5E1" />
                <Text style={styles.emptyText}>All caught up! No new notifications.</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F5F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  content: { padding: 16, gap: 10 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  iconWrap: { marginTop: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', flex: 1 },
  timeText: { fontSize: 11, color: '#64748B' },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', letterSpacing: 0.4 },
  bodyText: { fontSize: 12, color: '#475569', lineHeight: 18 },
  markText: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 12 },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
});
