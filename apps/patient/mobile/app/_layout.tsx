import '../global.css';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { isSupabaseConfigured, setSupabaseAuthStorage, supabase } from '@livfit/lib';
import { PortalHost } from '@rn-primitives/portal';
import { Stack, useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, AppState, StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDevBypassRole } from '../lib/devAuth';

// Persist Supabase auth sessions across cold app restarts on Android/iOS
setSupabaseAuthStorage(AsyncStorage);

function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setChecking(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setHasSession(Boolean(data.session));
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setHasSession(Boolean(session));
    });

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  useEffect(() => {
    if (checking) return;

    const topSegment = segments[0];
    const inAuthGroup = topSegment === '(auth)';
    const devRole = getDevBypassRole();

    // Allow __DEV__ quick-login bypass or unconfigured preview mode
    if (devRole) return;
    if (!isSupabaseConfigured) return;

    if (!hasSession && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (hasSession && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [checking, hasSession, segments, router]);

  if (checking) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#0B4F33" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthGate>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        </Stack>
      </AuthGate>
      <StatusBar barStyle="dark-content" />
      <PortalHost />
    </SafeAreaProvider>
  );
}
