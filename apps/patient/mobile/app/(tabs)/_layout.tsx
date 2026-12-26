import { isSupabaseConfigured, supabase } from '@livfit/lib';
import { Tabs } from 'expo-router';
import { Dumbbell, Home, MessageSquare, User, Utensils } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';

export default function TabLayout() {
  const [activeRole, setActiveRole] = useState<'recipient' | 'donor'>(
    (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient'
  );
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

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: '#FFFFFF' },
          headerTitleStyle: { fontWeight: '700', color: '#0F172A', fontSize: 18 },
          headerShadowVisible: false,
          tabBarActiveTintColor: palette.primary,
          tabBarInactiveTintColor: '#6B7C73',
          tabBarLabelStyle: { fontWeight: '600', fontSize: 11, marginBottom: 4 },
          tabBarStyle: {
            height: 66,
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
            title: 'Home',
            headerShown: false,
            tabBarIcon: ({ color }) => <Home size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="nutrition/index"
          options={{
            title: 'Diet',
            tabBarIcon: ({ color }) => <Utensils size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="workout/index"
          options={{
            title: 'Workouts',
            tabBarIcon: ({ color }) => <Dumbbell size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            title: 'Messages',
            tabBarIcon: ({ color }) => <MessageSquare size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile/index"
          options={{
            title: 'Profile',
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
    </View>
  );
}
