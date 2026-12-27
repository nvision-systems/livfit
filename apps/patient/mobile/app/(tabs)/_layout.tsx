import { isSupabaseConfigured, supabase, t } from '@livfit/lib';
import { Tabs, useRouter } from 'expo-router';
import {
  CheckCircle2,
  Dumbbell,
  Home,
  MessageSquare,
  Plus,
  User,
  Utensils,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';
import { useMobileLocale } from '../../lib/locale';

export default function TabLayout() {
  const router = useRouter();
  const [locale] = useMobileLocale();
  const [activeRole, setActiveRole] = useState<'recipient' | 'donor'>(
    (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient'
  );
  const [quickOpen, setQuickOpen] = useState(false);
  const palette = ROLE_PALETTES[activeRole];

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', me.user.id)
          .maybeSingle();
        if (!active || !profile) return;
        setActiveRole(profile.role === 'donor' ? 'donor' : 'recipient');
      } catch {
        // Keep current role palette
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const quickActions = [
    {
      label: 'Log Meal & Water',
      sub: '5 meal slots + quick +200 ml',
      icon: Utensils,
      bg: palette.secondary,
      color: palette.primary,
      route: '/(tabs)/nutrition' as const,
    },
    {
      label: 'Log Workout',
      sub: 'Goal & YouTube Unlisted videos',
      icon: Dumbbell,
      bg: '#ECFDF5',
      color: '#15803D',
      route: '/(tabs)/workout' as const,
    },
    {
      label: 'Daily Check-in',
      sub: 'Log symptoms & recovery status',
      icon: CheckCircle2,
      bg: '#FFFBEB',
      color: '#B45309',
      route: '/(tabs)' as const,
    },
    {
      label: 'Ask Care Team',
      sub: 'Message your doctor or nutritionist',
      icon: MessageSquare,
      bg: '#EFF6FF',
      color: '#1E3A5F',
      route: '/(tabs)/chat' as const,
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        id={undefined}
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: '#FFFFFF' },
          headerTitleStyle: { fontWeight: '700', color: '#0F172A', fontSize: 18 },
          headerShadowVisible: false,
          tabBarActiveTintColor: palette.primary,
          tabBarInactiveTintColor: '#6B7C73',
          tabBarLabelStyle: { fontWeight: '600', fontSize: 11, marginBottom: 4 },
          tabBarStyle: {
            height: 68,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: '#FFFFFF',
            paddingTop: 6,
            paddingBottom: 6,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('nav.home', locale),
            headerShown: false,
            tabBarIcon: ({ color }) => <Home size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="nutrition/index"
          options={{
            title: t('nav.diet', locale),
            tabBarIcon: ({ color }) => <Utensils size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="workout/index"
          options={{
            title: t('nav.workouts', locale),
            tabBarIcon: ({ color }) => <Dumbbell size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            title: t('nav.messages', locale),
            tabBarIcon: ({ color }) => <MessageSquare size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile/index"
          options={{
            title: t('nav.profile', locale),
            headerShown: false,
            tabBarIcon: ({ color }) => <User size={22} color={color} />,
          }}
        />
        {/* Secondary routes hidden from tab bar */}
        <Tabs.Screen name="nutrition/log" options={{ href: null }} />
        <Tabs.Screen name="workout/setup" options={{ href: null }} />
        <Tabs.Screen name="workout/summary" options={{ href: null }} />
        <Tabs.Screen name="profile/connect" options={{ href: null }} />
      </Tabs>

      {/* Floating Quick-Log '+' Action Button */}
      <Pressable
        onPress={() => setQuickOpen(true)}
        accessibilityLabel="Quick log"
        style={[styles.fab, { backgroundColor: palette.primary }]}
      >
        <Plus size={24} color="#FFFFFF" strokeWidth={2.5} />
      </Pressable>

      {/* Quick-Log Action Sheet */}
      <Modal
        visible={quickOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setQuickOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Quick Log</Text>
              <Pressable onPress={() => setQuickOpen(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={styles.actionList}>
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => {
                      setQuickOpen(false);
                      router.push(item.route);
                    }}
                    style={styles.actionRow}
                  >
                    <View style={[styles.actionIcon, { backgroundColor: item.bg }]}>
                      <Icon size={20} color={item.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.actionTitle}>{item.label}</Text>
                      <Text style={styles.actionSub}>{item.sub}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 84,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 8px 20px rgba(15, 23, 42, 0.22)',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionList: {
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionSub: {
    fontSize: 12,
    color: '#64748B',
  },
});
